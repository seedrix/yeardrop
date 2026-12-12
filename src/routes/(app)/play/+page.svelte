<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import { fade } from 'svelte/transition';
	import { reportError } from '$lib/app/report';
	import {
		cleanTrackTitle,
		fromSpotifyTrack,
		isSpotifyOwnedPlaylist,
		shuffle,
		toGameTrack,
		toPlaylistSummary,
		type GameTrack,
		type PlaylistSummary
	} from '$lib/game/tracks';
	import { completeTrack } from '$lib/game/song-details';
	import type { MusicPlayer } from '$lib/player/music-player';
	import { getPlaylist, getPlaylistItems, getTrack, SpotifyApiError } from '$lib/spotify/api';
	import { session } from '$lib/spotify/auth.svelte';
	import { player, type PlaybackTrack } from '$lib/spotify/player.svelte';
	import { youtube, YouTubeError } from '$lib/youtube/player.svelte';
	import {
		EXAMPLE_YOUTUBE_PLAYLIST,
		loadYouTubePlaylist,
		parseYouTubePlaylistLink,
		VideoUnavailableError,
		youTubePlaylistUrl
	} from '$lib/youtube/songs';
	import Button from '$lib/ui/Button.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	import FullscreenButton from '$lib/ui/FullscreenButton.svelte';
	import PageHeader from '$lib/ui/PageHeader.svelte';
	import PlaybackBar from '$lib/ui/PlaybackBar.svelte';
	import PlaylistPicker from '$lib/ui/PlaylistPicker.svelte';
	import Record from '$lib/ui/Record.svelte';
	import SongCard from '$lib/game/SongCard.svelte';
	import RulesSheet from '$lib/game/RulesSheet.svelte';
	import { toasts } from '$lib/ui/toasts.svelte';
	import SongInfoSheet from '$lib/game/SongInfoSheet.svelte';
	import type { PageProps } from './$types';

	const STORAGE_KEY = 'songs-timeline.game-playlist';

	let { data }: PageProps = $props();

	let phase = $state<'setup' | 'loading' | 'playing'>('setup');
	/** Plays the songs: Spotify by default, YouTube for YouTube and YouTube Music playlists. */
	let music = $state<MusicPlayer>(player);
	/**
	 * `queue`: we loaded the songs and shuffle them; `context`: Spotify plays the playlist and we
	 * follow (Spotify only).
	 */
	let mode = $state<'queue' | 'context'>('queue');
	let playlist = $state<PlaylistSummary>();
	let queue = $state<GameTrack[]>([]);
	let index = $state(0);
	let revealed = $state(false);
	let contextTrack = $state<GameTrack>();
	let playedCount = $state(0);
	/** Songs revealed in this round, so going back to one shows it face up again. */
	const revealedIds = new Set<string>();
	/** Songs seen in context mode; going back to one does not count it twice. */
	const seenContextIds = new Set<string>();
	let rulesOpen = $state(false);
	let contextWatchdog: ReturnType<typeof setTimeout> | undefined;
	const CONTEXT_TIMEOUT = 12_000;
	const CONTEXT_HINT =
		'Spotify spielt diese Playlist nicht über die App ab. Kopiere die Songs in eine eigene Playlist, siehe Anleitung unter dem Link-Feld.';
	let infoOpen = $state(false);
	let lastContextTrackId: string | undefined;
	/** What the loading screen shows while a playlist's songs arrive page by page. */
	let loading = $state<{ name?: string; imageUrl?: string; loaded: number; total: number }>({
		loaded: 0,
		total: 0
	});
	/** Increases when loading is cancelled, so a load that finishes late does not start playing. */
	let loadRun = 0;
	const loadPercent = $derived(
		loading.total > 0 ? Math.min(100, (loading.loaded / loading.total) * 100) : 0
	);

	// svelte-ignore state_referenced_locally
	const lastInput = data.playlistId ?? localStorage.getItem(STORAGE_KEY) ?? '';
	// Without Spotify only YouTube links work, so a Spotify playlist from earlier gives way to an
	// example that plays.
	const initialInput =
		session.signedIn || parseYouTubePlaylistLink(lastInput) ? lastInput : EXAMPLE_YOUTUBE_PLAYLIST;

	const current = $derived(mode === 'context' ? contextTrack : queue[index]);
	const finished = $derived(
		mode === 'queue' && phase === 'playing' && queue.length > 0 && index >= queue.length
	);
	const playlistName = $derived(
		(mode === 'context' ? player.contextName : undefined) ?? playlist?.name ?? ''
	);
	const counter = $derived(
		mode === 'context'
			? `Song ${playedCount}`
			: `${Math.min(index + 1, queue.length)} von ${queue.length}`
	);

	// In context mode Spotify decides what plays; follow the SDK's current track.
	$effect(() => {
		const track = player.track;
		if (mode !== 'context' || phase !== 'playing' || !track || track.id === lastContextTrackId) {
			return;
		}
		lastContextTrackId = track.id;
		untrack(() => void showContextTrack(track));
	});

	onDestroy(() => {
		loadRun += 1;
		clearTimeout(contextWatchdog);
		youtube.onunplayable = undefined;
		if (phase === 'playing') {
			void music.pause();
			if (mode === 'context') {
				void player.repeat('off');
			}
		}
	});

	const startGame = async (id: string, known?: PlaylistSummary) => {
		player.activate();
		phase = 'loading';
		const run = ++loadRun;
		loading = {
			name: known?.name,
			imageUrl: known?.imageUrl,
			loaded: 0,
			total: known?.total ?? 0
		};
		try {
			const loadStarted = performance.now();
			const summaryLoad = getPlaylist(id)
				.then((found) => {
					const summary = toPlaylistSummary(found);
					if (run === loadRun) {
						loading.name = summary.name;
						loading.imageUrl = summary.imageUrl ?? loading.imageUrl;
						loading.total ||= summary.total;
					}
					return summary;
				})
				.catch(() => undefined);

			// Spotify only hands out the contents of playlists the user owns or collaborates on,
			// and nothing at all for its own generated playlists. Everything else is played as a
			// context and observed through the player instead.
			const tracksLoad = isSpotifyOwnedPlaylist(id)
				? Promise.resolve([])
				: getPlaylistItems(id, (loaded, total) => {
						if (run === loadRun) {
							loading.loaded = loaded;
							loading.total = total;
						}
					}).then(
						(items) => items.map(toGameTrack).filter((track) => track !== undefined),
						(e) => {
							if (e instanceof SpotifyApiError && (e.status === 403 || e.status === 404)) {
								return [];
							}
							throw e;
						}
					);
			const [summary, tracks] = await Promise.all([summaryLoad, tracksLoad]);
			if (run !== loadRun) {
				return;
			}
			console.info(
				`Playlist geladen: ${tracks.length} Songs in ${Math.round(performance.now() - loadStarted)} ms`
			);
			playlist = summary ?? { id, name: 'Spotify-Playlist', total: 0 };
			localStorage.setItem(STORAGE_KEY, id);
			resetRound();
			music = player;

			if (tracks.length > 0) {
				await startQueue(tracks);
			} else {
				mode = 'context';
				queue = [];
				phase = 'playing';
				await playContext(id);
			}
		} catch (e) {
			if (run !== loadRun) {
				return;
			}
			phase = 'setup';
			reportError(e, 'Die Playlist konnte nicht geladen werden.');
		}
	};

	/** Plays a YouTube or YouTube Music playlist through the YouTube player. */
	const startYouTube = async (listId: string) => {
		phase = 'loading';
		const run = ++loadRun;
		loading = { loaded: 0, total: 0 };
		try {
			const { summary, tracks } = await loadYouTubePlaylist(listId);
			if (run !== loadRun) {
				return;
			}
			playlist = summary;
			localStorage.setItem(STORAGE_KEY, youTubePlaylistUrl(listId));
			resetRound();
			music = youtube;
			await startQueue(tracks);
		} catch (e) {
			if (run !== loadRun) {
				return;
			}
			phase = 'setup';
			if (e instanceof YouTubeError) {
				console.error(e);
				toasts.error(e.message);
			} else {
				reportError(e, 'Die YouTube-Playlist konnte nicht geladen werden.');
			}
		}
	};

	const resetRound = () => {
		index = 0;
		playedCount = 0;
		revealed = false;
		revealedIds.clear();
		seenContextIds.clear();
		contextTrack = undefined;
		lastContextTrackId = undefined;
	};

	/** Starts a round with these songs, shuffled. */
	const startQueue = async (tracks: GameTrack[]) => {
		mode = 'queue';
		queue = shuffle(tracks);
		phase = 'playing';
		await playCurrent();
	};

	const playCurrent = async () => {
		const track = queue[index];
		revealed = track !== undefined && revealedIds.has(track.id);
		if (!track) {
			return;
		}
		completeAround(index);
		try {
			await music.playTrack(track);
		} catch (e) {
			reportError(e, 'Der Song lässt sich nicht abspielen.');
		}
	};

	/** Writes looked-up details into the song, wherever it is shown. */
	const updateTrack = (id: string, changes: Partial<GameTrack>) => {
		const at = queue.findIndex((track) => track.id === id);
		if (at >= 0) {
			queue[at] = { ...queue[at], ...changes };
		}
		if (contextTrack?.id === id) {
			contextTrack = { ...contextTrack, ...changes };
		}
	};

	/** Takes out a YouTube video that cannot be played here; the song after it moves up. */
	const dropTrack = (id: string) => {
		const at = queue.findIndex((track) => track.id === id);
		if (at < 0) {
			return;
		}
		queue.splice(at, 1);
		if (at < index) {
			index -= 1;
		} else if (at === index && phase === 'playing') {
			void playCurrent();
		}
	};
	youtube.onunplayable = dropTrack;

	/** Looks up what the current and the next song still lack, so the reveal is ready in time. */
	const completeAround = (at: number) => {
		for (const track of queue.slice(at, at + 2)) {
			completeTrack(track, (changes) => updateTrack(track.id, changes)).catch((e) => {
				if (e instanceof VideoUnavailableError) {
					dropTrack(track.id);
				} else {
					console.warn('Could not complete song details:', e);
				}
			});
		}
	};

	const playContext = async (id: string) => {
		revealed = false;
		try {
			await player.playContext(`spotify:playlist:${id}`);
		} catch (e) {
			phase = 'setup';
			reportError(e, CONTEXT_HINT);
			return;
		}
		// Spotify accepted the request; if no song shows up, it silently refused the playlist.
		clearTimeout(contextWatchdog);
		contextWatchdog = setTimeout(() => {
			if (phase === 'playing' && mode === 'context' && !contextTrack) {
				phase = 'setup';
				toasts.error(CONTEXT_HINT);
			}
		}, CONTEXT_TIMEOUT);
	};

	const showContextTrack = async (track: PlaybackTrack) => {
		revealed = revealedIds.has(track.id);
		seenContextIds.add(track.id);
		playedCount = seenContextIds.size;
		contextTrack = {
			source: 'spotify',
			id: track.id,
			uri: track.uri,
			title: cleanTrackTitle(track.name),
			artists: track.artists,
			artistIds: [],
			year: '',
			imageUrl: track.imageUrl,
			url: `https://open.spotify.com/track/${track.id}`
		};
		try {
			const full = fromSpotifyTrack(await getTrack(track.id));
			if (contextTrack?.id === track.id) {
				contextTrack = { ...full, imageUrl: full.imageUrl ?? contextTrack.imageUrl };
				completeTrack(contextTrack, (changes) => updateTrack(track.id, changes)).catch(() => {});
			}
		} catch (e) {
			console.warn('Could not load song details:', e);
		}
	};

	/** When the card last changed, so a double tap cannot reveal a song and skip it in one go. */
	let lastStepAt = -Infinity;
	const STEP_GAP = 500;
	const tooSoon = () => {
		const now = performance.now();
		if (now - lastStepAt < STEP_GAP) {
			return true;
		}
		lastStepAt = now;
		return false;
	};

	/** The right button, a tap on the card and a swipe to the left: reveal first, then the next song. */
	const step = () => {
		if (tooSoon()) {
			return;
		}
		if (revealed) {
			void next();
		} else if (current) {
			revealed = true;
			revealedIds.add(current.id);
		}
	};

	const hasPrevious = $derived(mode === 'context' || index > 0);

	/** A swipe to the right: back to the song before. */
	const previous = async () => {
		if (!hasPrevious || tooSoon()) {
			return;
		}
		music.activate();
		if (mode === 'context') {
			void player.previousTrack();
			return;
		}
		index = Math.min(index, queue.length) - 1;
		await playCurrent();
	};

	/** A swipe up or down on a revealed card. */
	const showInfo = () => {
		if (revealed) {
			infoOpen = true;
		}
	};

	/** Next song without revealing this one. */
	const skip = () => {
		if (!tooSoon()) {
			void next();
		}
	};

	const next = async () => {
		music.activate();
		if (mode === 'context') {
			void player.nextTrack();
			return;
		}
		if (index >= queue.length) {
			return;
		}
		index += 1;
		if (index < queue.length) {
			await playCurrent();
		} else {
			void music.pause();
		}
	};

	const restart = async () => {
		music.activate();
		queue = shuffle(queue);
		index = 0;
		revealedIds.clear();
		await playCurrent();
	};

	const cancelLoading = () => {
		loadRun += 1;
		phase = 'setup';
	};

	const leaveGame = () => {
		clearTimeout(contextWatchdog);
		void music.pause();
		if (mode === 'context') {
			void player.repeat('off');
		}
		phase = 'setup';
	};
</script>

{#if phase === 'playing'}
	<div class="relative flex min-h-0 flex-1 flex-col overflow-y-auto">
		{#if revealed && current?.imageUrl}
			<div
				class="wash"
				aria-hidden="true"
				style:background-image="url({current.imageUrl})"
				transition:fade={{ duration: 400 }}
			></div>
		{/if}

		<header
			class="fullscreen-toolbar relative z-10 mx-auto flex w-full max-w-[30rem] shrink-0 items-center gap-1 px-2 safe-top"
		>
			<Button variant="ghost" size="icon" onclick={leaveGame} aria-label="Andere Playlist wählen">
				<Icon name="back" />
			</Button>
			<span class="min-w-0 flex-1 truncate text-center text-sm text-muted">{playlistName}</span>
			<span class="rounded-full bg-ink-3 px-2.5 py-1 text-right text-xs tabular-nums text-muted"
				>{counter}</span
			>
			<Button
				variant="ghost"
				size="icon"
				onclick={() => (rulesOpen = true)}
				aria-label="Spielregeln"
			>
				<Icon name="info" />
			</Button>
			<FullscreenButton />
		</header>

		<div class="relative z-10 grid min-h-[19rem] flex-1 place-items-center px-6 py-3">
			{#if finished}
				<div class="flex flex-col items-center gap-5 text-center" in:fade={{ duration: 200 }}>
					<span class="display text-8xl">Fertig</span>
					<p class="text-muted">Alle {queue.length} Songs sind durch.</p>
					<Button variant="primary" onclick={restart}>
						<Icon name="shuffle" />
						Nochmal mischen
					</Button>
				</div>
			{:else if current}
				{#key current.id}
					<SongCard
						track={current}
						{revealed}
						spinning={music.playing}
						{hasPrevious}
						onadvance={step}
						onprevious={previous}
						oninfo={showInfo}
					/>
				{/key}
			{:else}
				<p class="text-center text-muted">Spotify startet die Playlist …</p>
			{/if}
		</div>

		<footer
			class="relative z-10 mx-auto flex w-full max-w-[30rem] shrink-0 flex-col gap-3 px-5 pb-[max(env(safe-area-inset-bottom),1rem)]"
		>
			<PlaybackBar player={music} active={current !== undefined && !finished} />
			{#if !finished}
				<div class="flex gap-2">
					{#if revealed}
						<Button
							class="flex-1"
							variant="secondary"
							size="tall"
							onclick={() => (infoOpen = true)}
						>
							Mehr zum Song
						</Button>
					{:else}
						<Button
							class="flex-1"
							variant="secondary"
							size="tall"
							onclick={skip}
							disabled={!current}>Überspringen</Button
						>
					{/if}
					<Button class="flex-1" variant="primary" size="tall" onclick={step} disabled={!current}>
						{#if revealed}Weiter <Icon name="next" size={17} />{:else}Aufdecken{/if}
					</Button>
				</div>
			{/if}
		</footer>
	</div>
{:else if phase === 'loading'}
	<PageHeader title="Ohne Karten" onback={cancelLoading} backLabel="Laden abbrechen" />
	<div class="grid min-h-0 flex-1 place-items-center px-6 pb-12">
		<div class="flex w-full max-w-xs flex-col items-center text-center" role="status">
			<Record spinning labelImage={loading.imageUrl} class="w-[min(62vw,15rem)]" />
			<!-- Keeps its height while the name is still on its way, so nothing jumps. -->
			<h2 class="display mt-10 line-clamp-2 min-h-[1em] text-4xl text-balance">
				{loading.name ?? ''}
			</h2>
			<p class="mt-2 text-sm text-muted tabular-nums" aria-live="polite">
				{#if loading.total > 0}
					{loading.loaded} von {loading.total} Songs
				{:else}
					Playlist wird geladen …
				{/if}
			</p>
			<div class="mt-4 h-1 w-full max-w-56 overflow-hidden rounded-full bg-line" aria-hidden="true">
				<div class="bar h-full rounded-full bg-marigold" style:width="{loadPercent}%"></div>
			</div>
		</div>
	</div>
{:else}
	<PageHeader title="Ohne Karten">
		{#snippet trailing()}
			<Button
				variant="ghost"
				size="icon"
				onclick={() => (rulesOpen = true)}
				aria-label="Spielregeln"
			>
				<Icon name="info" />
			</Button>
		{/snippet}
	</PageHeader>
	<div class="min-h-0 flex-1 overflow-y-auto">
		<div class="mx-auto flex w-full max-w-[30rem] flex-col gap-6 px-5 pt-3 pb-8">
			<header class="flex flex-col gap-3">
				<p class="eyebrow text-marigold">01 / Musik auswählen</p>
				<h2 class="setup-heading">Was hört ihr heute?</h2>
				<p class="text-sm leading-relaxed text-muted">
					Wählt eure Musik. Wir mischen die Songs.<br />Ihr ratet das Jahr und deckt die Karte auf.
				</p>
			</header>
			<PlaylistPicker
				onpick={startGame}
				onyoutube={startYouTube}
				spotify={session.signedIn}
				{initialInput}
				note={session.signedIn
					? 'Am besten klappt’s mit einer eigenen Playlist. Links von YouTube Music gehen auch.'
					: 'Öffentliche oder nicht gelistete Playlists von YouTube oder YouTube Music.'}
			/>
		</div>
	</div>
{/if}

<RulesSheet bind:open={rulesOpen} />
{#if current}
	<SongInfoSheet bind:open={infoOpen} track={current} />
{/if}

<style>
	.bar {
		transition: width 300ms ease-out;
	}

	@media (prefers-reduced-motion: reduce) {
		.bar {
			transition: none;
		}
	}

	.wash {
		position: fixed;
		inset: -10%;
		pointer-events: none;
		background-size: cover;
		background-position: center;
		filter: blur(48px) saturate(1.2);
		opacity: 0.4;
	}
</style>

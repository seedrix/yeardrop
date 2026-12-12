<script lang="ts">
	import { earlierRelease, formatReleaseDate, formatTime, type GameTrack } from '$lib/game/tracks';
	import { getArtist } from '$lib/spotify/api';
	import { session } from '$lib/spotify/auth.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	import Sheet from '$lib/ui/Sheet.svelte';
	import FavoriteToggle from './FavoriteToggle.svelte';

	interface Props {
		open: boolean;
		track: GameTrack;
	}

	let { open = $bindable(), track }: Props = $props();

	let genres = $state<string[]>([]);
	let genresLoading = $state(false);

	// Genres live on the artist, not the track, and the bulk artist endpoint is gone.
	const genreCache = new Map<string, Promise<string[]>>();
	const artistGenres = (artistId: string) => {
		let pending = genreCache.get(artistId);
		if (!pending) {
			pending = getArtist(artistId)
				.then((artist) => artist.genres ?? [])
				.catch(() => []);
			genreCache.set(artistId, pending);
		}
		return pending;
	};

	const loadGenres = async (artistIds: string[]) => {
		genres = [];
		genresLoading = true;
		try {
			const lists = await Promise.all(artistIds.slice(0, 3).map(artistGenres));
			genres = [...new Set(lists.flat())].slice(0, 4);
		} finally {
			genresLoading = false;
		}
	};

	$effect(() => {
		if (open) {
			void loadGenres(track.artistIds);
		}
	});

	/** Spotify often dates a song by its remaster or compilation; Google usually knows the original year. */
	const googleUrl = $derived(
		`https://www.google.com/search?q=${encodeURIComponent(`${track.title} ${track.artists} Erscheinungsjahr`)}`
	);
	const linkClass =
		'flex w-fit items-center gap-2 text-paper underline decoration-line underline-offset-4';

	/** For Spotify songs: the older release MusicBrainz knows, if there is one. */
	const firstRelease = $derived.by(() => {
		const release = earlierRelease(track);
		return release
			? `${formatReleaseDate(release.releaseDate)}${release.album ? ` · ${release.album}` : ''} (laut MusicBrainz)`
			: '';
	});

	const rows = $derived(
		[
			{ label: 'Erschienen', value: formatReleaseDate(track.releaseDate) },
			{ label: 'Zuerst erschienen', value: firstRelease },
			{ label: 'Album', value: track.album ?? '' },
			{ label: 'Länge', value: track.durationMs ? formatTime(track.durationMs) : '' },
			{
				label: 'Genres',
				value: genres.join(', ') || (genresLoading ? '…' : '')
			}
		].filter((row) => row.value)
	);
</script>

<Sheet bind:open title="Mehr zum Song">
	<div class="flex items-center gap-4">
		{#if track.imageUrl}
			<img src={track.imageUrl} alt="" class="size-20 shrink-0 rounded-lg object-cover" />
		{/if}
		<div class="flex min-w-0 flex-col">
			<span class="text-lg leading-snug font-medium">{track.title}</span>
			<span class="text-muted">{track.artists}</span>
		</div>
	</div>

	<dl class="mt-5 divide-y divide-line border-y border-line">
		{#each rows as row (row.label)}
			<div class="flex gap-4 py-2.5">
				<dt class="w-24 shrink-0 text-muted">{row.label}</dt>
				<dd class="min-w-0 flex-1">{row.value}</dd>
			</div>
		{/each}
	</dl>

	<!-- Mounted per opening, so a reconnect hint from last time does not linger. Favorites are a
	     Spotify playlist, so only Spotify songs with a session get the button. -->
	{#if open && track.source === 'spotify' && session.signedIn}
		<div class="mt-5">
			<FavoriteToggle uri={track.uri} />
		</div>
	{/if}

	<div class="mt-5 flex flex-wrap justify-between gap-x-6 gap-y-3">
		<a href={googleUrl} target="_blank" rel="noreferrer" class={linkClass}>
			Jahr bei Google prüfen
			<Icon name="external" size={18} />
		</a>
		<a href={track.url} target="_blank" rel="noreferrer" class={linkClass}>
			{track.source === 'youtube' ? 'Auf YouTube Music öffnen' : 'In Spotify öffnen'}
			<Icon name="external" size={18} />
		</a>
	</div>
</Sheet>

<script lang="ts">
	import { onMount } from 'svelte';
	import { reportError } from '$lib/app/report';
	import { extractPlaylistId, toPlaylistSummary, type PlaylistSummary } from '$lib/game/tracks';
	import { getMyPlaylists } from '$lib/spotify/api';
	import { parseYouTubePlaylistLink } from '$lib/youtube/songs';
	import Button from './Button.svelte';
	import Icon from './Icon.svelte';

	interface Props {
		/**
		 * Called with the bare playlist ID once the user picked one, plus what the list already
		 * knows about it when it was picked from the list.
		 */
		onpick: (playlistId: string, known?: PlaylistSummary) => void;
		/** Called with the playlist ID of a YouTube or YouTube Music link; without it only Spotify links count. */
		onyoutube?: (listId: string) => void;
		/** Whether there is a Spotify session to list the user's playlists from. */
		spotify?: boolean;
		/** Disables picking while the parent is busy. */
		busy?: boolean;
		/** Prefills the link field, for example with the last playlist played. */
		initialInput?: string;
		/** Small print under the link field. */
		note?: string;
	}

	let {
		onpick,
		onyoutube,
		spotify = true,
		busy = false,
		initialInput = '',
		note
	}: Props = $props();

	const linkKinds = $derived(
		!onyoutube ? 'Spotify' : spotify ? 'Spotify- oder YouTube' : 'YouTube- oder YouTube-Music'
	);

	// svelte-ignore state_referenced_locally
	let input = $state(initialInput);
	let playlists = $state<PlaylistSummary[]>([]);
	let loading = $state(true);
	let failed = $state(false);
	let inputError = $state('');

	const loadPlaylists = async () => {
		loading = true;
		failed = false;
		try {
			playlists = (await getMyPlaylists()).map(toPlaylistSummary);
		} catch (e) {
			failed = true;
			reportError(e, 'Deine Playlists konnten nicht geladen werden.');
		} finally {
			loading = false;
		}
	};
	onMount(() => {
		if (spotify) {
			void loadPlaylists();
		}
	});

	const submit = (event: SubmitEvent) => {
		event.preventDefault();
		const youTubeList = onyoutube && parseYouTubePlaylistLink(input);
		if (youTubeList) {
			inputError = '';
			onyoutube(youTubeList);
			return;
		}
		const id = extractPlaylistId(input.trim());
		const valid = spotify && /^[a-zA-Z0-9]{22}$/.test(id);
		inputError = valid ? '' : `Bitte füge einen gültigen ${linkKinds}-Playlist-Link ein.`;
		if (valid) {
			onpick(id);
		}
	};
</script>

<div class="flex flex-col gap-7">
	<form onsubmit={submit} class="flex flex-col gap-3">
		<label class="text-sm font-semibold" for="playlist-link">Playlist-Link einfügen</label>
		<div class="flex gap-2">
			<input
				id="playlist-link"
				type="text"
				inputmode="url"
				autocomplete="off"
				placeholder={onyoutube ? 'Link einfügen …' : 'Spotify-Link einfügen …'}
				spellcheck="false"
				autocapitalize="none"
				aria-invalid={!!inputError}
				aria-describedby={inputError ? 'playlist-error' : undefined}
				oninput={() => (inputError = '')}
				bind:value={input}
				required
				class="h-12 min-w-0 flex-1 rounded-full border border-line bg-ink-2 px-4 text-paper placeholder:text-muted/70 focus:border-muted focus:outline-none"
			/>
			<Button
				type="submit"
				variant="primary"
				size="icon"
				class="h-12! w-12!"
				disabled={busy}
				aria-label="Playlist öffnen"
			>
				<Icon name="forward" />
			</Button>
		</div>
		{#if inputError}<p id="playlist-error" class="text-sm text-on-coral" role="alert">
				{inputError}
			</p>{/if}
		{#if note}
			<p class="text-xs leading-relaxed text-muted">{note}</p>
		{/if}
		<details class="group text-sm">
			<summary
				class="flex cursor-pointer list-none min-h-11 items-center gap-2 text-muted hover:text-paper [&::-webkit-details-marker]:hidden"
			>
				<Icon
					name="chevron"
					size={16}
					class="shrink-0 transition-transform group-open:rotate-180"
				/>
				{spotify ? 'Playlist-Link finden & eigene Playlist erstellen' : 'Playlist-Link finden'}
			</summary>
			<div class="mt-3 flex flex-col gap-3 border-l border-line pl-3 text-muted">
				{#if onyoutube}
					<p>
						<span class="text-paper">YouTube Music:</span> Playlist öffnen, „Teilen“, „Link kopieren“.
						Sie muss öffentlich oder nicht gelistet sein; private Playlists kann YouTube nicht abspielen.
						Einzelne Songs, die nur auf YouTube selbst laufen dürfen, werden übersprungen.
					</p>
				{/if}
				{#if spotify}
					<p>
						<span class="text-paper">Link kopieren:</span> In Spotify die Playlist öffnen, auf die drei
						Punkte tippen, „Teilen“, „Link zur Playlist kopieren“. Dann hier einfügen.
					</p>
					<p>
						<span class="text-paper">Fremde und öffentliche Playlists:</span> Spotify gibt die Songs nur
						von eigenen Playlists heraus. Öffentliche Playlists anderer und Spotifys Mixe wie Daily Mix
						funktionieren deshalb meist nicht. Kopiere einfach alle Songs in eine neue eigene Playlist
						und wähle die: Playlist öffnen, drei Punkte, „Zu anderer Playlist hinzufügen“, „Neue Playlist“.
						Am Computer alle Songs markieren, Rechtsklick, „Zur Playlist hinzufügen“. Danach taucht sie
						unten bei deinen Playlists auf.
					</p>
				{/if}
			</div>
		</details>
	</form>

	{#if spotify}
		<section class="flex flex-col gap-3">
			<div class="flex items-center justify-between">
				<h2 class="eyebrow">Deine Playlists</h2>
				{#if !loading && playlists.length > 0}<span class="text-xs text-muted"
						>Antippen & loslegen</span
					>{/if}
			</div>
			{#if loading}
				<div role="status" class="flex flex-col gap-3">
					<span class="sr-only">Playlists werden geladen …</span>{#each [1, 2, 3] as row (row)}<div
							class="flex items-center gap-3 border-b border-line py-3"
							aria-hidden="true"
						>
							<div class="size-12 rounded-lg bg-ink-3"></div>
							<div class="flex flex-1 flex-col gap-2">
								<span class="h-3 w-2/3 rounded bg-ink-3"></span><span
									class="h-2 w-1/3 rounded bg-ink-3"
								></span>
							</div>
						</div>{/each}
				</div>
			{:else if failed}
				<div class="border-y border-line py-4">
					<p class="mb-3 text-sm text-muted">Deine Playlists konnten nicht geladen werden.</p>
					<Button onclick={loadPlaylists}><Icon name="refresh" />Erneut versuchen</Button>
				</div>
			{:else if playlists.length === 0}
				<p class="text-sm text-muted">Spotify hat keine Playlists für diesen Account geliefert.</p>
			{:else}
				<ul class="divide-y divide-line">
					{#each playlists as playlist (playlist.id)}
						<li>
							<button
								type="button"
								class="flex w-full items-center gap-3 py-3 text-left transition-colors hover:bg-ink-3/60 disabled:opacity-40"
								onclick={() => onpick(playlist.id, playlist)}
								disabled={busy}
							>
								{#if playlist.imageUrl}
									<img
										src={playlist.imageUrl}
										alt=""
										class="size-12 shrink-0 rounded-lg object-cover"
										loading="lazy"
									/>
								{:else}
									<div
										class="grid size-12 shrink-0 place-items-center rounded-lg bg-ink-3 text-muted"
									>
										<Icon name="music" />
									</div>
								{/if}
								<span class="flex min-w-0 flex-1 flex-col">
									<span class="truncate text-base font-medium">{playlist.name}</span>
									<span class="mt-0.5 text-sm text-muted">
										{playlist.total > 0 ? `${playlist.total} Songs` : (playlist.owner ?? 'Spotify')}
									</span>
								</span>
							</button>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	{/if}
</div>

<script lang="ts">
	import { onMount } from 'svelte';
	import { reportError } from '$lib/app/report';
	import {
		buildCards,
		buildCardsDocument,
		downloadBlob,
		sortByYear,
		type CardKind
	} from '$lib/cards/cards';
	import {
		toGameTrack,
		toPlaylistSummary,
		type GameTrack,
		type PlaylistSummary
	} from '$lib/game/tracks';
	import { getPlaylist, getPlaylistItems, SpotifyApiError } from '$lib/spotify/api';
	import Button from '$lib/ui/Button.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	import PageHeader from '$lib/ui/PageHeader.svelte';
	import PlaylistPicker from '$lib/ui/PlaylistPicker.svelte';
	import { toasts } from '$lib/ui/toasts.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let phase = $state<'pick' | 'loading' | 'ready' | 'building'>('pick');
	let playlist = $state<PlaylistSummary>();
	let tracks = $state<GameTrack[]>([]);
	let kind = $state<CardKind>('music');
	let glyph = $state('⭐');

	const kinds: { value: CardKind; label: string; icon: 'music' | 'film' }[] = [
		{ value: 'music', label: 'Musik', icon: 'music' },
		{ value: 'movie', label: 'Film', icon: 'film' }
	];
	const glyphs = [
		'⭐',
		'🎵',
		'🎬',
		'❤️',
		'🔥',
		'🎸',
		'🎹',
		'🎤',
		'🎧',
		'💿',
		'📻',
		'🎷',
		'🎺',
		'♟️',
		'🎲',
		'📀'
	];

	const sorted = $derived(
		[...tracks].sort((a, b) => (parseInt(a.year, 10) || 0) - (parseInt(b.year, 10) || 0))
	);
	const withoutYear = $derived(tracks.filter((track) => !track.year).length);

	onMount(() => {
		if (data.playlistId) {
			void pick(data.playlistId);
		}
	});

	const pick = async (id: string) => {
		phase = 'loading';
		try {
			const [summary, items] = await Promise.all([getPlaylist(id), getPlaylistItems(id)]);
			playlist = toPlaylistSummary(summary);
			tracks = items.map(toGameTrack).filter((track) => track !== undefined);
			phase = 'ready';
		} catch (e) {
			phase = 'pick';
			if (e instanceof SpotifyApiError && (e.status === 403 || e.status === 404)) {
				toasts.error(
					'Spotify gibt die Songs nur für eigene Playlists heraus. Kopiere die Songs in eine eigene Playlist und versuch es damit.'
				);
				return;
			}
			reportError(e, 'Die Playlist konnte nicht geladen werden.');
		}
	};

	const exportDocument = async () => {
		if (!playlist) {
			return;
		}
		phase = 'building';
		try {
			const cards = sortByYear(await buildCards(tracks, kind));
			downloadBlob(await buildCardsDocument(cards, glyph), `${playlist.name}.docx`);
			toasts.show('Word-Datei erstellt. Doppelseitig an der langen Kante drucken.');
		} catch (e) {
			reportError(e, 'Die Word-Datei konnte nicht erstellt werden.');
		} finally {
			phase = 'ready';
		}
	};
</script>

<PageHeader
	title="Karten drucken"
	onback={phase === 'ready' || phase === 'building' ? () => (phase = 'pick') : undefined}
	backLabel={phase === 'ready' || phase === 'building'
		? 'Andere Playlist wählen'
		: 'Zur Startseite'}
/>

<div class="min-h-0 flex-1 overflow-y-auto">
	<div class="mx-auto flex w-full max-w-[30rem] flex-col gap-6 px-5 pt-3 pb-8">
		{#if phase === 'pick' || phase === 'loading'}
			<header class="flex flex-col gap-3">
				<p class="eyebrow text-marigold">Eure Musik zum Anfassen</p>
				<h2 class="setup-heading">Von der Playlist<br />auf den Tisch.</h2>
				<p class="text-sm leading-relaxed text-muted">
					Eure Playlist als QR-Kartenset. Als Word-Datei herunterladen, doppelseitig drucken und
					losspielen.
				</p>
				{#if phase === 'loading'}
					<p class="text-sm text-marigold" aria-live="polite">Playlist wird geladen …</p>
				{/if}
			</header>
			<PlaylistPicker
				onpick={pick}
				busy={phase === 'loading'}
				initialInput={data.playlistId ?? ''}
				note="Nur Playlists, die dir gehören oder an denen du mitarbeitest."
			/>
		{:else if playlist}
			<header class="flex items-center gap-3 rounded-2xl border border-line bg-ink-2 p-4">
				{#if playlist.imageUrl}
					<img src={playlist.imageUrl} alt="" class="size-14 rounded-md object-cover" />
				{/if}
				<div class="flex min-w-0 flex-col">
					<h2 class="truncate text-xl font-medium">{playlist.name}</h2>
					<p class="text-sm text-muted">{tracks.length} Karten</p>
				</div>
			</header>

			<section class="flex flex-col gap-3">
				<h2 class="eyebrow">01 / Kartenart</h2>
				<div
					class="flex rounded-full border border-line p-1"
					role="radiogroup"
					aria-label="Kartenart"
				>
					{#each kinds as option (option.value)}
						<button
							type="button"
							role="radio"
							aria-checked={kind === option.value}
							onclick={() => (kind = option.value)}
							class={[
								'flex flex-1 items-center justify-center gap-2 min-h-12 rounded-full py-2 text-sm transition-colors',
								kind === option.value
									? 'bg-marigold text-on-marigold'
									: 'text-muted hover:text-paper'
							]}
						>
							<Icon name={option.icon} size={18} />
							{option.label}
						</button>
					{/each}
				</div>
				<p class="text-sm text-muted">Für Soundtracks: Die Karten werden als Filmmusik markiert.</p>
			</section>

			<section class="flex flex-col gap-3">
				<h2 class="eyebrow">02 / Euer Symbol</h2>
				<div class="flex flex-wrap gap-2" role="radiogroup" aria-label="Symbol">
					{#each glyphs as option (option)}
						<button
							type="button"
							role="radio"
							aria-checked={glyph === option}
							onclick={() => (glyph = option)}
							class={[
								'grid size-11 place-items-center rounded-full text-xl transition-colors',
								glyph === option ? 'bg-marigold' : 'bg-ink-2 hover:bg-ink-3'
							]}
						>
							{option}
						</button>
					{/each}
				</div>
				<p class="text-sm text-muted">So lassen sich mehrere Kartensets auseinanderhalten.</p>
			</section>

			<div class="rounded-2xl border border-line bg-ink-2 p-4 text-sm">
				<p class="font-semibold">Bereit für euren Spieleabend.</p>
				<p class="mt-1 text-muted">
					{tracks.length} Karten · Word-Datei · Doppelseitig an der langen Kante drucken.
				</p>
			</div>

			<section class="flex flex-col gap-3">
				<h2 class="font-medium">Reihenfolge im Dokument</h2>
				{#if withoutYear > 0}
					<p class="text-sm text-on-coral">
						{withoutYear === 1 ? 'Ein Song hat' : `${withoutYear} Songs haben`} kein Jahr. Trage es in
						den Jahres-Ersetzungen nach.
					</p>
				{/if}
				<ol class="divide-y divide-line border-t border-line">
					{#each sorted as track (track.id)}
						<li class="flex items-baseline gap-4 py-2">
							<span class="display w-14 shrink-0 text-2xl text-marigold">{track.year || '?'}</span>
							<span class="flex min-w-0 flex-col">
								<span class="truncate">{track.title}</span>
								<span class="truncate text-sm text-muted">{track.artists}</span>
							</span>
						</li>
					{/each}
				</ol>
			</section>
		{/if}
	</div>
</div>

{#if (phase === 'ready' || phase === 'building') && playlist}
	<footer
		class="content-width shrink-0 border-t border-line bg-ink px-5 pt-3 pb-[max(env(safe-area-inset-bottom),1rem)]"
	>
		<Button
			class="w-full"
			variant="primary"
			size="lg"
			onclick={exportDocument}
			loading={phase === 'building'}
			disabled={tracks.length === 0}
			><Icon name="download" />{phase === 'building'
				? 'Karten werden erstellt …'
				: 'Word-Datei erstellen'}</Button
		>
	</footer>
{/if}

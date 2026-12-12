<script lang="ts">
	import { onDestroy } from 'svelte';
	import { reportError } from '$lib/app/report';
	import { parseTrackCode } from '$lib/game/tracks';
	import { player } from '$lib/spotify/player.svelte';
	import Button from '$lib/ui/Button.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	import PageHeader from '$lib/ui/PageHeader.svelte';
	import PlaybackBar from '$lib/ui/PlaybackBar.svelte';
	import Record from '$lib/ui/Record.svelte';
	import Scanner from '$lib/ui/Scanner.svelte';
	import { toasts } from '$lib/ui/toasts.svelte';

	let scannerOpen = $state(false);
	let card = $state<{ id: string; kind: 'music' | 'movie' }>();
	let starting = $state(false);

	const openScanner = () => {
		// A user gesture is required before the browser lets the SDK play audio.
		player.activate();
		scannerOpen = true;
	};

	const onScan = async (text: string) => {
		const parsed = parseTrackCode(text);
		if (!parsed) {
			toasts.error('Das ist keine yeardrop-Karte.');
			return;
		}
		card = parsed;
		starting = true;
		try {
			await player.playTracks([`spotify:track:${parsed.id}`]);
		} catch (e) {
			reportError(e, 'Der Song lässt sich nicht abspielen.');
		} finally {
			starting = false;
		}
	};

	onDestroy(() => {
		if (card) {
			void player.pause();
		}
	});
</script>

<Scanner bind:open={scannerOpen} onscan={onScan} />

<PageHeader title="Mit Karten" />

<main class="scan-screen">
	<header>
		<p class="eyebrow text-marigold">Mit Karten auf Zeitreise</p>
		<h2 class="setup-heading">
			{card ? 'Hört mal genau hin.' : 'Was steckt in der nächsten Karte?'}
		</h2>
		<p class="mt-3 text-sm text-muted">
			{card
				? 'Ratet das Jahr und legt die Karte in eure Zeitleiste.'
				: 'Scannt den QR-Code. Den Rest spielt die Musik.'}
		</p>
	</header>
	<div class="scan-stage">
		<div class="record-frame">
			<span class="corner top-left"></span><span class="corner top-right"></span><span
				class="corner bottom-left"
			></span><span class="corner bottom-right"></span><Record
				spinning={player.playing && !starting}
				class="w-full"
			/>
		</div>
		<p class="scan-status" role="status">
			{#if starting}<span class="status-dot"></span> Song wird gestartet …
			{:else if card}{#if !player.playing}Pausiert{:else}<span class="status-dot"
					></span>{card.kind === 'movie'
						? 'Filmmusik läuft. Welches Jahr?'
						: 'Musik läuft. Welches Jahr?'}{/if}
			{:else}<Icon name="scan" size={17} /> Eure erste Karte wartet.{/if}
		</p>
	</div>
	<footer class="flex shrink-0 flex-col gap-3">
		{#if card}<PlaybackBar active={!starting} />{/if}
		<Button variant="primary" size="lg" onclick={openScanner} disabled={starting}
			><Icon name="scan" />{card ? 'Nächste Karte scannen' : 'Karte scannen'}</Button
		>
		{#if !card}<p class="text-center text-xs text-muted">
				Der Songtitel bleibt euer Geheimnis.
			</p>{/if}
	</footer>
</main>

<style>
	.scan-screen {
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: 1.5rem;
		min-height: 0;
		overflow-y: auto;
		width: 100%;
		max-width: 30rem;
		margin-inline: auto;
		padding: 0.75rem 1.25rem max(env(safe-area-inset-bottom), 1.25rem);
	}
	.scan-screen header {
		flex-shrink: 0;
	}
	h2 {
		margin-top: 0.75rem;
		white-space: pre-line;
	}
	.scan-stage {
		display: flex;
		flex: 1;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 1.75rem;
		padding: 1rem 0;
	}
	.record-frame {
		position: relative;
		width: min(64vw, 16rem, 32dvh);
		min-width: 9rem;
		padding: 1.125rem;
	}
	.corner {
		position: absolute;
		width: 1.5rem;
		height: 1.5rem;
		border-color: var(--color-marigold);
	}
	.top-left {
		top: 0;
		left: 0;
		border-top: 2px solid;
		border-left: 2px solid;
		border-top-left-radius: 0.5rem;
	}
	.top-right {
		top: 0;
		right: 0;
		border-top: 2px solid;
		border-right: 2px solid;
		border-top-right-radius: 0.5rem;
	}
	.bottom-left {
		bottom: 0;
		left: 0;
		border-bottom: 2px solid;
		border-left: 2px solid;
		border-bottom-left-radius: 0.5rem;
	}
	.bottom-right {
		bottom: 0;
		right: 0;
		border-bottom: 2px solid;
		border-right: 2px solid;
		border-bottom-right-radius: 0.5rem;
	}
	.scan-status {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		font-size: 0.8125rem;
		color: var(--color-muted);
	}
	.status-dot {
		width: 6px;
		height: 6px;
		flex-shrink: 0;
		border-radius: 50%;
		background: var(--color-marigold);
	}
</style>

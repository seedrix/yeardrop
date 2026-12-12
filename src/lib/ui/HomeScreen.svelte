<script lang="ts">
	import RulesSheet from '$lib/game/RulesSheet.svelte';
	import Brand from './Brand.svelte';
	import Button from './Button.svelte';
	import Icon from './Icon.svelte';
	import Record from './Record.svelte';
	import FullscreenButton from './FullscreenButton.svelte';
	import InstallApp from './InstallApp.svelte';

	let {
		onsignout,
		spotify = true
	}: {
		/** Leaves Spotify, or the YouTube-only mode, for the sign-in page. */
		onsignout?: () => void;
		/** Whether a Spotify session is there; without it only YouTube playlists can be played. */
		spotify?: boolean;
	} = $props();
	let rulesOpen = $state(false);
</script>

<RulesSheet bind:open={rulesOpen} />
<main class="home">
	<header class="masthead fullscreen-toolbar">
		<Brand />
		<div class="flex items-center">
			<FullscreenButton />
			{#if onsignout}<Button
					variant="ghost"
					size="icon"
					onclick={onsignout}
					aria-label={spotify ? 'Von Spotify trennen' : 'Zur Anmeldung'}
					><Icon name="logout" /></Button
				>{/if}
		</div>
	</header>
	<section class="welcome">
		<p class="eyebrow text-marigold">Zusammen wird’s ein guter Abend</p>
		<h1 class="display">Eure Musik.<br /><span>Eure Zeitreise.</span></h1>
		<p>Song hören. Jahr raten. Wer am nächsten liegt, gewinnt.</p>
	</section>
	<nav aria-label="Spielmodus" class="modes">
		<a class="play-mode" href="/play">
			<div class="play-copy">
				<h2 class="display">Einfach<br />losspielen.</h2>
			</div>
			<div class="play-record"><Record /></div>
			<span class="play-action">Playlist wählen <Icon name="forward" size={20} /></span>
		</a>
		{#if spotify}
			<a class="scan-mode mode-row" href="/scan">
				<span class="row-icon"><Icon name="scan" size={26} /></span>
				<span class="row-copy"
					><span class="eyebrow">Mit gedruckten Karten</span>
					<h2>Karte scannen</h2>
					<span>QR-Code rein. Musik an.</span></span
				>
				<Icon name="forward" size={20} />
			</a>
			<a class="print-mode mode-row" href="/cards">
				<span class="row-icon"><Icon name="cards" size={24} /></span>
				<span class="row-copy"
					><h2>Eigene Karten drucken</h2>
					<span>Aus eurer Spotify-Playlist.</span></span
				>
				<Icon name="forward" size={18} />
			</a>
		{/if}
	</nav>
	<InstallApp />
	<footer class="home-footer">
		<button type="button" onclick={() => (rulesOpen = true)}
			><Icon name="info" size={18} /> So wird gespielt</button
		>
		<span>{spotify ? 'Musik über Spotify' : 'Musik über YouTube'}</span>
	</footer>
</main>

<style>
	.home {
		width: 100%;
		max-width: 30rem;
		margin-inline: auto;
		padding: max(env(safe-area-inset-top), 1rem) 1.25rem max(env(safe-area-inset-bottom), 1rem);
	}
	.masthead {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.welcome {
		padding: 1.75rem 0 1.5rem;
	}
	.welcome .eyebrow {
		font-size: 0.625rem;
	}
	h1 {
		margin-top: 0.75rem;
		font-size: clamp(3.4rem, 14vw, 4.4rem);
		line-height: 0.98;
		letter-spacing: -0.025em;
	}
	h1 span {
		color: var(--color-marigold);
	}
	.welcome > p:last-child {
		margin-top: 0.875rem;
		font-size: 0.875rem;
		color: var(--color-muted);
	}
	.modes {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}
	.play-mode {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		border-radius: 1.25rem;
		background: linear-gradient(145deg, var(--color-ink-3), var(--color-ink-2));
		border: 1px solid var(--color-line);
		color: var(--color-paper);
	}
	.play-copy {
		position: relative;
		z-index: 1;
		padding: 1.25rem 1.25rem 1.125rem;
	}
	.play-copy h2 {
		font-size: 3rem;
		line-height: 0.98;
	}
	.play-record {
		position: absolute;
		z-index: 0;
		width: 12rem;
		top: -0.75rem;
		right: -3.25rem;
		transform: rotate(-22deg);
	}
	.play-action {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: 3.5rem;
		margin-inline: 1.25rem;
		border-top: 1px solid var(--color-line);
		color: var(--color-marigold);
		font-size: 0.875rem;
		font-weight: 600;
	}
	.mode-row {
		display: flex;
		align-items: center;
		gap: 0.875rem;
		padding: 1.125rem;
		border: 1px solid var(--color-line);
		border-radius: 1.25rem;
	}
	.scan-mode {
		background: var(--color-ink-2);
	}
	.row-icon {
		display: grid;
		place-items: center;
		flex-shrink: 0;
		width: 2.75rem;
		height: 2.75rem;
		border: 1px solid var(--color-line);
		border-radius: 0.875rem;
	}
	.row-copy {
		flex: 1;
		min-width: 0;
	}
	.row-copy .eyebrow {
		display: block;
		margin-bottom: 0.3rem;
		font-size: 0.5625rem;
	}
	.row-copy h2 {
		font-size: 1rem;
		font-weight: 650;
		line-height: 1.3;
	}
	.row-copy > span:last-child {
		display: block;
		margin-top: 0.25rem;
		font-size: 0.75rem;
		color: var(--color-muted);
	}
	.mode-row > :global(svg) {
		flex-shrink: 0;
	}
	.print-mode {
		background: var(--color-ink-2);
	}
	.print-mode .row-icon {
		border: none;
		color: var(--color-muted);
	}
	.home-footer {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		padding-top: 0.75rem;
	}
	.home-footer button {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		min-height: 44px;
		font-size: 0.75rem;
		font-weight: 550;
	}
	.home-footer > span {
		font-size: 0.625rem;
		color: var(--color-muted);
	}
	@media (hover: hover) {
		.play-mode:hover .play-action {
			color: var(--color-marigold-bright);
		}
		.mode-row:hover {
			border-color: var(--color-muted);
		}
		.home-footer button:hover {
			color: var(--color-marigold);
		}
	}
	@media (max-width: 350px) {
		.home {
			padding-inline: 1rem;
		}
		.play-record {
			right: -5rem;
		}
		.row-copy h2 {
			font-size: 0.9375rem;
		}
	}
</style>

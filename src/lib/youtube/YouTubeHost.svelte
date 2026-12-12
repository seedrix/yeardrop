<!--
	Holds YouTube's embedded player in the app shell: invisible behind the game, so a video never
	gives a song away. When the browser only plays after a tap inside the player, it comes forward
	with everything but its play button covered, and can always be closed again.
-->
<script lang="ts">
	import Button from '$lib/ui/Button.svelte';
	import { youtube } from './player.svelte';

	const host = (element: HTMLElement) => {
		youtube.attach(element);
		return youtube.detach;
	};
</script>

<div class={['youtube', { tap: youtube.needsTap }]} inert={!youtube.needsTap}>
	<div class="frame">
		<div {@attach host}></div>
		<div class="cover" aria-hidden="true"></div>
	</div>
	{#if youtube.needsTap}
		<p class="hint">Einmal auf ▶ tippen, dann läuft die Musik.</p>
		<Button variant="ghost" onclick={youtube.dismissTap}>Schließen</Button>
	{/if}
</div>

<style>
	/* Out of sight but rendered and big enough, or YouTube refuses to play. */
	.youtube {
		position: fixed;
		top: 0;
		left: 0;
		z-index: -1;
		opacity: 0;
		pointer-events: none;
	}
	.frame {
		position: relative;
		width: 240px;
		height: 240px;
		overflow: hidden;
		border-radius: 1rem;
	}
	.youtube.tap {
		inset: 0;
		z-index: 60;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 1rem;
		padding: 1.5rem;
		background: rgb(12 10 28 / 0.85);
		opacity: 1;
		pointer-events: auto;
	}
	/* Covers the video and its title; the hole in the middle leaves YouTube's play button tappable. */
	.cover {
		position: absolute;
		inset: 0;
		background: var(--color-ink-2);
		clip-path: polygon(
			evenodd,
			0 0,
			100% 0,
			100% 100%,
			0 100%,
			0 0,
			30% 36%,
			70% 36%,
			70% 64%,
			30% 64%,
			30% 36%
		);
	}
	.hint {
		max-width: 16rem;
		text-align: center;
		color: var(--color-paper);
	}
</style>

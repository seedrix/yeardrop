<script lang="ts">
	import { fade } from 'svelte/transition';
	import Icon from '$lib/ui/Icon.svelte';
	import Record from '$lib/ui/Record.svelte';
	import { earlierRelease, type GameTrack } from './tracks';

	let {
		track,
		revealed,
		spinning = false,
		hasPrevious = false,
		onadvance,
		onprevious,
		oninfo
	}: {
		track: GameTrack;
		revealed: boolean;
		spinning?: boolean;
		hasPrevious?: boolean;
		/** Tap or swipe left: reveals the card, or moves on once it is revealed. */
		onadvance: () => void;
		/** Swipe right: back to the previous song. */
		onprevious: () => void;
		/** Swipe up or down on a revealed card: more about the song. */
		oninfo: () => void;
	} = $props();

	/** MusicBrainz knows an older release than Spotify's year; the card offers it behind an icon. */
	const earlier = $derived(earlierRelease(track));
	let showEarlier = $state(false);

	const SWIPE_SIDEWAYS = 80;
	const SWIPE_VERTICAL = 60;

	let drag = $state({ x: 0, y: 0 });
	let dragging = $state(false);
	let start: { x: number; y: number } | undefined;
	let axis: 'x' | 'y' | undefined;

	const onPointerDown = (event: PointerEvent) => {
		start = { x: event.clientX, y: event.clientY };
		axis = undefined;
	};
	const onPointerMove = (event: PointerEvent) => {
		if (!start) return;
		const dx = event.clientX - start.x;
		const dy = event.clientY - start.y;
		if (!axis) {
			if (Math.hypot(dx, dy) < 10) return;
			axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
			dragging = true;
			// Captured only once it is a drag, so a plain tap still reaches the card's button.
			(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		}
		if (axis === 'x') {
			// Without a previous song the card only gives a little to the right.
			drag = { x: dx > 0 && !hasPrevious ? dx / 5 : dx, y: 0 };
		} else {
			// The song info would give the answer away, so a hidden card stays put.
			drag = { x: 0, y: revealed ? dy : 0 };
		}
	};
	const cancelDrag = () => {
		start = undefined;
		dragging = false;
		drag = { x: 0, y: 0 };
	};
	const onPointerUp = () => {
		if (!start) return;
		const { x, y } = drag;
		cancelDrag();
		if (x < -SWIPE_SIDEWAYS) onadvance();
		else if (x > SWIPE_SIDEWAYS && hasPrevious) onprevious();
		else if (Math.abs(y) > SWIPE_VERTICAL) oninfo();
	};
</script>

<!-- Swipes are shortcuts; reveal, next and the song info also have buttons below the card. -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	class={['scene', { dragging }]}
	style:transform="translate({drag.x}px, {drag.y}px) rotate({drag.x / 24}deg)"
	onpointerdown={onPointerDown}
	onpointermove={onPointerMove}
	onpointerup={onPointerUp}
	onpointercancel={cancelDrag}
	in:fade={{ duration: 200 }}
>
	<div class={['flip', { flipped: revealed }]}>
		<button
			type="button"
			class="face sleeve"
			onclick={onadvance}
			disabled={revealed}
			aria-hidden={revealed}
			aria-label="Song aufdecken"
		>
			<span class="eyebrow sleeve-label">Hören. Raten. Einordnen.</span>
			<Record {spinning} class="w-[80%]" />
			<div>
				<span class="display question">Welches Jahr?</span><span class="gesture"
					>Tippen oder nach links wischen ←</span
				>
			</div>
		</button>
		<div class="face cover" aria-hidden={!revealed} inert={!revealed}>
			{#if track.imageUrl}<img src={track.imageUrl} alt="" draggable="false" />{/if}
			<div class="cover-text">
				<div class="flex items-center gap-2">
					<span class="display year">{track.year || '…'}</span>
					{#if earlier}
						<button
							type="button"
							class="year-hint"
							onclick={() => (showEarlier = !showEarlier)}
							aria-expanded={showEarlier}
							aria-label="Früheres Erscheinungsjahr anzeigen"
						>
							<Icon name="info" size={22} />
						</button>
					{/if}
				</div>
				{#if earlier && showEarlier}
					<p class="mb-1 text-sm leading-snug">
						<span class="text-marigold">Zuerst erschienen {earlier.year}</span>{earlier.album
							? ` · ${earlier.album}`
							: ''}
						<span class="block text-xs text-white/60"
							>laut MusicBrainz; Spotify nennt {track.year}</span
						>
					</p>
				{/if}
				<span class="line-clamp-2 text-sm text-white/80">{track.artists}</span><span
					class="line-clamp-2 font-semibold">{track.title}</span
				>
			</div>
		</div>
	</div>
</div>

<style>
	.scene {
		width: min(20rem, 100%, max(13rem, calc((100dvh - 15rem) * 0.75)));
		aspect-ratio: 3 / 4;
		perspective: 1200px;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
		transition: transform 0.2s ease-out;
	}
	.scene.dragging {
		transition: none;
	}
	.flip {
		position: relative;
		width: 100%;
		height: 100%;
		transform-style: preserve-3d;
		transition: transform 0.6s cubic-bezier(0.2, 0.7, 0.2, 1);
	}
	.flip.flipped {
		transform: rotateY(180deg);
	}
	.face {
		position: absolute;
		inset: 0;
		overflow: hidden;
		border-radius: var(--radius-card);
		backface-visibility: hidden;
		-webkit-backface-visibility: hidden;
		box-shadow: var(--shadow-card);
	}
	.sleeve {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: space-between;
		padding: 1.25rem;
		background: linear-gradient(
			165deg,
			var(--color-ink-3) 0%,
			var(--color-ink-2) 55%,
			var(--color-ink) 100%
		);
		border: 1px solid var(--color-line);
		color: var(--color-paper);
	}
	.sleeve-label {
		font-size: 10px;
	}
	.question {
		display: block;
		font-size: 2.3rem;
	}
	.gesture {
		display: block;
		margin-top: 0.65rem;
		font-size: 11px;
		color: var(--color-muted);
	}
	.sleeve:focus-visible {
		outline: 2px solid var(--color-marigold);
		outline-offset: -6px;
	}
	.cover {
		transform: rotateY(180deg);
		background: var(--color-ink-2);
		color: #fffdf7;
	}
	.cover img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.cover-text {
		position: absolute;
		inset: auto 0 0;
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
		padding: 5rem 1.25rem 1.25rem;
		background: linear-gradient(
			to top,
			rgb(12 10 28 / 0.97) 0%,
			rgb(12 10 28 / 0.85) 50%,
			transparent 100%
		);
		text-align: left;
	}
	.year {
		font-size: clamp(4rem, 12dvh, 6.5rem);
		color: var(--color-marigold);
		margin-block: 0.3rem;
	}
	.year-hint {
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		border-radius: 50%;
		color: rgb(255 253 247 / 0.8);
	}
	.year-hint:hover,
	.year-hint[aria-expanded='true'] {
		color: var(--color-marigold);
	}
	@media (max-height: 640px) {
		.sleeve {
			padding: 1rem;
		}
		.question {
			font-size: 1.75rem;
		}
		.gesture {
			margin-top: 0.3rem;
		}
		.sleeve :global(.record) {
			max-width: 58%;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.scene,
		.flip {
			transition: none;
		}
	}
</style>

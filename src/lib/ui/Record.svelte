<script lang="ts">
	interface Props {
		spinning?: boolean;
		/** Text printed along the top of the label, as written (the name is always lowercase). */
		topText?: string;
		/** Text printed along the bottom of the label. */
		bottomText?: string;
		/** Picture shown as the label instead of the printed text, like a picture disc. */
		labelImage?: string;
		class?: string;
	}

	let {
		spinning = false,
		topText = 'yeardrop',
		bottomText = 'Welches Jahr?',
		labelImage,
		class: className
	}: Props = $props();
</script>

<div class={['record', className]} aria-hidden="true">
	<div class={['disc', { spinning }]}></div>
	<div class="label" style:background-image={labelImage ? `url(${labelImage})` : undefined}>
		<!-- Printed like a 45 label: one line curving over the hole, one curving under it. -->
		<svg viewBox="0 0 100 100" class="print" class:hidden={!!labelImage}>
			<defs>
				<!-- Both arcs run left to right so the letters stay upright; the bottom one passes under the hole. -->
				<path id="record-arc-top" d="M 19 50 A 31 31 0 0 1 81 50" />
				<path id="record-arc-bottom" d="M 10 50 A 40 40 0 0 0 90 50" />
			</defs>
			<text>
				<textPath href="#record-arc-top" startOffset="50%" text-anchor="middle">
					{topText}
				</textPath>
			</text>
			<text>
				<textPath href="#record-arc-bottom" startOffset="50%" text-anchor="middle">
					{bottomText.toUpperCase()}
				</textPath>
			</text>
		</svg>
		<div class="hole"></div>
	</div>
	<div class="sheen"></div>
</div>

<style>
	.record {
		position: relative;
		aspect-ratio: 1;
		border-radius: 50%;
		box-shadow: 0 18px 40px -10px rgb(0 0 0 / 0.4);
	}

	.disc {
		width: 100%;
		height: 100%;
		border-radius: 50%;
		background: repeating-radial-gradient(circle at 50% 50%, #141221 0 1.5px, #1f1c2f 1.5px 3.5px);
		box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.06);
	}

	.disc.spinning {
		animation: spin 2.4s linear infinite;
	}

	.label {
		position: absolute;
		inset: 29%;
		border-radius: 50%;
		background: var(--color-marigold) center / cover no-repeat;
		display: grid;
		place-items: center;
	}

	.print {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		fill: var(--color-on-marigold);
		font-family: var(--font-display);
		font-weight: 800;
		font-size: 9.5px;
		letter-spacing: 0.12em;
	}

	.hole {
		width: 9%;
		aspect-ratio: 1;
		border-radius: 50%;
		background: var(--color-on-marigold);
		box-shadow: inset 0 1px 2px rgb(0 0 0 / 0.6);
	}

	/* Static highlight so the light stays put while the record turns. */
	.sheen {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		pointer-events: none;
		background: linear-gradient(
			140deg,
			rgb(255 255 255 / 0.16),
			transparent 32%,
			transparent 68%,
			rgb(255 255 255 / 0.06)
		);
	}

	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.disc.spinning {
			animation: none;
		}
	}
</style>

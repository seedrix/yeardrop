<script lang="ts">
	import Record from './Record.svelte';
</script>

<div class="timeline-art" aria-hidden="true">
	<div class="sleeve-back"><span>SEITE A / SEITE B</span></div>
	<div class="vinyl"><Record topText="yeardrop" bottomText="Gute Musik. Gute Zeit." /></div>
	<div class="year-card">
		<span>DEIN NÄCHSTER SONG</span><strong>19<span>?</span>8</strong><i>Hören. Raten. Einordnen.</i>
	</div>
	<div class="timeline">
		<span>1970</span><b></b><span>1990</span><b></b><span>2010</span><b></b><span>2030</span>
	</div>
</div>

<style>
	.timeline-art {
		position: relative;
		width: 100%;
		height: 21rem;
		container-type: inline-size;
	}
	.sleeve-back {
		position: absolute;
		width: 60%;
		height: 76%;
		left: 10%;
		top: 7%;
		border: 1px solid var(--color-line);
		background: var(--color-ink-3);
		transform: rotate(-10deg);
		border-radius: 6px;
	}
	.sleeve-back > span {
		position: absolute;
		bottom: 15px;
		left: 18px;
		font-size: 9px;
		letter-spacing: 0.15em;
	}
	.vinyl {
		position: absolute;
		width: 65%;
		max-width: 19rem;
		right: 0;
		top: 0;
	}
	.year-card {
		position: absolute;
		left: 5%;
		top: 17%;
		width: 60%;
		height: 65%;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		padding: 0.875rem;
		border-radius: 6px;
		background: var(--color-marigold);
		color: var(--color-on-marigold);
		transform: rotate(-5deg);
		box-shadow: var(--shadow-card);
	}
	.year-card > span {
		font-size: clamp(5px, 2.6cqw, 9px);
		letter-spacing: 0.12em;
		font-weight: 600;
	}
	.year-card strong {
		font-family: var(--font-display);
		font-size: clamp(3rem, 16cqw, 5.5rem);
		font-weight: 800;
		line-height: 1;
		letter-spacing: -0.04em;
	}
	.year-card strong span {
		color: var(--color-ink-3);
	}
	.year-card i {
		font-size: clamp(6px, 3cqw, 11px);
		font-style: normal;
	}
	.timeline {
		position: absolute;
		bottom: 0;
		left: 3%;
		right: 3%;
		display: flex;
		align-items: center;
		gap: 9px;
		font-size: 10px;
		font-weight: 500;
		color: var(--color-muted);
	}
	.timeline b {
		flex: 1;
		height: 1px;
		background: var(--color-line);
	}
	@media (max-width: 420px) {
		.timeline-art {
			height: 17rem;
		}
	}
</style>

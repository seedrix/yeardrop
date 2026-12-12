<script lang="ts">
	let { href = '/' }: { href?: string } = $props();
</script>

<a {href} class="brand" aria-label="yeardrop Startseite">
	<img src="/logo.svg" width="44" height="44" alt="" />
	<span class="brand-name">year<span class="brand-accent">drop</span></span>
</a>

<style>
	.brand {
		display: inline-flex;
		align-items: center;
		gap: 0.6rem;
		min-height: 44px;
	}
	/* The name is always written in lowercase. */
	.brand-name {
		font-size: 1.25rem;
		font-weight: 750;
		line-height: 1;
		letter-spacing: -0.02em;
	}
	.brand-accent {
		color: var(--color-marigold);
	}
</style>

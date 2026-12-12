<script lang="ts">
	import type { Snippet } from 'svelte';
	import { goHome } from '$lib/app/navigation.svelte';
	import Button from './Button.svelte';
	import Icon from './Icon.svelte';
	import FullscreenButton from './FullscreenButton.svelte';

	interface Props {
		title: string;
		/** Where the back button leads; the home screen by default. */
		onback?: () => void;
		backLabel?: string;
		/** Optional content on the right, such as a counter. */
		trailing?: Snippet;
	}

	let {
		title,
		onback = () => void goHome(),
		backLabel = 'Zur Startseite',
		trailing
	}: Props = $props();
</script>

<header
	class="fullscreen-toolbar mx-auto flex w-full max-w-[30rem] items-center shrink-0 gap-3 px-4 py-3 safe-top"
>
	<Button variant="ghost" size="icon" onclick={onback} aria-label={backLabel}>
		<Icon name="back" />
	</Button>
	<h1 class="min-w-0 flex-1 truncate text-center text-sm font-semibold">{title}</h1>
	<div class="flex min-w-11 items-center justify-end">
		{#if trailing}{@render trailing()}{/if}
		<FullscreenButton />
	</div>
</header>

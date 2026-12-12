<script lang="ts">
	import { onMount } from 'svelte';
	import { installation } from '$lib/app/installation.svelte';
	import '@fontsource-variable/big-shoulders-display';
	import '@fontsource-variable/instrument-sans';
	import '../app.css';
	import Toaster from '$lib/ui/Toaster.svelte';

	let { children } = $props();

	onMount(() => installation.listen());
</script>

<svelte:head>
	<title>yeardrop</title>
</svelte:head>

{@render children()}
<Toaster />

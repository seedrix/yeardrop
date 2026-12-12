<script lang="ts">
	import SignInScreen from '$lib/ui/SignInScreen.svelte';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
</script>

<SignInScreen {data} />

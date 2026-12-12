<script lang="ts">
	import { onMount } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { navigationState } from '$lib/app/navigation.svelte';
	import { signOut } from '$lib/app/report';
	import { session } from '$lib/spotify/auth.svelte';
	import { describePlayerError } from '$lib/spotify/errors';
	import { player } from '$lib/spotify/player.svelte';
	import { toasts } from '$lib/ui/toasts.svelte';
	import YouTubeHost from '$lib/youtube/YouTubeHost.svelte';

	let { children } = $props();

	// Without Spotify (YouTube only) there is no Spotify player to connect.
	onMount(() => {
		if (session.signedIn) {
			void player.connect();
		}
	});

	afterNavigate((navigation) => {
		navigationState.cameFromHome =
			navigation.type === 'link' || navigation.type === 'goto'
				? navigation.from?.url.pathname === '/'
				: false;
	});

	// The SDK connection rarely survives the phone sleeping; reconnect when the app is back.
	const onVisibilityChange = () => {
		if (document.visibilityState === 'visible' && session.signedIn && player.status === 'offline') {
			void player.reconnect();
		}
	};

	// Surface player errors as they happen. A dead session ends in the sign-in page.
	$effect(() => {
		const error = player.error;
		if (!error) {
			return;
		}
		if (error.type === 'authentication') {
			void signOut(describePlayerError(error));
		} else {
			toasts.error(describePlayerError(error));
			player.clearPlaybackError();
		}
	});
</script>

<svelte:document onvisibilitychange={onVisibilityChange} />

<div class="app-shell flex h-dvh flex-col">
	{@render children()}
</div>
<YouTubeHost />

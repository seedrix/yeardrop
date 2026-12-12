<script lang="ts">
	import { goto } from '$app/navigation';
	import { signOut } from '$lib/app/report';
	import { withoutSpotify } from '$lib/app/without-spotify.svelte';
	import { session } from '$lib/spotify/auth.svelte';
	import HomeScreen from '$lib/ui/HomeScreen.svelte';

	const leave = () => {
		if (session.signedIn) {
			void signOut();
		} else {
			withoutSpotify.disable();
			void goto('/sign-in');
		}
	};
</script>

<div class="min-h-0 flex-1 overflow-y-auto">
	<HomeScreen spotify={session.signedIn} onsignout={leave} />
</div>

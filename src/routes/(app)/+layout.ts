import { redirect } from '@sveltejs/kit';
import { OPEN_WITHOUT_SPOTIFY, withoutSpotify } from '$lib/app/without-spotify.svelte';
import { session } from '$lib/spotify/auth.svelte';
import type { LayoutLoad } from './$types';

/** Everything under this group needs a Spotify session, except home and play without Spotify. */
export const load: LayoutLoad = ({ url }) => {
	const youTubeOnly = withoutSpotify.enabled && OPEN_WITHOUT_SPOTIFY.has(url.pathname);
	if (!session.signedIn && !youTubeOnly) {
		const returnTo = encodeURIComponent(url.pathname + url.search);
		redirect(302, `/sign-in?returnTo=${returnTo}`);
	}
};

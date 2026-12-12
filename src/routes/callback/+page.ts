import { redirect } from '@sveltejs/kit';
import { signInUrl } from '$lib/app/report';
import { getMe } from '$lib/spotify/api';
import { session, SpotifyAuthError } from '$lib/spotify/auth.svelte';
import { isNotAllowlisted, NOT_ALLOWLISTED_MESSAGE } from '$lib/spotify/errors';
import type { PageLoad } from './$types';

/** Spotify sends the user back here; exchange the code and continue into the app. */
export const load: PageLoad = async ({ url }) => {
	let target: string;
	try {
		target = await session.completeSignIn(url);
	} catch (e) {
		console.error('Sign-in could not be completed:', e);
		const revisited =
			session.signedIn && e instanceof SpotifyAuthError && e.code === 'no_pending_sign_in';
		redirect(
			302,
			revisited
				? '/'
				: signInUrl(e instanceof Error ? e.message : 'Die Anmeldung ist fehlgeschlagen.')
		);
	}

	// A development-mode app lets anyone sign in but refuses the API calls of accounts that are
	// not on its list. Find that out now, not when the first song should play.
	try {
		await getMe();
	} catch (e) {
		if (isNotAllowlisted(e)) {
			session.signOut();
			redirect(302, signInUrl(NOT_ALLOWLISTED_MESSAGE, 'not-allowlisted'));
		}
		// Anything else (offline, hiccup) is not a reason to block the sign-in.
		console.warn('Could not verify the account after sign-in:', e);
	}

	redirect(302, target);
};

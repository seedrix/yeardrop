import { goto } from '$app/navigation';
import { describeError, isNotAllowlisted, needsSignIn } from '$lib/spotify/errors';
import { session } from '$lib/spotify/auth.svelte';
import { player } from '$lib/spotify/player.svelte';
import { toasts } from '$lib/ui/toasts.svelte';

/** Extra context the sign-in page can turn into concrete instructions. */
export type SignInHint = 'not-allowlisted';

export const signInUrl = (reason?: string, hint?: SignInHint) => {
	const params = new URLSearchParams();
	if (reason) {
		params.set('reason', reason);
	}
	if (hint) {
		params.set('hint', hint);
	}
	const query = params.toString();
	return query ? `/sign-in?${query}` : '/sign-in';
};

/** Ends the session and returns to the sign-in page, optionally with a reason to display. */
export const signOut = (reason?: string, hint?: SignInHint) => {
	player.disconnect();
	session.signOut();
	return goto(signInUrl(reason, hint), { replaceState: true });
};

/**
 * Shows an error to the user. When the session is gone for good, signs out and explains why on
 * the sign-in page instead.
 */
export const reportError = (error: unknown, fallback: string) => {
	console.error(error);
	if (isNotAllowlisted(error)) {
		void signOut(describeError(error, fallback), 'not-allowlisted');
		return;
	}
	if (needsSignIn(error)) {
		void signOut(describeError(error, fallback));
		return;
	}
	toasts.error(describeError(error, fallback));
};

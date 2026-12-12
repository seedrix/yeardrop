import { redirect } from '@sveltejs/kit';
import type { SignInHint } from '$lib/app/report';
import { session } from '$lib/spotify/auth.svelte';
import type { PageLoad } from './$types';

export const load: PageLoad = ({ url }) => {
	const returnTo = url.searchParams.get('returnTo');
	if (session.signedIn) {
		redirect(302, returnTo?.startsWith('/') ? returnTo : '/');
	}
	const hint = url.searchParams.get('hint');
	return {
		reason: url.searchParams.get('reason'),
		hint: hint === 'not-allowlisted' ? (hint as SignInHint) : null,
		returnTo: returnTo?.startsWith('/') ? returnTo : '/'
	};
};

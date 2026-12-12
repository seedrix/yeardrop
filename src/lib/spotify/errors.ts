import { SpotifyApiError } from './api';
import { SpotifyAuthError } from './auth.svelte';
import { PlayerNotReadyError, type PlayerError } from './player.svelte';

/** True when the only way forward is to connect with Spotify again. */
export const needsSignIn = (error: unknown) =>
	error instanceof SpotifyAuthError &&
	(error.code === 'signed_out' || error.code === 'session_expired');

/**
 * A development-mode Spotify app admits only the accounts its owner listed. Everyone else gets
 * through the sign-in and is then refused by every API call with this 403.
 */
export const isNotAllowlisted = (error: unknown) =>
	error instanceof SpotifyApiError &&
	error.status === 403 &&
	/not registered|not approved|user management|allowlist|whitelist/i.test(error.message);

export const NOT_ALLOWLISTED_MESSAGE =
	'Dein Spotify-Account ist für diese App noch nicht freigeschaltet.';

/** A short German sentence a player at the table can act on. */
export const describeError = (error: unknown, fallback: string): string => {
	if (error instanceof SpotifyAuthError) {
		return error.message;
	}
	if (error instanceof PlayerNotReadyError) {
		return 'Der Spotify-Player ist nicht bereit. Ist Premium aktiv und der Account für die App freigegeben?';
	}
	if (isNotAllowlisted(error)) {
		return NOT_ALLOWLISTED_MESSAGE;
	}
	if (error instanceof SpotifyApiError) {
		switch (error.status) {
			case 403:
				return error.reason === 'PREMIUM_REQUIRED'
					? 'Für die Wiedergabe braucht es Spotify Premium.'
					: `${fallback} Spotify erlaubt das nicht (${error.message}).`;
			case 404:
				return 'Spotify findet den Player nicht. Kurz warten und noch einmal versuchen.';
			case 429:
				return 'Spotify bremst gerade. Einen Moment warten und noch einmal versuchen.';
			default:
				return `${fallback} (Spotify ${error.status}: ${error.message})`;
		}
	}
	if (error instanceof TypeError) {
		return 'Keine Verbindung zu Spotify. Ist das Gerät online?';
	}
	if (error instanceof Error && error.message) {
		return `${fallback} (${error.message})`;
	}
	return fallback;
};

export const describePlayerError = (error: PlayerError): string => {
	switch (error.type) {
		case 'authentication':
			return 'Spotify akzeptiert die Verbindung nicht mehr. Bitte neu verbinden.';
		case 'account':
			return 'Für die Wiedergabe braucht es Spotify Premium.';
		case 'initialization':
			return 'Der Spotify-Player läuft in diesem Browser nicht.';
		case 'playback':
			return error.message === 'autoplay_failed'
				? 'Der Browser blockiert den Ton. Auf Abspielen tippen.'
				: `Spotify kann den Song nicht abspielen (${error.message}).`;
	}
};

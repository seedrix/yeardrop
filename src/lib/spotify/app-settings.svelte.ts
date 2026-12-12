/**
 * Which Spotify app (client ID) the sign-in uses. By default the app built into this deployment;
 * a user can switch to their own Spotify developer app, for example because a development-mode
 * app only admits five allowlisted users. PKCE needs no client secret, so the client ID is all
 * that is required, plus this deployment's redirect URI registered in their app.
 *
 * The redirect URI is `<origin>/callback` of the page itself, so one build serves every address
 * it is deployed to (songs-timeline.web.app, yeardrop.web.app, 127.0.0.1:5173 in development).
 */
import { browser } from '$app/environment';
import { PUBLIC_SPOTIFY_CLIENT_ID } from '$env/static/public';

const CLIENT_ID_KEY = 'songs-timeline.client-id';

export const isValidClientId = (value: string) => /^[a-f0-9]{32}$/i.test(value.trim());

const readCustomClientId = () => {
	const stored = localStorage.getItem(CLIENT_ID_KEY);
	return stored && isValidClientId(stored) ? stored : null;
};

export class SpotifyAppSettings {
	#customClientId = $state<string | null>(null);

	constructor() {
		if (!browser) {
			return;
		}
		this.#customClientId = readCustomClientId();
		window.addEventListener('storage', (event) => {
			if (event.key === CLIENT_ID_KEY || event.key === null) {
				this.#customClientId = readCustomClientId();
			}
		});
	}

	get defaultClientId() {
		return PUBLIC_SPOTIFY_CLIENT_ID.trim();
	}

	get redirectUri() {
		return browser ? `${window.location.origin}/callback` : '';
	}

	/** The client ID used for the next sign-in. */
	get clientId() {
		return this.#customClientId ?? this.defaultClientId;
	}

	get customClientId() {
		return this.#customClientId;
	}

	get usesCustomApp() {
		return this.#customClientId !== null;
	}

	/** Stores a user's own client ID, or clears it with `null` to go back to the built-in app. */
	setCustomClientId(value: string | null) {
		const trimmed = value?.trim() ?? '';
		if (!trimmed) {
			this.#customClientId = null;
			localStorage.removeItem(CLIENT_ID_KEY);
			return;
		}
		if (!isValidClientId(trimmed)) {
			throw new Error('Eine Client-ID besteht aus 32 Zeichen (0-9, a-f).');
		}
		this.#customClientId = trimmed.toLowerCase();
		localStorage.setItem(CLIENT_ID_KEY, this.#customClientId);
	}
}

export const spotifyApp = new SpotifyAppSettings();

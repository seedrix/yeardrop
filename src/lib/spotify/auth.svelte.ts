/**
 * Spotify sign-in for a browser-only app: Authorization Code with PKCE, tokens in localStorage,
 * refresh tokens rotated on every refresh.
 *
 * https://developer.spotify.com/documentation/web-api/tutorials/code-pkce-flow
 * https://developer.spotify.com/documentation/web-api/tutorials/refreshing-tokens
 */
import { browser } from '$app/environment';
import { spotifyApp } from './app-settings.svelte';

const AUTHORIZE_URL = 'https://accounts.spotify.com/authorize';
const TOKEN_URL = 'https://accounts.spotify.com/api/token';

// `streaming`, `user-read-email` and `user-read-private` are required by the Web Playback SDK.
const SCOPES = [
	'streaming',
	'user-read-email',
	'user-read-private',
	'user-read-playback-state',
	'user-modify-playback-state',
	'user-read-currently-playing',
	'playlist-read-private',
	'playlist-read-collaborative',
	// Create the favourites playlist and add songs to it.
	'playlist-modify-private',
	'playlist-modify-public'
];

const SESSION_KEY = 'songs-timeline.session';
const PENDING_KEY = 'songs-timeline.pending-sign-in';
/** A sign-in that has not returned from Spotify after this long is considered abandoned. */
const PENDING_MAX_AGE = 15 * 60 * 1000;

export interface Tokens {
	accessToken: string;
	refreshToken: string;
	/** Unix time in ms at which the access token stops working. */
	expiresAt: number;
	/** Unix time in ms at which the access token was issued. */
	issuedAt: number;
	/** The Spotify app that issued the tokens; refreshes must use the same one. */
	clientId?: string;
	/** Space-separated scopes Spotify granted. Missing in sessions stored before it was recorded. */
	scope?: string;
}

interface PendingSignIn {
	verifier: string;
	state: string;
	returnTo: string;
	createdAt: number;
	clientId: string;
}

interface TokenResponse {
	access_token?: string;
	refresh_token?: string;
	expires_in?: number;
	scope?: string;
	error?: string;
	error_description?: string;
}

export type AuthErrorCode =
	| 'signed_out'
	| 'session_expired'
	| 'denied'
	| 'no_pending_sign_in'
	| 'state_mismatch'
	| 'exchange_failed'
	| 'network';

export class SpotifyAuthError extends Error {
	code: AuthErrorCode;

	constructor(code: AuthErrorCode, message: string) {
		super(message);
		this.name = 'SpotifyAuthError';
		this.code = code;
	}
}

const randomString = (length: number) => {
	const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
	const values = crypto.getRandomValues(new Uint8Array(length));
	return Array.from(values, (value) => alphabet[value % alphabet.length]).join('');
};

const base64url = (bytes: ArrayBuffer) =>
	btoa(String.fromCharCode(...new Uint8Array(bytes)))
		.replace(/=/g, '')
		.replace(/\+/g, '-')
		.replace(/\//g, '_');

const codeChallenge = async (verifier: string) =>
	base64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));

const readJson = <T>(key: string): T | null => {
	try {
		const raw = localStorage.getItem(key);
		return raw ? (JSON.parse(raw) as T) : null;
	} catch {
		localStorage.removeItem(key);
		return null;
	}
};

const readTokens = (): Tokens | null => {
	const tokens = readJson<Tokens>(SESSION_KEY);
	if (!tokens?.accessToken || !tokens.refreshToken || !tokens.expiresAt) {
		return null;
	}
	return tokens;
};

const writeTokens = (tokens: Tokens | null) => {
	if (tokens) {
		localStorage.setItem(SESSION_KEY, JSON.stringify(tokens));
	} else {
		localStorage.removeItem(SESSION_KEY);
	}
};

const postToken = async (body: Record<string, string>): Promise<TokenResponse> => {
	let response: Response;
	try {
		response = await fetch(TOKEN_URL, {
			method: 'POST',
			headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
			body: new URLSearchParams(body)
		});
	} catch {
		throw new SpotifyAuthError('network', 'Spotify ist gerade nicht erreichbar.');
	}
	return (await response.json().catch(() => ({}))) as TokenResponse;
};

const toTokens = (response: TokenResponse, clientId: string, previous?: Tokens): Tokens => {
	const refreshToken = response.refresh_token ?? previous?.refreshToken;
	if (!response.access_token || !refreshToken) {
		throw new SpotifyAuthError('exchange_failed', 'Spotify hat kein Token geliefert.');
	}
	const issuedAt = Date.now();
	return {
		accessToken: response.access_token,
		refreshToken,
		issuedAt,
		expiresAt: issuedAt + (response.expires_in ?? 3600) * 1000,
		clientId,
		scope: response.scope ?? previous?.scope
	};
};

export class SpotifySession {
	#tokens = $state<Tokens | null>(null);
	#refreshing: Promise<Tokens> | null = null;

	constructor() {
		if (!browser) {
			return;
		}
		this.#tokens = readTokens();
		// Another tab may sign in, sign out or refresh; follow it instead of fighting over tokens.
		window.addEventListener('storage', (event) => {
			if (event.key === SESSION_KEY || event.key === null) {
				this.#tokens = readTokens();
			}
		});
	}

	get signedIn() {
		return this.#tokens !== null;
	}

	/** The Spotify app the current session was created with. */
	get clientId() {
		return this.#tokens?.clientId ?? spotifyApp.defaultClientId;
	}

	/**
	 * True when Spotify granted every one of `scopes`. Adding a scope to `SCOPES` does not extend
	 * existing sessions; they need a new sign-in first.
	 */
	hasScopes(scopes: string[]) {
		const granted = this.#tokens?.scope?.split(' ') ?? [];
		return scopes.every((scope) => granted.includes(scope));
	}

	/** Starts the sign-in redirect. `returnTo` is the in-app path to open afterwards. */
	async signIn(returnTo = '/') {
		const verifier = randomString(64);
		const state = randomString(24);
		const clientId = spotifyApp.clientId;
		const pending: PendingSignIn = {
			verifier,
			state,
			returnTo,
			createdAt: Date.now(),
			clientId
		};
		localStorage.setItem(PENDING_KEY, JSON.stringify(pending));

		const url = new URL(AUTHORIZE_URL);
		url.search = new URLSearchParams({
			client_id: clientId,
			response_type: 'code',
			redirect_uri: spotifyApp.redirectUri,
			scope: SCOPES.join(' '),
			state,
			code_challenge_method: 'S256',
			code_challenge: await codeChallenge(verifier)
		}).toString();

		window.location.assign(url.toString());
	}

	/**
	 * Handles the redirect back from Spotify. Resolves with the path to continue to, or throws a
	 * `SpotifyAuthError` describing why the sign-in did not complete.
	 */
	async completeSignIn(url: URL): Promise<string> {
		const pending = readJson<PendingSignIn>(PENDING_KEY);
		// The code is single-use, so forget the pending sign-in before trying to exchange it.
		localStorage.removeItem(PENDING_KEY);

		const error = url.searchParams.get('error');
		if (error) {
			throw new SpotifyAuthError(
				'denied',
				error === 'access_denied'
					? 'Der Zugriff auf Spotify wurde abgelehnt.'
					: `Spotify hat die Anmeldung abgelehnt (${error}).`
			);
		}

		const code = url.searchParams.get('code');
		if (!pending || !code || Date.now() - pending.createdAt > PENDING_MAX_AGE) {
			throw new SpotifyAuthError(
				'no_pending_sign_in',
				'Die Anmeldung ist unvollständig. Bitte noch einmal verbinden.'
			);
		}
		if (url.searchParams.get('state') !== pending.state) {
			throw new SpotifyAuthError(
				'state_mismatch',
				'Die Antwort von Spotify passt nicht zu dieser Anmeldung. Bitte noch einmal verbinden.'
			);
		}

		// Older pending entries have no client ID; they were created with the built-in app.
		const clientId = pending.clientId ?? spotifyApp.defaultClientId;
		const response = await postToken({
			client_id: clientId,
			grant_type: 'authorization_code',
			code,
			redirect_uri: spotifyApp.redirectUri,
			code_verifier: pending.verifier
		});
		if (response.error) {
			throw new SpotifyAuthError(
				'exchange_failed',
				`Spotify hat das Token verweigert: ${response.error_description ?? response.error}`
			);
		}

		this.#store(toTokens(response, clientId));
		return pending.returnTo.startsWith('/') ? pending.returnTo : '/';
	}

	signOut() {
		this.#store(null);
	}

	/**
	 * Returns an access token that stays valid for at least `minRemainingMs`, refreshing it first
	 * when necessary. Throws a `SpotifyAuthError` when there is no usable session.
	 */
	async getAccessToken(minRemainingMs = 60_000): Promise<string> {
		const tokens = this.#tokens;
		if (!tokens) {
			throw new SpotifyAuthError('signed_out', 'Nicht mit Spotify verbunden.');
		}
		if (tokens.expiresAt - Date.now() > minRemainingMs) {
			return tokens.accessToken;
		}
		return (await this.refresh()).accessToken;
	}

	/** Forces a refresh, for example after Spotify answered 401. Concurrent callers share one request. */
	refresh(): Promise<Tokens> {
		if (!this.#refreshing) {
			this.#refreshing = this.#refresh().finally(() => {
				this.#refreshing = null;
			});
		}
		return this.#refreshing;
	}

	async #refresh(): Promise<Tokens> {
		const current = this.#tokens;
		if (!current) {
			throw new SpotifyAuthError('signed_out', 'Nicht mit Spotify verbunden.');
		}

		// Another tab may already have rotated the tokens; use its result instead of a stale refresh token.
		const stored = readTokens();
		if (stored && stored.issuedAt > current.issuedAt && stored.expiresAt - Date.now() > 60_000) {
			this.#tokens = stored;
			return stored;
		}

		// Sessions stored before client IDs were recorded came from the built-in app.
		const clientId = current.clientId ?? spotifyApp.defaultClientId;
		const response = await postToken({
			client_id: clientId,
			grant_type: 'refresh_token',
			refresh_token: current.refreshToken
		});

		if (response.error) {
			// Only a rejected refresh token ends the session; a hiccup should not sign the user out.
			if (response.error === 'invalid_grant' || response.error === 'invalid_client') {
				this.#store(null);
				throw new SpotifyAuthError(
					'session_expired',
					'Die Verbindung zu Spotify ist abgelaufen. Bitte neu verbinden.'
				);
			}
			throw new SpotifyAuthError(
				'network',
				`Spotify konnte das Token nicht erneuern (${response.error_description ?? response.error}).`
			);
		}

		const tokens = toTokens(response, clientId, current);
		this.#store(tokens);
		return tokens;
	}

	#store(tokens: Tokens | null) {
		this.#tokens = tokens;
		writeTokens(tokens);
	}
}

export const session = new SpotifySession();

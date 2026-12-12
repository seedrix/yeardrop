/**
 * Thin client for the Spotify Web API. Every request goes through `spotifyRequest`, which attaches
 * a fresh access token, retries once after a 401 with a refreshed token, and honours 429 back-off.
 */
import { session } from './auth.svelte';
import type {
	SpotifyArtistDetails,
	SpotifyDevice,
	SpotifyPage,
	SpotifyPlaylist,
	SpotifyPlaylistItem,
	SpotifyTrack,
	SpotifyUser
} from './types';

const API = 'https://api.spotify.com/v1';

export class SpotifyApiError extends Error {
	status: number;
	reason?: string;

	constructor(status: number, message: string, reason?: string) {
		super(message);
		this.name = 'SpotifyApiError';
		this.status = status;
		this.reason = reason;
	}
}

interface RequestOptions {
	method?: 'GET' | 'PUT' | 'POST' | 'DELETE';
	query?: Record<string, string | number | boolean | undefined>;
	body?: unknown;
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const toApiError = async (response: Response) => {
	let message = `Spotify antwortet mit ${response.status}`;
	let reason: string | undefined;
	try {
		const json = await response.json();
		message = json?.error?.message ?? message;
		reason = json?.error?.reason;
	} catch {
		// The body is not JSON (or empty); keep the status-based message.
	}
	return new SpotifyApiError(response.status, message, reason);
};

export async function spotifyRequest<T = void>(
	path: string,
	options: RequestOptions = {}
): Promise<T> {
	const url = new URL(path.startsWith('http') ? path : `${API}${path}`);
	for (const [key, value] of Object.entries(options.query ?? {})) {
		if (value !== undefined) {
			url.searchParams.set(key, String(value));
		}
	}

	let token = await session.getAccessToken();
	let retriedAuth = false;
	let retriedRateLimit = false;

	while (true) {
		const response = await fetch(url, {
			method: options.method ?? 'GET',
			headers: {
				Authorization: `Bearer ${token}`,
				...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {})
			},
			body: options.body !== undefined ? JSON.stringify(options.body) : undefined
		});

		if (response.status === 401 && !retriedAuth) {
			retriedAuth = true;
			token = (await session.refresh()).accessToken;
			continue;
		}
		if (response.status === 429 && !retriedRateLimit) {
			retriedRateLimit = true;
			const seconds = Number(response.headers.get('Retry-After') ?? 1);
			await delay(Math.min(Number.isFinite(seconds) ? seconds : 1, 10) * 1000);
			continue;
		}
		if (!response.ok) {
			throw await toApiError(response);
		}

		const text = await response.text();
		return (text ? JSON.parse(text) : undefined) as T;
	}
}

/** Pages fetched at the same time; enough to be quick without running into Spotify's rate limit. */
const PAGE_CONCURRENCY = 4;

/**
 * Fetches every item of a paged collection. The first page tells how many items there are; the
 * remaining pages are then fetched a few at a time instead of one after another, which matters for
 * playlists with hundreds of songs.
 */
async function fetchAll<T>(
	path: string,
	limit: number,
	onProgress?: (loaded: number, total: number) => void
): Promise<T[]> {
	const first = await spotifyRequest<SpotifyPage<T>>(path, { query: { limit, offset: 0 } });
	const pages: (T | null)[][] = [first.items];
	let loaded = first.items.length;
	onProgress?.(loaded, first.total);

	if (first.next) {
		const pageSize = first.limit || limit;
		const offsets: number[] = [];
		for (let offset = pageSize; offset < first.total; offset += pageSize) {
			offsets.push(offset);
		}
		let nextOffset = 0;
		const worker = async () => {
			while (nextOffset < offsets.length) {
				const slot = nextOffset++;
				const page = await spotifyRequest<SpotifyPage<T>>(path, {
					query: { limit: pageSize, offset: offsets[slot] }
				});
				pages[slot + 1] = page.items;
				loaded += page.items.length;
				onProgress?.(loaded, first.total);
			}
		};
		await Promise.all(
			Array.from({ length: Math.min(PAGE_CONCURRENCY, offsets.length) }, () => worker())
		);
	}

	// The API occasionally returns null entries.
	return pages.flat().filter((item): item is T => item !== null);
}

export const getMe = () => spotifyRequest<SpotifyUser>('/me');

export const getMyPlaylists = () => fetchAll<SpotifyPlaylist>('/me/playlists', 50);

export const getPlaylist = (playlistId: string) =>
	spotifyRequest<SpotifyPlaylist>(`/playlists/${playlistId}`);

/**
 * All items of a playlist. Since February 2026 Spotify only returns items for playlists the user
 * owns or collaborates on; everything else answers 403.
 */
export const getPlaylistItems = (
	playlistId: string,
	onProgress?: (loaded: number, total: number) => void
) => fetchAll<SpotifyPlaylistItem>(`/playlists/${playlistId}/items`, 50, onProgress);

export interface NewPlaylist {
	name: string;
	description?: string;
	/**
	 * Spotify defaults to `true`, which lists the playlist on the user's profile. `false` only keeps
	 * it off the profile: the Web API cannot restrict access, so anyone with the link can open it.
	 */
	public?: boolean;
}

export const createPlaylist = (playlist: NewPlaylist) =>
	spotifyRequest<SpotifyPlaylist>('/me/playlists', { method: 'POST', body: playlist });

/** Changes the name, description or profile visibility of a playlist the user owns. */
export const changePlaylistDetails = (playlistId: string, details: Partial<NewPlaylist>) =>
	spotifyRequest(`/playlists/${playlistId}`, { method: 'PUT', body: details });

/** Appends up to 100 tracks or episodes to a playlist the user owns or collaborates on. */
export const addPlaylistItems = (playlistId: string, uris: string[]) =>
	spotifyRequest<{ snapshot_id: string }>(`/playlists/${playlistId}/items`, {
		method: 'POST',
		body: { uris }
	});

/** Removes every occurrence of up to 100 tracks or episodes from a playlist. */
export const removePlaylistItems = (playlistId: string, uris: string[]) =>
	spotifyRequest<{ snapshot_id: string }>(`/playlists/${playlistId}/items`, {
		method: 'DELETE',
		body: { items: uris.map((uri) => ({ uri })) }
	});

export const getTrack = (trackId: string) => spotifyRequest<SpotifyTrack>(`/tracks/${trackId}`);

export const getArtist = (artistId: string) =>
	spotifyRequest<SpotifyArtistDetails>(`/artists/${artistId}`);

export const getDevices = async () =>
	(await spotifyRequest<{ devices?: SpotifyDevice[] }>('/me/player/devices')).devices ?? [];

export const transferPlayback = (deviceId: string, play = false) =>
	spotifyRequest('/me/player', { method: 'PUT', body: { device_ids: [deviceId], play } });

export interface PlaybackRequest {
	uris?: string[];
	context_uri?: string;
	position_ms?: number;
}

export const startPlayback = (deviceId: string, body: PlaybackRequest) =>
	spotifyRequest('/me/player/play', { method: 'PUT', query: { device_id: deviceId }, body });

export const setShuffle = (deviceId: string, state: boolean) =>
	spotifyRequest('/me/player/shuffle', { method: 'PUT', query: { state, device_id: deviceId } });

export const setRepeat = (deviceId: string, state: 'off' | 'track' | 'context') =>
	spotifyRequest('/me/player/repeat', { method: 'PUT', query: { state, device_id: deviceId } });

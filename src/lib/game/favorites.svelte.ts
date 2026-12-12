/**
 * "yeardrop Favoriten": one playlist in the signed-in user's Spotify that collects the songs
 * saved during games. It is created on the first save and found again by its ID or its name.
 */
import { SvelteSet } from 'svelte/reactivity';
import {
	addPlaylistItems,
	changePlaylistDetails,
	createPlaylist,
	getMe,
	getMyPlaylists,
	getPlaylistItems,
	removePlaylistItems,
	SpotifyApiError
} from '$lib/spotify/api';
import { session } from '$lib/spotify/auth.svelte';

export const FAVORITES_NAME = 'yeardrop Favoriten';
/** Names the playlist had before; one created under them is found and used as it is. */
const FORMER_NAMES = ['Songs Timeline Favoriten'];
const FAVORITES_DESCRIPTION = 'Songs, die beim Spielen mit yeardrop gespeichert wurden.';
const FAVORITES_SCOPES = ['playlist-modify-private', 'playlist-modify-public'];
const STORAGE_PREFIX = 'songs-timeline.favorites.';

/** The session may not change playlists. Only a new sign-in with the added scopes helps. */
export class MissingScopeError extends Error {
	constructor() {
		super('Die App darf keine Playlists in deinem Spotify bearbeiten.');
		this.name = 'MissingScopeError';
	}
}

const isScopeError = (error: unknown) =>
	error instanceof SpotifyApiError && error.status === 403 && /scope/i.test(error.message);

class Favorites {
	status = $state<'idle' | 'loading' | 'ready' | 'error'>('idle');
	/** `null` until the playlist exists. */
	playlistId = $state<string | null>(null);
	/** The playlist's name in Spotify; an older one keeps its former name. */
	name = $state(FAVORITES_NAME);
	#scopeRejected = $state(false);
	#uris = new SvelteSet<string>();
	#pending = new Set<string>();
	#userId?: string;
	#loading: Promise<void> | null = null;
	#creating: Promise<string> | null = null;

	/** Whether this session may create the playlist and change its songs. */
	get canEdit() {
		return !this.#scopeRejected && session.hasScopes(FAVORITES_SCOPES);
	}

	get url() {
		return this.playlistId ? `https://open.spotify.com/playlist/${this.playlistId}` : undefined;
	}

	has(uri: string) {
		return this.#uris.has(uri);
	}

	/** Finds the playlist and its songs, once per page load. Never creates anything. */
	load(): Promise<void> {
		this.#loading ??= this.#load().catch((error) => {
			this.#loading = null;
			this.status = 'error';
			throw error;
		});
		return this.#loading;
	}

	async #load() {
		this.status = 'loading';
		const me = await getMe();
		this.#userId = me.id;
		const storedId = localStorage.getItem(STORAGE_PREFIX + me.id);
		// Only playlists the user still follows are listed, so one deleted in Spotify is not reused.
		const own = (await getMyPlaylists()).filter((playlist) => playlist.owner?.id === me.id);
		const playlist =
			own.find((candidate) => candidate.id === storedId) ??
			own.find((candidate) => candidate.name === FAVORITES_NAME) ??
			own.find((candidate) => FORMER_NAMES.includes(candidate.name));

		if (playlist) {
			this.name = playlist.name;
			const items = await getPlaylistItems(playlist.id);
			this.#uris.clear();
			for (const entry of items) {
				const uri = (entry.item ?? entry.track)?.uri;
				if (uri) {
					this.#uris.add(uri);
				}
			}
			this.#remember(playlist.id);
		}
		this.status = 'ready';
	}

	/** Saves the song, or removes it when it is already saved. The UI updates before Spotify answers. */
	async toggle(uri: string) {
		if (!this.canEdit) {
			throw new MissingScopeError();
		}
		await this.load();
		// A second tap while Spotify is still busy with the first one would undo it halfway.
		if (this.#pending.has(uri)) {
			return;
		}

		const save = !this.#uris.has(uri);
		this.#pending.add(uri);
		this.#set(uri, save);
		try {
			if (save) {
				await addPlaylistItems(await this.#ensurePlaylist(), [uri]);
			} else if (this.playlistId) {
				await removePlaylistItems(this.playlistId, [uri]);
			}
		} catch (error) {
			this.#set(uri, !save);
			if (isScopeError(error)) {
				this.#scopeRejected = true;
				throw new MissingScopeError();
			}
			throw error;
		} finally {
			this.#pending.delete(uri);
		}
	}

	#set(uri: string, saved: boolean) {
		if (saved) {
			this.#uris.add(uri);
		} else {
			this.#uris.delete(uri);
		}
	}

	/** Creates the playlist on the first save. Saves that race each other share one playlist. */
	#ensurePlaylist(): Promise<string> {
		if (this.playlistId) {
			return Promise.resolve(this.playlistId);
		}
		this.#creating ??= createPlaylist({
			name: FAVORITES_NAME,
			description: FAVORITES_DESCRIPTION,
			public: false
		})
			.then(async (playlist) => {
				// Spotify sometimes ignores `public: false` when creating a playlist; ask once more.
				await changePlaylistDetails(playlist.id, { public: false }).catch((error) =>
					console.warn('Could not keep the favourites off the profile:', error)
				);
				this.#remember(playlist.id);
				return playlist.id;
			})
			.finally(() => {
				this.#creating = null;
			});
		return this.#creating;
	}

	#remember(playlistId: string) {
		this.playlistId = playlistId;
		if (this.#userId) {
			localStorage.setItem(STORAGE_PREFIX + this.#userId, playlistId);
		}
	}
}

export const favorites = new Favorites();

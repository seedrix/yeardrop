export interface SpotifyImage {
	url: string;
	width?: number | null;
	height?: number | null;
}

export interface SpotifyArtist {
	id: string;
	name: string;
}

/** The full artist object from `/artists/{id}`; followers and popularity were removed in 2026. */
export interface SpotifyArtistDetails extends SpotifyArtist {
	genres?: string[];
	images?: SpotifyImage[];
}

export interface SpotifyAlbum {
	id: string;
	name: string;
	release_date?: string;
	images?: SpotifyImage[];
}

export interface SpotifyTrack {
	id: string;
	uri: string;
	name: string;
	type?: 'track' | 'episode' | string;
	is_local?: boolean;
	artists: SpotifyArtist[];
	album?: SpotifyAlbum;
	duration_ms?: number;
	explicit?: boolean;
	external_urls?: { spotify?: string };
}

export interface SpotifyPlaylist {
	id: string;
	name: string;
	description?: string | null;
	owner?: { id?: string; display_name?: string };
	images?: SpotifyImage[] | null;
	/** Present since the February 2026 API changes, and only for playlists the user owns or collaborates on. */
	items?: { total: number };
	/** Deprecated name of `items`, still sent by some responses. */
	tracks?: { total: number };
}

export interface SpotifyPlaylistItem {
	item?: SpotifyTrack | null;
	/** Deprecated name of `item`. */
	track?: SpotifyTrack | null;
	is_local?: boolean;
}

export interface SpotifyPage<T> {
	items: (T | null)[];
	total: number;
	limit: number;
	offset: number;
	next: string | null;
}

export interface SpotifyDevice {
	id: string;
	name: string;
	is_active: boolean;
	type: string;
}

export interface SpotifyUser {
	id: string;
	display_name?: string | null;
	images?: SpotifyImage[];
}

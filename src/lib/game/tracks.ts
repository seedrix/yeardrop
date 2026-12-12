import type { SpotifyPlaylist, SpotifyPlaylistItem, SpotifyTrack } from '$lib/spotify/types';
import type { SongRelease } from './musicbrainz';
import { yearReplacements } from './replacements';

export interface PlaylistSummary {
	id: string;
	name: string;
	owner?: string;
	imageUrl?: string;
	total: number;
}

export interface GameTrack {
	/** Which player plays it. YouTube tracks start with the video ID only, see `pending`. */
	source: 'spotify' | 'youtube';
	/** Spotify track ID or YouTube video ID. */
	id: string;
	uri: string;
	title: string;
	artists: string;
	artistIds: string[];
	year: string;
	/** Full release date as Spotify reports it: `YYYY`, `YYYY-MM` or `YYYY-MM-DD`. */
	releaseDate?: string;
	album?: string;
	durationMs?: number;
	imageUrl?: string;
	/** The song on Spotify or YouTube Music. */
	url: string;
	/** A YouTube track whose title and artist are still being looked up. */
	pending?: boolean;
	/** The earliest release MusicBrainz knows, looked up while the song plays (`song-details`). */
	originalRelease?: SongRelease;
}

/**
 * The MusicBrainz release when it is older than the year on the card: Spotify often dates a song by
 * its remaster or compilation. A later one means MusicBrainz lacks the original, so it is ignored.
 */
export const earlierRelease = (track: GameTrack) => {
	const release = track.originalRelease;
	return track.source === 'spotify' && release && track.year && release.year < track.year
		? release
		: undefined;
};

/** Accepts a playlist URL, a URI, an ID with query params, or a bare ID and returns the bare ID. */
export const extractPlaylistId = (input: string) => {
	const trimmed = input.trim();
	const match = trimmed.match(/playlist[/:]([a-zA-Z0-9]+)/);
	if (match?.[1]) {
		return match[1];
	}
	return trimmed.split('?')[0].trim();
};

/** Extracts the track ID from a QR code payload (an open.spotify.com URL or a track URI). */
export const parseTrackCode = (payload: string) => {
	const trimmed = payload.trim();
	const uri = trimmed.match(/^spotify:track:([a-zA-Z0-9]+)$/);
	if (uri) {
		return { id: uri[1], kind: 'music' as const };
	}
	try {
		const url = new URL(trimmed);
		const match = url.pathname.match(/track\/([a-zA-Z0-9]+)/);
		if (!match) {
			return undefined;
		}
		const type = url.searchParams.get('type') ?? '';
		return {
			id: match[1],
			kind: type.startsWith('movie') ? ('movie' as const) : ('music' as const)
		};
	} catch {
		return undefined;
	}
};

/** Strips featuring credits, remaster notes and version suffixes from a track title. */
export const cleanTrackTitle = (title: string) =>
	title
		.replace(/\s*[([](feat\.|with|featuring|ft\.).*?[)\]]/gi, '')
		.replace(
			/\s-\s(.*Remaster|Single|Radio|Album|Stereo|Mono|Live|Instrumental|Original|.*Version|.*Mix|.*Edit|.*Remix).*/gi,
			''
		)
		.trim();

export const artistsToString = (artists: { name: string }[] | undefined) =>
	(artists ?? []).map((artist) => artist.name).join(', ');

const normalize = (text: string) => text.toLowerCase().replace(/\s+/g, '');

/** The manual year from `yearReplacements` for a (cleaned) song title, if there is one. */
export const manualYear = (title: string) => {
	const wanted = normalize(title);
	return Object.entries(yearReplacements).find(([key]) => normalize(key) === wanted)?.[1];
};

/** Release year of the track, unless the title has a manual override in `yearReplacements`. */
export const displayYear = (track: Pick<SpotifyTrack, 'name' | 'album'>) =>
	manualYear(cleanTrackTitle(track.name)) ?? track.album?.release_date?.slice(0, 4) ?? '';

export const toPlaylistSummary = (playlist: SpotifyPlaylist): PlaylistSummary => ({
	id: playlist.id,
	name: playlist.name,
	owner: playlist.owner?.display_name ?? undefined,
	imageUrl: playlist.images?.[0]?.url,
	total: playlist.items?.total ?? playlist.tracks?.total ?? 0
});

/** The playable track of a playlist item, or undefined for local files, episodes and removed tracks. */
export const toGameTrack = (item: SpotifyPlaylistItem): GameTrack | undefined => {
	const track = item?.item ?? item?.track;
	if (!track?.id || track.is_local || (track.type && track.type !== 'track')) {
		return undefined;
	}
	return fromSpotifyTrack(track);
};

export const fromSpotifyTrack = (track: SpotifyTrack): GameTrack => ({
	source: 'spotify',
	id: track.id,
	uri: track.uri ?? `spotify:track:${track.id}`,
	title: cleanTrackTitle(track.name ?? ''),
	artists: artistsToString(track.artists),
	artistIds: (track.artists ?? []).map((artist) => artist.id).filter(Boolean),
	year: displayYear(track),
	releaseDate: track.album?.release_date,
	album: track.album?.name,
	durationMs: track.duration_ms,
	imageUrl: track.album?.images?.[0]?.url,
	url: track.external_urls?.spotify ?? `https://open.spotify.com/track/${track.id}`
});

/** `2004-11-30` becomes `30. November 2004`; Spotify sometimes only knows the month or year. */
export const formatReleaseDate = (date: string | undefined) => {
	if (!date) {
		return '';
	}
	const [year, month, day] = date.split('-').map(Number);
	if (!year) {
		return date;
	}
	if (!month) {
		return String(year);
	}
	const value = new Date(Date.UTC(year, month - 1, day || 1));
	return new Intl.DateTimeFormat('de-DE', {
		timeZone: 'UTC',
		year: 'numeric',
		month: 'long',
		...(day ? { day: 'numeric' } : {})
	}).format(value);
};

/**
 * Spotify-generated playlists (Daily Mix, Discover Weekly, editorial lists) share this prefix.
 * The API never returns their contents, so they can only be played as a context.
 */
export const isSpotifyOwnedPlaylist = (playlistId: string) => playlistId.startsWith('37i9dQZF1');

export const shuffle = <T>(input: T[]): T[] => {
	const result = [...input];
	for (let i = result.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[result[i], result[j]] = [result[j], result[i]];
	}
	return result;
};

export const formatTime = (ms: number) => {
	const totalSeconds = Math.max(0, Math.floor(ms / 1000));
	const minutes = Math.floor(totalSeconds / 60);
	const seconds = totalSeconds % 60;
	return `${minutes}:${String(seconds).padStart(2, '0')}`;
};

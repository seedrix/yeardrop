/**
 * YouTube and YouTube Music playlists as game tracks. YouTube's oEmbed endpoint knows a video's
 * title, channel and picture without an API key and answers browsers directly (CORS); the year
 * comes from MusicBrainz (`$lib/game/musicbrainz`), filled in by `$lib/game/song-details`.
 */
import { cleanTrackTitle, type GameTrack, type PlaylistSummary } from '$lib/game/tracks';
import { youtube } from './player.svelte';

/** The playlist ID from a youtube.com or music.youtube.com link, or undefined for anything else. */
export const parseYouTubePlaylistLink = (input: string) => {
	try {
		const url = new URL(input.trim());
		if (!/(^|\.)(youtube\.com|youtu\.be)$/.test(url.hostname)) {
			return undefined;
		}
		const list = url.searchParams.get('list') ?? url.pathname.match(/\/browse\/VL([\w-]+)/)?.[1];
		return list && /^[\w-]{10,}$/.test(list) ? list : undefined;
	} catch {
		return undefined;
	}
};

export const youTubePlaylistUrl = (listId: string) =>
	`https://music.youtube.com/playlist?list=${listId}`;

/** A public playlist that works, prefilled until someone has played their own. */
export const EXAMPLE_YOUTUBE_PLAYLIST = youTubePlaylistUrl('PLPhVoQzmOBxMm4SiW97U89C6Dsz1VRQim');

export const youTubeVideoUrl = (videoId: string) => `https://music.youtube.com/watch?v=${videoId}`;

/** The video is gone, private or must not be shown outside YouTube. */
export class VideoUnavailableError extends Error {
	constructor(videoId: string) {
		super(`YouTube video ${videoId} is not available for embedding.`);
		this.name = 'VideoUnavailableError';
	}
}

interface OEmbed {
	title?: string;
	author_name?: string;
	thumbnail_url?: string;
}

const oEmbed = async (url: string) => {
	const response = await fetch(
		`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`
	);
	return { status: response.status, data: response.ok ? ((await response.json()) as OEmbed) : {} };
};

/** Bracketed extras on video titles: „(Official Video)“, „[4K]“, „(Lyrics)“ … */
const TITLE_NOISE =
	/\s*[([][^)\]]*\b(official|video|audio|lyrics?|visuali[sz]er|hd|hq|4k|remaster(ed)?|clip|mv)\b[^)\]]*[)\]]/gi;

const unquote = (text: string) => text.replace(/^["“„'‘]+|["”“'’]+$/g, '').trim();

/**
 * Splits a video title into song and artist. YouTube Music songs come from „Artist - Topic“
 * channels with the plain song title; music videos usually say „Artist - Title (Official Video)“.
 */
export const splitVideoTitle = (rawTitle: string, channel: string) => {
	const title = rawTitle
		.replace(TITLE_NOISE, '')
		.replace(/\s+\|.*$/, '')
		// „Uptown Funk ft. Bruno Mars“: credits without brackets
		.replace(/\s+(ft\.?|feat\.?|featuring)\s.*$/i, '')
		.trim();
	const topic = channel.match(/^(.+) - Topic$/);
	if (topic) {
		return { title: cleanTrackTitle(unquote(title)), artists: topic[1].trim() };
	}
	const parts = title.match(/^(.+?)\s+[-–—]\s+(.+)$/);
	if (parts) {
		return { title: cleanTrackTitle(unquote(parts[2])), artists: parts[1].trim() };
	}
	return {
		title: cleanTrackTitle(unquote(title)),
		artists: channel.replace(/\s*(VEVO|Official)$/i, '').trim()
	};
};

export interface VideoSong {
	title: string;
	artists: string;
}

/** Title and artist of a video. Throws `VideoUnavailableError` when it cannot be embedded. */
export const fetchVideoSong = async (videoId: string): Promise<VideoSong> => {
	const { status, data } = await oEmbed(`https://www.youtube.com/watch?v=${videoId}`);
	if (status === 401 || status === 403 || status === 404) {
		throw new VideoUnavailableError(videoId);
	}
	if (!data.title) {
		throw new Error(`YouTube oEmbed answered ${status} for ${videoId}`);
	}
	return splitVideoTitle(data.title, data.author_name ?? '');
};

/** Name and picture of a playlist, for the loading screen. Undefined when YouTube says nothing. */
export const fetchPlaylistInfo = async (listId: string) => {
	try {
		const { data } = await oEmbed(`https://www.youtube.com/playlist?list=${listId}`);
		return data.title ? { name: data.title, imageUrl: data.thumbnail_url } : undefined;
	} catch {
		return undefined;
	}
};

/** YouTube serves a 120 px wide placeholder for thumbnail sizes a video does not have. */
const PLACEHOLDER_WIDTH = 120;
const IMAGE_TIMEOUT = 5000;

const loads = (url: string) =>
	new Promise<boolean>((resolve) => {
		const image = new Image();
		const timeout = setTimeout(() => resolve(false), IMAGE_TIMEOUT);
		image.onload = () => {
			clearTimeout(timeout);
			resolve(image.naturalWidth > PLACEHOLDER_WIDTH);
		};
		image.onerror = () => {
			clearTimeout(timeout);
			resolve(false);
		};
		image.src = url;
	});

/** The best picture for the revealed card: the release cover, else the largest video still. */
export const pickSongImage = async (videoId: string, coverUrl?: string) => {
	const candidates = [
		coverUrl,
		`https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`,
		`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
	].filter((url) => url !== undefined);
	for (const url of candidates) {
		if (await loads(url)) {
			return url;
		}
	}
	return undefined;
};

/** A track of a YouTube playlist before its details are known. */
const youTubeTrack = (videoId: string): GameTrack => ({
	source: 'youtube',
	id: videoId,
	uri: videoId,
	title: '',
	artists: '',
	artistIds: [],
	year: '',
	url: youTubeVideoUrl(videoId),
	pending: true
});

/** Loads a YouTube playlist: its name for the screen and its videos as tracks still to complete. */
export const loadYouTubePlaylist = async (
	listId: string
): Promise<{ summary: PlaylistSummary; tracks: GameTrack[] }> => {
	const [info, videoIds] = await Promise.all([
		fetchPlaylistInfo(listId),
		youtube.loadPlaylist(listId)
	]);
	return {
		summary: {
			id: listId,
			name: info?.name ?? 'YouTube-Playlist',
			imageUrl: info?.imageUrl,
			total: videoIds.length
		},
		tracks: videoIds.map(youTubeTrack)
	};
};

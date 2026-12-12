/**
 * Fills in what a track still lacks, in the background while the game plays:
 * - YouTube: title and artist (oEmbed), the year from MusicBrainz, the picture.
 * - Spotify: the earliest release MusicBrainz knows, shown as a hint when it is older than
 *   Spotify's year (see `earlierRelease`).
 */
import { findOriginalRelease } from './musicbrainz';
import { manualYear, type GameTrack } from './tracks';
import { fetchVideoSong, pickSongImage } from '$lib/youtube/songs';

type Changes = Partial<GameTrack>;

const LOOKUP_ATTEMPTS = 3;
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * MusicBrainz sometimes refuses for a moment (too many requests, network). Ask again a few times
 * before giving up, so a hiccup does not end as „?“ on the card.
 */
const findWithRetries = async (title: string, artists: string) => {
	for (let attempt = 1; ; attempt++) {
		try {
			return await findOriginalRelease(title, artists);
		} catch (error) {
			console.warn(`MusicBrainz lookup failed (attempt ${attempt}):`, error);
			if (attempt >= LOOKUP_ATTEMPTS) {
				return undefined;
			}
			await delay(3000 * attempt);
		}
	}
};

/** Finished lookups, so a song that comes up again (next round, going back) is not asked twice. */
const done = new Map<string, Promise<Changes>>();

const lookUp = async (track: GameTrack, update: (changes: Changes) => void): Promise<Changes> => {
	let changes: Changes = {};
	const apply = (more: Changes) => {
		changes = { ...changes, ...more };
		update(more);
	};

	let { title, artists } = track;
	const youTube = track.source === 'youtube';
	if (youTube && track.pending) {
		({ title, artists } = await fetchVideoSong(track.id));
		apply({
			title,
			artists,
			pending: false,
			imageUrl: `https://i.ytimg.com/vi/${track.id}/hqdefault.jpg`
		});
	}

	const release = await findWithRetries(title, artists);
	if (youTube) {
		apply({
			// '?' tells the card there is no year to wait for; the song info has the Google check.
			year: manualYear(title) ?? release?.year ?? '?',
			releaseDate: release?.releaseDate,
			album: release?.album,
			originalRelease: release
		});
		const imageUrl = await pickSongImage(track.id, release?.coverUrl);
		if (imageUrl) {
			apply({ imageUrl });
		}
	} else if (release) {
		apply({ originalRelease: release });
	}
	return changes;
};

/**
 * Looks up the track's missing details and reports them through `update`, possibly in several
 * steps. Rejects with `VideoUnavailableError` for a YouTube video that cannot be played here.
 */
export const completeTrack = (track: GameTrack, update: (changes: Changes) => void) => {
	const key = `${track.source}:${track.id}`;
	const known = done.get(key);
	if (known) {
		return known.then(update);
	}
	const lookup = lookUp(track, update);
	done.set(key, lookup);
	lookup.catch(() => done.delete(key));
	return lookup.then(() => undefined);
};

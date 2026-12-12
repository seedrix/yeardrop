/**
 * MusicBrainz, a free music database: the earliest official release of a song, which is usually
 * the original year rather than a remaster or compilation. It needs no key and answers browsers
 * directly (CORS), but allows only about one request per second.
 *
 * https://musicbrainz.org/doc/MusicBrainz_API
 */

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * MusicBrainz allows about one request per second and answers 503 when asked more often; at 1.1 s
 * it still refused often, so stay well below.
 */
const MUSICBRAINZ_GAP = 1500;
const MUSICBRAINZ_ATTEMPTS = 4;
/** Search hits below this score are usually other songs. */
const MIN_SCORE = 90;

let musicBrainzQueue: Promise<unknown> = Promise.resolve();
let lastMusicBrainzRequest = 0;

/** One MusicBrainz search at a time, spaced out and retried when it says „too many“. */
const search = <T>(entity: 'recording' | 'release-group', query: string) => {
	const run = musicBrainzQueue.then(async () => {
		for (let attempt = 1; ; attempt++) {
			const wait = lastMusicBrainzRequest + MUSICBRAINZ_GAP - Date.now();
			if (wait > 0) {
				await delay(wait);
			}
			lastMusicBrainzRequest = Date.now();
			const response = await fetch(
				`https://musicbrainz.org/ws/2/${entity}?fmt=json&limit=100&query=${encodeURIComponent(query)}`
			);
			if (response.status === 503 && attempt < MUSICBRAINZ_ATTEMPTS) {
				await delay(1500 * attempt);
				continue;
			}
			if (!response.ok) {
				throw new Error(`MusicBrainz answered ${response.status}`);
			}
			return (await response.json()) as T;
		}
	});
	musicBrainzQueue = run.catch(() => undefined);
	return run;
};

interface Recording {
	score?: number;
	title?: string;
	/** Says „live, 1991-11-25: Paradiso …“ for concert recordings. */
	disambiguation?: string;
	/** The earliest release of this recording, computed by MusicBrainz over all its releases. */
	'first-release-date'?: string;
	releases?: { id: string; title?: string; status?: string; date?: string }[];
}

interface ReleaseGroup {
	id: string;
	score?: number;
	title?: string;
	'first-release-date'?: string;
	'secondary-types'?: string[];
}

export interface SongRelease {
	year: string;
	releaseDate: string;
	/** The single or album it first came out on. */
	album?: string;
	/** Front cover from the Cover Art Archive; the archive may not have it. */
	coverUrl?: string;
}

/** Lucene phrase values must not contain quotes or backslashes. */
const phrase = (text: string) => text.replace(/[\\"]/g, ' ').trim();

/** Lowercase letters and digits only: „Livin’ on a Prayer“ and „Livin' On A Prayer“ match. */
const squash = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

const sameTitle = (a: string | undefined, b: string) => squash(a ?? '') === squash(b);

type Dated = { 'first-release-date'?: string };

/** The recording's earliest official release, or undefined when it only came out unofficially. */
const firstOfficialRelease = (recording: Recording) =>
	(recording.releases ?? [])
		.filter((release) => release.date && (release.status ?? 'Official') === 'Official')
		.sort((a, b) => a.date!.localeCompare(b.date!))[0];

const byDate = (a: Dated, b: Dated) =>
	a['first-release-date']!.localeCompare(b['first-release-date']!);

/**
 * The earliest release of a song, which is usually the original year. Big hits have hundreds of
 * live and compilation recordings, so two searches: the studio recordings with this exact title,
 * and the singles of that name. Undefined when MusicBrainz does not know the song.
 */
export const findOriginalRelease = async (
	title: string,
	artists: string
): Promise<SongRelease | undefined> => {
	const artist = artists.split(/,|&| feat\.? | x /i)[0].trim();
	if (!title || !artist) {
		return undefined;
	}
	const key = `${CACHE_VERSION}|${squash(artist)}|${squash(title)}`;
	const cached = readCache()[key];
	if (cached !== undefined) {
		return cached ?? undefined;
	}
	const release = await searchOriginalRelease(title, artist);
	remember(key, release ?? null);
	return release;
};

/** Answers from earlier games on this device, so a song is looked up only once. */
const CACHE_KEY = 'songs-timeline.musicbrainz';
/** Bump when the search changes, so old answers are asked again. */
const CACHE_VERSION = 2;
const CACHE_LIMIT = 3000;
let cache: Record<string, SongRelease | null> | undefined;

const readCache = () => {
	if (!cache) {
		try {
			cache = JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}') as Record<
				string,
				SongRelease | null
			>;
		} catch {
			cache = {};
		}
	}
	return cache;
};

const remember = (key: string, release: SongRelease | null) => {
	const entries = readCache();
	entries[key] = release;
	const keys = Object.keys(entries);
	for (const old of keys.slice(0, Math.max(0, keys.length - CACHE_LIMIT))) {
		delete entries[old];
	}
	try {
		localStorage.setItem(CACHE_KEY, JSON.stringify(entries));
	} catch {
		// Storage full or blocked: the answer still counts for this session.
	}
};

const searchOriginalRelease = async (
	title: string,
	artist: string
): Promise<SongRelease | undefined> => {
	const song = `"${phrase(title)}" AND artist:"${phrase(artist)}"`;
	const [recordingSearch, singleSearch] = await Promise.all([
		search<{ recordings?: Recording[] }>('recording', `recording:${song}`),
		search<{ 'release-groups'?: ReleaseGroup[] }>(
			'release-group',
			`releasegroup:${song} AND primarytype:single`
		).catch(() => ({ 'release-groups': [] }))
	]);

	// A recording counts from its first official release; bootlegs and promos often carry early
	// dates (a 1986 „November Rain“), and some recordings are bootleg-only.
	const earliest = (recordingSearch.recordings ?? [])
		.filter(
			(candidate) =>
				(candidate.score ?? 0) >= MIN_SCORE &&
				sameTitle(candidate.title, title) &&
				!/\blive\b/i.test(candidate.disambiguation ?? '')
		)
		.map((candidate) => firstOfficialRelease(candidate))
		.filter((release) => release !== undefined)
		.sort((a, b) => a.date!.localeCompare(b.date!))[0];
	const single = (singleSearch['release-groups'] ?? [])
		.filter(
			(candidate) =>
				(candidate.score ?? 0) >= MIN_SCORE &&
				candidate['first-release-date'] &&
				sameTitle(candidate.title, title) &&
				!candidate['secondary-types']?.length
		)
		.sort(byDate)[0];

	const singleDate = single?.['first-release-date'];
	if (single && singleDate && (!earliest || singleDate.localeCompare(earliest.date!) <= 0)) {
		return {
			year: singleDate.slice(0, 4),
			releaseDate: singleDate,
			album: `${single.title} (Single)`,
			coverUrl: `https://coverartarchive.org/release-group/${single.id}/front-500`
		};
	}
	if (!earliest?.date) {
		return undefined;
	}
	return {
		year: earliest.date.slice(0, 4),
		releaseDate: earliest.date,
		album: earliest.title,
		coverUrl: `https://coverartarchive.org/release/${earliest.id}/front-500`
	};
};

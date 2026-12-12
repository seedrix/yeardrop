/**
 * Plays YouTube and YouTube Music videos through YouTube's embedded player (IFrame Player API).
 *
 * The player sits invisible behind the game, so the video never gives a song away. YouTube's API
 * rules do not allow hiding the player: fine for a private game, not for anything published.
 *
 * Some browsers (Safari on the iPhone) only play sound after a tap inside the player itself. When
 * a song does not start, `needsTap` asks for that one tap; `YouTubeHost.svelte`, which holds the
 * player in the app shell, then shows it with everything but its play button covered. After that,
 * songs start on their own.
 *
 * https://developers.google.com/youtube/iframe_api_reference
 */
import type { GameTrack } from '$lib/game/tracks';
import type { MusicPlayer } from '$lib/player/music-player';

const API_SRC = 'https://www.youtube.com/iframe_api';
/** The player must be at least 200 × 200 px, or YouTube refuses to play. */
const PLAYER_SIZE = 240;
const PLAYLIST_TIMEOUT = 15_000;
const AUTOPLAY_TIMEOUT = 3_000;

const State = { unstarted: -1, ended: 0, playing: 1, paused: 2, buffering: 3, cued: 5 } as const;

/** Removed or private (100), or the owner does not allow playing it outside YouTube (101, 150). */
const UNPLAYABLE_ERRORS = new Set([100, 101, 150]);

export class YouTubeError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'YouTubeError';
	}
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

let apiLoading: Promise<void> | undefined;

/** Loads the IFrame API script once and resolves when `window.YT.Player` exists. */
const loadApi = () => {
	if (window.YT?.Player) {
		return Promise.resolve();
	}
	apiLoading ??= new Promise<void>((resolve, reject) => {
		window.onYouTubeIframeAPIReady = () => resolve();
		const script = document.createElement('script');
		script.src = API_SRC;
		script.async = true;
		script.onerror = () => {
			apiLoading = undefined;
			script.remove();
			reject(new YouTubeError('YouTube lässt sich gerade nicht laden. Bist du online?'));
		};
		document.head.appendChild(script);
	});
	return apiLoading;
};

export class YouTubePlayer implements MusicPlayer {
	readonly source = 'youtube';
	paused = $state(true);
	position = $state(0);
	duration = $state(0);
	/** The browser refused to start the song; it wants one tap on the YouTube player. */
	needsTap = $state(false);
	/** Called with a video that cannot be played here, so the game can move past it. */
	onunplayable: ((videoId: string) => void) | undefined;

	#host: HTMLElement | undefined;
	#player: YouTubeIframePlayer | undefined;
	#creating: Promise<YouTubeIframePlayer> | undefined;
	#videoId: string | undefined;
	#ticker: ReturnType<typeof setInterval> | undefined;
	#autoplayCheck: ReturnType<typeof setTimeout> | undefined;

	get playing() {
		return !this.paused;
	}

	/** Gives the player its place: an empty element in the app shell (`YouTubeHost.svelte`). */
	attach = (host: HTMLElement) => {
		this.#host = host;
	};

	detach = () => {
		this.destroy();
		this.#host = undefined;
	};

	#ensure(): Promise<YouTubeIframePlayer> {
		if (this.#player) {
			return Promise.resolve(this.#player);
		}
		const host = this.#host;
		if (!host) {
			return Promise.reject(new YouTubeError('Der YouTube-Player ist nicht bereit.'));
		}
		this.#creating ??= loadApi()
			.then(
				() =>
					new Promise<YouTubeIframePlayer>((resolve) => {
						// YouTube replaces the element it gets with its iframe, so hand it a fresh one.
						const target = document.createElement('div');
						host.replaceChildren(target);
						const player = new window.YT!.Player(target, {
							width: PLAYER_SIZE,
							height: PLAYER_SIZE,
							playerVars: { playsinline: 1, rel: 0, disablekb: 1, fs: 0 },
							events: {
								onReady: () => {
									this.#player = player;
									resolve(player);
								},
								onStateChange: ({ data }) => this.#applyState(data),
								onError: ({ data }) => this.#handleError(data)
							}
						});
					})
			)
			.finally(() => {
				this.#creating = undefined;
			});
		return this.#creating;
	}

	/**
	 * Loads a playlist and resolves with its video IDs in playlist order. YouTube hands them out once
	 * the playlist is cued; private playlists never arrive.
	 */
	loadPlaylist = async (listId: string): Promise<string[]> => {
		const player = await this.#ensure();
		player.cuePlaylist({ list: listId, listType: 'playlist' });
		for (let waited = 0; waited < PLAYLIST_TIMEOUT; waited += 250) {
			await delay(250);
			const ids = player.getPlaylist();
			if (ids?.length) {
				return [...ids];
			}
		}
		// YouTube refuses to embed on pages opened by IP address (like the 127.0.0.1 dev server).
		throw new YouTubeError(
			/^[\d.]+$|^\[/.test(location.hostname)
				? `YouTube spielt nicht auf ${location.hostname}. Öffne die App über localhost oder die Live-Seite.`
				: 'Die YouTube-Playlist ließ sich nicht laden. Ist sie öffentlich oder nicht gelistet?'
		);
	};

	/** Plays one video; the playlist order is the game's business. */
	playTrack = async ({ id: videoId }: GameTrack) => {
		const player = await this.#ensure();
		this.#videoId = videoId;
		this.needsTap = false;
		this.position = 0;
		this.duration = 0;
		player.loadVideoById(videoId);
		clearTimeout(this.#autoplayCheck);
		this.#autoplayCheck = setTimeout(() => {
			const state = player.getPlayerState();
			if (this.#videoId === videoId && (state === State.unstarted || state === State.cued)) {
				this.needsTap = true;
			}
		}, AUTOPLAY_TIMEOUT);
	};

	/** Nothing to unlock from outside the iframe; see `needsTap`. */
	activate = () => {};

	togglePlay = () => {
		if (this.playing) {
			this.#player?.pauseVideo();
		} else {
			this.#player?.playVideo();
		}
	};

	pause = () => {
		this.dismissTap();
		this.#player?.pauseVideo();
	};

	/** Closes the tap request without playing, so the game stays usable. */
	dismissTap = () => {
		clearTimeout(this.#autoplayCheck);
		this.needsTap = false;
	};

	seek = (positionMs: number) => {
		this.position = positionMs;
		this.#player?.seekTo(positionMs / 1000, true);
	};

	destroy = () => {
		clearTimeout(this.#autoplayCheck);
		this.#stopTicker();
		this.#player?.destroy();
		this.#player = undefined;
		this.#host?.replaceChildren();
		this.#videoId = undefined;
		this.paused = true;
		this.needsTap = false;
		this.position = 0;
		this.duration = 0;
	};

	#applyState(state: number) {
		const player = this.#player;
		this.#stopTicker();
		this.paused = state !== State.playing && state !== State.buffering;
		if (!player) {
			return;
		}
		if (state === State.playing) {
			this.needsTap = false;
			clearTimeout(this.#autoplayCheck);
		}
		this.duration = Math.round(player.getDuration() * 1000);
		this.position = Math.round(player.getCurrentTime() * 1000);
		if (state === State.playing) {
			this.#ticker = setInterval(() => {
				this.position = Math.round(player.getCurrentTime() * 1000);
			}, 250);
		}
	}

	#handleError(code: number) {
		console.warn(`YouTube player error ${code} for video ${this.#videoId}`);
		if (UNPLAYABLE_ERRORS.has(code) && this.#videoId) {
			clearTimeout(this.#autoplayCheck);
			this.needsTap = false;
			this.onunplayable?.(this.#videoId);
		}
	}

	#stopTicker() {
		if (this.#ticker) {
			clearInterval(this.#ticker);
			this.#ticker = undefined;
		}
	}
}

export const youtube = new YouTubePlayer();

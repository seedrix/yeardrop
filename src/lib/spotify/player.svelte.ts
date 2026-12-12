/**
 * One Spotify Web Playback SDK player for the whole app.
 *
 * The SDK asks for a token through `getOAuthToken` on connect and again whenever its token
 * expires; we always answer with a fresh one from the session. Playback is started through the
 * Web API against this player's device ID, retrying while Spotify Connect is still registering
 * the device.
 *
 * https://developer.spotify.com/documentation/web-playback-sdk/reference
 */
import type { GameTrack } from '$lib/game/tracks';
import type { MusicPlayer } from '$lib/player/music-player';
import { session } from './auth.svelte';
import {
	getDevices,
	setRepeat,
	setShuffle,
	SpotifyApiError,
	startPlayback,
	transferPlayback,
	type PlaybackRequest
} from './api';

const SDK_SCRIPT_ID = 'spotify-web-playback-sdk';
const SDK_SCRIPT_SRC = 'https://sdk.scdn.co/spotify-player.js';
const PLAYER_NAME = 'yeardrop';
/** The SDK keeps a token for up to an hour, so hand it one that is nearly new. */
const SDK_MIN_TOKEN_LIFETIME = 55 * 60 * 1000;
const DEVICE_TIMEOUT = 10_000;
const PLAY_ATTEMPTS = 4;

export type PlayerStatus = 'idle' | 'connecting' | 'ready' | 'offline' | 'error';
export type PlayerErrorType = 'initialization' | 'authentication' | 'account' | 'playback';

export interface PlayerError {
	type: PlayerErrorType;
	message: string;
}

export interface PlaybackTrack {
	id: string;
	uri: string;
	name: string;
	artists: string;
	imageUrl?: string;
}

export class PlayerNotReadyError extends Error {
	constructor() {
		super('Der Spotify-Player ist nicht bereit.');
		this.name = 'PlayerNotReadyError';
	}
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

let sdkLoading: Promise<void> | undefined;

/** Loads the SDK script once and resolves when `window.Spotify.Player` exists. */
const loadSdk = () => {
	if (window.Spotify?.Player) {
		return Promise.resolve();
	}
	sdkLoading ??= new Promise<void>((resolve) => {
		window.onSpotifyWebPlaybackSDKReady = () => resolve();
		if (!document.getElementById(SDK_SCRIPT_ID)) {
			const script = document.createElement('script');
			script.id = SDK_SCRIPT_ID;
			script.src = SDK_SCRIPT_SRC;
			script.async = true;
			document.head.appendChild(script);
		}
	});
	return sdkLoading;
};

const largestImage = (images: { url: string; width?: number }[] | undefined) =>
	images?.length ? [...images].sort((a, b) => (b.width ?? 0) - (a.width ?? 0))[0]?.url : undefined;

const toPlaybackTrack = (track: SpotifySdkTrack): PlaybackTrack | undefined =>
	track?.id
		? {
				id: track.id,
				uri: track.uri,
				name: track.name ?? '',
				artists: (track.artists ?? []).map((artist) => artist.name).join(', '),
				imageUrl: largestImage(track.album?.images)
			}
		: undefined;

export class SpotifyPlayer implements MusicPlayer {
	readonly source = 'spotify';
	status = $state<PlayerStatus>('idle');
	error = $state<PlayerError | undefined>();
	deviceId = $state<string | undefined>();
	paused = $state(true);
	position = $state(0);
	duration = $state(0);
	/** The track Spotify is playing on this device, as reported by the SDK. */
	track = $state<PlaybackTrack | undefined>();
	/** Name of the playing context (for example the playlist name), when Spotify reports one. */
	contextName = $state<string | undefined>();

	#sdk: SpotifySdkPlayer | undefined;
	#connecting: Promise<void> | undefined;
	#ticker: ReturnType<typeof setInterval> | undefined;
	#deviceWaiters: ((deviceId: string | undefined) => void)[] = [];
	#recoveredAuth = false;

	get playing() {
		return !this.paused;
	}

	/** Loads the SDK and connects. Safe to call repeatedly. */
	connect = (): Promise<void> => {
		if (this.#sdk) {
			return Promise.resolve();
		}
		this.#connecting ??= this.#connect().finally(() => {
			this.#connecting = undefined;
		});
		return this.#connecting;
	};

	async #connect() {
		this.status = 'connecting';
		this.error = undefined;
		await loadSdk();
		if (this.#sdk || !window.Spotify) {
			return;
		}

		const sdk = new window.Spotify.Player({
			name: PLAYER_NAME,
			volume: 1,
			getOAuthToken: (callback) => {
				session
					.getAccessToken(SDK_MIN_TOKEN_LIFETIME)
					.then(callback)
					.catch((e: Error) => this.#fail('authentication', e.message));
			}
		});

		sdk.addListener('ready', ({ device_id }: { device_id: string }) => {
			this.deviceId = device_id;
			this.status = 'ready';
			this.error = undefined;
			this.#recoveredAuth = false;
			this.#resolveDeviceWaiters(device_id);
		});
		sdk.addListener('not_ready', () => {
			this.deviceId = undefined;
			this.status = 'offline';
		});
		sdk.addListener('player_state_changed', (state: SpotifySdkState | null) =>
			this.#applyState(state)
		);
		sdk.addListener('initialization_error', ({ message }: { message: string }) =>
			this.#fail('initialization', message)
		);
		sdk.addListener('authentication_error', ({ message }: { message: string }) =>
			this.#recoverAuth(message)
		);
		sdk.addListener('account_error', ({ message }: { message: string }) =>
			this.#fail('account', message)
		);
		sdk.addListener('playback_error', ({ message }: { message: string }) => {
			this.error = { type: 'playback', message };
		});
		sdk.addListener('autoplay_failed', () => {
			this.error = { type: 'playback', message: 'autoplay_failed' };
		});

		this.#sdk = sdk;
		const connected = await sdk.connect();
		if (!connected && this.status === 'connecting') {
			this.#fail('initialization', 'Der Spotify-Player konnte nicht verbunden werden.');
		}
	}

	/**
	 * The SDK reports an authentication error when its token stopped working. Refresh the session
	 * once and reconnect; if that fails too, give up and surface the error.
	 */
	async #recoverAuth(message: string) {
		if (this.#recoveredAuth) {
			this.#fail('authentication', message);
			return;
		}
		this.#recoveredAuth = true;
		try {
			await session.refresh();
			await this.reconnect();
		} catch (e) {
			this.#fail('authentication', e instanceof Error ? e.message : message);
		}
	}

	#fail(type: PlayerErrorType, message: string) {
		console.error(`Spotify player ${type} error:`, message);
		this.error = { type, message };
		this.status = 'error';
		this.#resolveDeviceWaiters(undefined);
	}

	/**
	 * Forgets a playback error once it has been shown. Unlike the other errors it is a one-off
	 * event: the player keeps working, so it should not linger as state.
	 */
	clearPlaybackError = () => {
		if (this.error?.type === 'playback') {
			this.error = undefined;
		}
	};

	disconnect = () => {
		this.#stopTicker();
		this.#sdk?.disconnect();
		this.#sdk = undefined;
		this.deviceId = undefined;
		this.status = 'idle';
		this.error = undefined;
		this.paused = true;
		this.position = 0;
		this.duration = 0;
		this.track = undefined;
		this.contextName = undefined;
		this.#resolveDeviceWaiters(undefined);
	};

	reconnect = async () => {
		this.disconnect();
		await this.connect();
	};

	/** Browsers only allow audio after a user gesture; call this from click handlers. */
	activate = () => {
		this.#sdk?.activateElement?.().catch(() => {
			// Nothing to do: the next play call will tell us if audio is still blocked.
		});
	};

	/** Resolves with the device ID once Spotify reports the player ready, or `undefined` on timeout. */
	waitForDevice = (timeoutMs = DEVICE_TIMEOUT): Promise<string | undefined> => {
		if (this.deviceId) {
			return Promise.resolve(this.deviceId);
		}
		if (this.status === 'idle') {
			void this.connect();
		} else if (this.status === 'error') {
			// The last attempt failed for good; start over with a fresh SDK instance.
			void this.reconnect();
		}
		return new Promise((resolve) => {
			const timeout = setTimeout(() => {
				this.#deviceWaiters = this.#deviceWaiters.filter((waiter) => waiter !== settle);
				resolve(undefined);
			}, timeoutMs);
			const settle = (deviceId: string | undefined) => {
				clearTimeout(timeout);
				resolve(deviceId);
			};
			this.#deviceWaiters.push(settle);
		});
	};

	#resolveDeviceWaiters(deviceId: string | undefined) {
		const waiters = this.#deviceWaiters;
		this.#deviceWaiters = [];
		for (const waiter of waiters) {
			waiter(deviceId);
		}
	}

	/** Plays the given track URIs on this device. */
	playTracks = (uris: string[]) => this.#play({ uris });

	playTrack = (track: GameTrack) => this.playTracks([track.uri]);

	/**
	 * Plays a context (playlist or album). Used for playlists whose contents the API withholds:
	 * Spotify picks the songs, we only observe them. Shuffle is on and the current track repeats so
	 * a song never runs into the next one before everyone has guessed.
	 */
	playContext = async (contextUri: string) => {
		this.track = undefined;
		this.contextName = undefined;

		const deviceId = await this.#requireDevice();
		// Activating the device first lets shuffle apply before the context starts.
		const active = await this.#activateDevice(deviceId);
		const shuffled =
			active &&
			(await setShuffle(deviceId, true).then(
				() => true,
				() => false
			));

		await this.#play({ context_uri: contextUri });

		if (!shuffled && this.deviceId) {
			await setShuffle(this.deviceId, true).catch(() => undefined);
		}
		if (this.deviceId) {
			await setRepeat(this.deviceId, 'track').catch(() => undefined);
		}
	};

	repeat = (mode: 'off' | 'track' | 'context') =>
		this.deviceId ? setRepeat(this.deviceId, mode).catch(() => undefined) : Promise.resolve();

	async #requireDevice() {
		const deviceId = await this.waitForDevice();
		if (!deviceId) {
			throw new PlayerNotReadyError();
		}
		return deviceId;
	}

	/**
	 * The SDK fires `ready` before Spotify Connect knows the device, so the play endpoint can answer
	 * 404 for a moment (and the SDK sometimes reconnects under a new ID). On 404 we wait, re-resolve
	 * the device, transfer playback to it and try again.
	 */
	async #play(body: PlaybackRequest) {
		let deviceId = await this.#requireDevice();

		for (let attempt = 1; ; attempt++) {
			try {
				await startPlayback(deviceId, body);
				return;
			} catch (e) {
				if (!(e instanceof SpotifyApiError && e.status === 404) || attempt >= PLAY_ATTEMPTS) {
					throw e;
				}
				console.warn(`Play attempt ${attempt}: device ${deviceId} not found yet, retrying`);
				await delay(500 * attempt);
				deviceId = (await this.#refreshDeviceId()) ?? deviceId;
				await transferPlayback(deviceId).catch(() => undefined);
			}
		}
	}

	async #activateDevice(deviceId: string) {
		for (let attempt = 1; attempt <= PLAY_ATTEMPTS; attempt++) {
			try {
				await transferPlayback(deviceId);
				return true;
			} catch (e) {
				if (!(e instanceof SpotifyApiError && e.status === 404)) {
					return false;
				}
				await delay(500 * attempt);
				deviceId = (await this.#refreshDeviceId()) ?? deviceId;
			}
		}
		return false;
	}

	/**
	 * Checks the account's device list. If our ID is missing but a device with our name exists,
	 * the SDK reconnected silently and we adopt the new ID.
	 */
	async #refreshDeviceId() {
		try {
			const devices = await getDevices();
			if (this.deviceId && devices.some((device) => device.id === this.deviceId)) {
				return this.deviceId;
			}
			const own = devices.find((device) => device.name === PLAYER_NAME);
			if (own) {
				this.deviceId = own.id;
			}
			return this.deviceId;
		} catch {
			return this.deviceId;
		}
	}

	togglePlay = () => this.#sdk?.togglePlay();
	pause = () => this.#sdk?.pause();
	resume = () => this.#sdk?.resume();
	nextTrack = () => this.#sdk?.nextTrack();
	previousTrack = () => this.#sdk?.previousTrack();

	seek = (positionMs: number) => {
		this.position = positionMs;
		return this.#sdk?.seek(positionMs);
	};

	#applyState(state: SpotifySdkState | null) {
		this.#stopTicker();
		if (!state) {
			this.paused = true;
			return;
		}

		const track = toPlaybackTrack(state.track_window?.current_track);
		if (track && track.id !== this.track?.id) {
			this.track = track;
		}
		this.contextName = state.context?.metadata?.context_description ?? this.contextName;
		this.paused = state.paused;
		this.position = state.position ?? 0;
		this.duration = state.duration ?? 0;

		if (!state.paused) {
			this.#ticker = setInterval(() => {
				this.position = Math.min(this.position + 250, this.duration);
			}, 250);
		}
	}

	#stopTicker() {
		if (this.#ticker) {
			clearInterval(this.#ticker);
			this.#ticker = undefined;
		}
	}
}

export const player = new SpotifyPlayer();

// See https://svelte.dev/docs/kit/types#app.d.ts
declare global {
	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}

	interface Window {
		/** Captured in app.html before the Svelte bundle loads. */
		songsTimelineInstall: {
			prompt?: AppInstallPromptEvent;
			installed: boolean;
		};
		Spotify?: {
			Player: new (options: {
				name: string;
				getOAuthToken: (callback: (token: string) => void) => void;
				volume?: number;
				enableMediaSession?: boolean;
			}) => SpotifySdkPlayer;
		};
		onSpotifyWebPlaybackSDKReady?: () => void;
		YT?: {
			Player: new (element: HTMLElement, options: YouTubePlayerOptions) => YouTubeIframePlayer;
		};
		onYouTubeIframeAPIReady?: () => void;
	}

	/** The parts of YouTube's IFrame Player API the app uses. */
	interface YouTubePlayerOptions {
		width?: number | string;
		height?: number | string;
		playerVars?: Record<string, string | number>;
		events?: {
			onReady?: () => void;
			onStateChange?: (event: { data: number }) => void;
			onError?: (event: { data: number }) => void;
		};
	}

	interface YouTubeIframePlayer {
		cuePlaylist(options: { list: string; listType: 'playlist'; index?: number }): void;
		loadVideoById(videoId: string): void;
		playVideo(): void;
		pauseVideo(): void;
		seekTo(seconds: number, allowSeekAhead: boolean): void;
		getPlaylist(): string[] | null;
		getPlayerState(): number;
		getCurrentTime(): number;
		getDuration(): number;
		destroy(): void;
	}

	interface AppInstallPromptEvent extends Event {
		prompt(): Promise<void>;
		userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
	}

	interface SpotifySdkPlayer {
		connect(): Promise<boolean>;
		disconnect(): void;
		activateElement(): Promise<void>;
		addListener(event: string, callback: (payload: any) => void): boolean;
		removeListener(event: string): boolean;
		getCurrentState(): Promise<SpotifySdkState | null>;
		togglePlay(): Promise<void>;
		pause(): Promise<void>;
		resume(): Promise<void>;
		seek(positionMs: number): Promise<void>;
		nextTrack(): Promise<void>;
		previousTrack(): Promise<void>;
	}

	interface SpotifySdkTrack {
		id: string | null;
		uri: string;
		name: string;
		artists: { name: string; uri: string }[];
		album: {
			name: string;
			uri: string;
			images: { url: string; width?: number; height?: number }[];
		};
	}

	interface SpotifySdkState {
		paused: boolean;
		position: number;
		duration: number;
		context: { uri: string | null; metadata: { context_description?: string } | null };
		track_window: { current_track: SpotifySdkTrack };
	}
}

export {};

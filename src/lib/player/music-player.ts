import type { GameTrack } from '$lib/game/tracks';

/**
 * A music player the game can use, whichever service plays the songs: Spotify
 * (`$lib/spotify/player.svelte`, the default) or YouTube (`$lib/youtube/player.svelte`). The game
 * screens only talk to this; what only one service can do (Spotify's context mode, favorites,
 * scanning cards) stays on that player and simply is not offered with the other.
 */
export interface MusicPlayer {
	readonly source: GameTrack['source'];
	readonly playing: boolean;
	/** Milliseconds into the current song; the playback bar binds to it while seeking. */
	position: number;
	/** Length of the current song in milliseconds, 0 while unknown. */
	readonly duration: number;
	/** Plays one song of the game. */
	playTrack(track: GameTrack): Promise<void>;
	/** Browsers only allow audio after a user gesture; call this from click handlers. */
	activate(): void;
	togglePlay(): unknown;
	pause(): unknown;
	seek(positionMs: number): unknown;
}

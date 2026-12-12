/**
 * Playing without a Spotify account: YouTube and YouTube Music playlists only, on the screens that
 * need nothing from Spotify. Chosen on the sign-in page and remembered on this device.
 */
const STORAGE_KEY = 'songs-timeline.without-spotify';

/** The screens that work with YouTube alone; scanning and printing cards need Spotify. */
export const OPEN_WITHOUT_SPOTIFY = new Set(['/', '/play']);

class WithoutSpotify {
	enabled = $state(localStorage.getItem(STORAGE_KEY) === '1');

	enable = () => {
		this.enabled = true;
		localStorage.setItem(STORAGE_KEY, '1');
	};

	disable = () => {
		this.enabled = false;
		localStorage.removeItem(STORAGE_KEY);
	};
}

export const withoutSpotify = new WithoutSpotify();

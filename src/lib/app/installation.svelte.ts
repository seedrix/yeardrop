class Installation {
	runningInstalled = $state(false);
	fullscreenDisplay = $state(false);
	isAppleMobile = $state(false);
	installedHere = $state(false);
	pending = $state(false);
	accepted = $state(false);
	#prompt = $state.raw<AppInstallPromptEvent>();

	get canPrompt() {
		return this.#prompt !== undefined;
	}

	get showInstall() {
		return !this.runningInstalled && !this.installedHere && !this.accepted;
	}

	/** Run once in the root layout, so a prompt survives sign-in and client-side navigation. */
	listen() {
		const fullscreen = window.matchMedia('(display-mode: fullscreen)');
		const standalone = window.matchMedia('(display-mode: standalone)');
		const minimal = window.matchMedia('(display-mode: minimal-ui)');
		const appleStandalone = (navigator as Navigator & { standalone?: boolean }).standalone;
		// Capture how the app launched. Entering element fullscreen later is not an installation.
		this.runningInstalled =
			standalone.matches ||
			minimal.matches ||
			(fullscreen.matches && !document.fullscreenElement) ||
			appleStandalone === true;
		this.isAppleMobile =
			/iPad|iPhone|iPod/.test(navigator.userAgent) ||
			(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
		const syncFullscreen = () => (this.fullscreenDisplay = fullscreen.matches);
		syncFullscreen();
		const syncInstall = () => {
			const captured = window.songsTimelineInstall;
			this.#prompt = captured.prompt;
			this.installedHere = captured.installed;
			if (captured.prompt) this.accepted = false;
		};
		window.addEventListener('songs-timeline:install-change', syncInstall);
		// Includes events received before this layout mounted, as well as future events.
		syncInstall();
		fullscreen.addEventListener('change', syncFullscreen);
		return () => {
			window.removeEventListener('songs-timeline:install-change', syncInstall);
			fullscreen.removeEventListener('change', syncFullscreen);
		};
	}

	async prompt() {
		const prompt = this.#prompt;
		if (!prompt || this.pending) return;
		// Clear both copies before opening the browser dialog: the event is single-use.
		window.songsTimelineInstall.prompt = undefined;
		this.#prompt = undefined;
		this.pending = true;
		try {
			await prompt.prompt();
			const choice = await prompt.userChoice;
			this.accepted = choice.outcome === 'accepted';
		} finally {
			this.pending = false;
		}
	}
}

export const installation = new Installation();

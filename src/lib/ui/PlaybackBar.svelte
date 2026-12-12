<script lang="ts">
	import { formatTime } from '$lib/game/tracks';
	import type { MusicPlayer } from '$lib/player/music-player';
	import { player as spotifyPlayer } from '$lib/spotify/player.svelte';
	import Button from './Button.svelte';
	import Icon from './Icon.svelte';

	interface Props {
		/** The player to control; Spotify unless a game plays from YouTube. */
		player?: MusicPlayer;
		/** Whether the player has something loaded to control. */
		active?: boolean;
	}

	let { player = spotifyPlayer, active = true }: Props = $props();

	const toggle = () => {
		player.activate();
		void player.togglePlay();
	};
</script>

<div class="flex items-center gap-3">
	<Button
		variant="primary"
		size="icon-lg"
		onclick={toggle}
		disabled={!active}
		aria-label={player.playing ? 'Pause' : 'Abspielen'}
	>
		<Icon name={player.playing ? 'pause' : 'play'} size={24} />
	</Button>
	<input
		type="range"
		min="0"
		max={player.duration || 1}
		step="250"
		bind:value={player.position}
		onchange={() => player.seek(player.position)}
		disabled={!active}
		class="scrubber min-w-0 flex-1"
		aria-label="Position im Song"
	/>
	<span class="w-11 shrink-0 text-right text-sm tabular-nums text-muted">
		{formatTime(player.position)}
	</span>
</div>

<style>
	.scrubber {
		appearance: none;
		height: 2.75rem;
		background: transparent;
		cursor: pointer;
	}

	.scrubber:disabled {
		opacity: 0.4;
		cursor: default;
	}

	.scrubber::-webkit-slider-runnable-track {
		height: 4px;
		border-radius: 2px;
		background: var(--color-line);
	}

	.scrubber::-moz-range-track {
		height: 4px;
		border-radius: 2px;
		background: var(--color-line);
	}

	.scrubber::-webkit-slider-thumb {
		appearance: none;
		width: 18px;
		height: 18px;
		margin-top: -7px;
		border-radius: 50%;
		background: var(--color-paper);
		border: none;
	}

	.scrubber::-moz-range-thumb {
		width: 18px;
		height: 18px;
		border-radius: 50%;
		background: var(--color-paper);
		border: none;
	}
</style>

<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { reportError } from '$lib/app/report';
	import { session } from '$lib/spotify/auth.svelte';
	import Button from '$lib/ui/Button.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	import { favorites, MissingScopeError } from './favorites.svelte';

	interface Props {
		uri: string;
	}

	let { uri }: Props = $props();

	const hintId = $props.id();
	let askReconnect = $state(false);
	let reconnecting = $state(false);
	let popping = $state(false);

	const saved = $derived(favorites.has(uri));
	// Until the playlist is loaded we do not know which state to show.
	const busy = $derived(favorites.status === 'idle' || favorites.status === 'loading');

	onMount(() => {
		favorites.load().catch((error) => console.warn('Could not load the favourites:', error));
	});

	const toggle = async () => {
		if (!favorites.canEdit) {
			askReconnect = true;
			return;
		}
		const saving = !saved;
		popping = saving;
		try {
			await favorites.toggle(uri);
		} catch (error) {
			popping = false;
			if (error instanceof MissingScopeError) {
				askReconnect = true;
				return;
			}
			reportError(
				error,
				saving
					? 'Der Song konnte nicht gespeichert werden.'
					: 'Der Song konnte nicht entfernt werden.'
			);
		}
	};

	const reconnect = async () => {
		reconnecting = true;
		await session.signIn(page.url.pathname + page.url.search);
	};
</script>

<div class="flex flex-col gap-2.5">
	<button
		type="button"
		class={[
			'flex h-14 w-full items-center justify-center gap-2.5 rounded-full border font-medium transition-[background-color,border-color,transform,opacity] duration-150 active:scale-[0.97] disabled:opacity-40',
			'bg-ink-3',
			saved ? 'border-marigold/70' : 'border-line hover:border-muted'
		]}
		aria-describedby={hintId}
		aria-busy={busy || undefined}
		disabled={busy}
		onclick={toggle}
	>
		<span
			class={['star', { popping, 'text-marigold': saved }]}
			onanimationend={() => (popping = false)}
		>
			<Icon name={saved ? 'starFilled' : 'star'} size={22} />
		</span>
		{saved ? 'In Favoriten' : 'Zu Favoriten'}
	</button>

	{#if askReconnect}
		<div class="rounded-2xl border border-line bg-ink-3 p-4">
			<p id={hintId}>
				Zum Speichern muss die App Playlists in deinem Spotify anlegen dürfen. Verbinde dich dafür
				einmal neu. Die Runde startet danach von vorn.
			</p>
			<Button variant="primary" class="mt-3" loading={reconnecting} onclick={reconnect}>
				Neu verbinden
			</Button>
		</div>
	{:else}
		<p id={hintId} class="text-sm text-muted" aria-live="polite">
			{saved ? 'Gespeichert in' : 'Speichert den Song in deiner Playlist'}
			{#if favorites.url}
				<a
					href={favorites.url}
					target="_blank"
					rel="noreferrer"
					class="text-paper underline decoration-line underline-offset-4">„{favorites.name}“</a
				>.
			{:else}
				„{favorites.name}“.
			{/if}
			{#if saved}
				Nochmal tippen entfernt ihn.
			{/if}
		</p>
	{/if}
</div>

<style>
	.star {
		display: inline-flex;
	}

	.popping {
		animation: pop 480ms cubic-bezier(0.3, 1.5, 0.5, 1);
	}

	@keyframes pop {
		0% {
			transform: scale(0.5) rotate(-24deg);
		}
		55% {
			transform: scale(1.35) rotate(8deg);
		}
		100% {
			transform: scale(1) rotate(0);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.popping {
			animation: none;
		}
	}
</style>

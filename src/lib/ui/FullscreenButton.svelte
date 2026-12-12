<script lang="ts">
	import { onMount } from 'svelte';
	import { installation } from '$lib/app/installation.svelte';
	import Button from './Button.svelte';
	import Icon from './Icon.svelte';
	import Sheet from './Sheet.svelte';
	import { toasts } from './toasts.svelte';

	let active = $state(false);
	let pending = $state(false);
	let helpOpen = $state(false);
	let supported = $state(false);

	onMount(() => {
		const sync = () => (active = Boolean(document.fullscreenElement));
		sync();
		document.addEventListener('fullscreenchange', sync);
		supported = Boolean(document.fullscreenEnabled);
		return () => document.removeEventListener('fullscreenchange', sync);
	});

	const toggle = async () => {
		if (pending) return;
		if (!document.fullscreenElement && !document.fullscreenEnabled) {
			helpOpen = true;
			return;
		}
		pending = true;
		try {
			if (document.fullscreenElement) {
				await document.exitFullscreen();
			} else {
				// Keep the whole app, including dialogs and toasts, inside fullscreen across navigation.
				await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
			}
		} catch {
			toasts.error('Der Vollbildmodus wurde vom Browser abgelehnt. Bitte versuch es noch einmal.');
		} finally {
			pending = false;
		}
	};
</script>

<!-- Manifest fullscreen is controlled by the system, not document.exitFullscreen(). -->
{#if active || (!installation.fullscreenDisplay && (!installation.runningInstalled || supported))}
	<Button
		type="button"
		variant="ghost"
		size="icon"
		onclick={toggle}
		disabled={pending}
		aria-label={active ? 'Vollbild beenden' : 'Vollbild starten'}
		aria-pressed={active}
		title={active ? 'Vollbild beenden' : 'Vollbild starten'}
	>
		<Icon name={active ? 'fullscreenExit' : 'fullscreen'} />
	</Button>
{/if}

<Sheet bind:open={helpOpen} title="Mehr Platz fürs Spiel">
	<div class="flex flex-col gap-4 text-sm leading-relaxed text-muted">
		<p>Dieser Browser unterstützt den Vollbildknopf leider nicht.</p>
		{#if installation.runningInstalled}
			<p>Die App läuft bereits ohne Browserleiste. Die Statusleiste wird vom System gesteuert.</p>
		{:else if installation.isAppleMobile}
			<p>
				Öffne die Seite in Safari, tippe auf „Teilen“ und dann auf „Zum Home-Bildschirm“. Aktiviere
				„Als Web-App öffnen“, falls diese Option angezeigt wird. Starte yeardrop danach über das
				neue App-Symbol.
			</p>
			<p>So verschwindet die Browserleiste. Die Statusleiste kann weiterhin sichtbar bleiben.</p>
		{:else}
			<p>
				Versuch es in einem anderen Browser oder wähle im Browsermenü „App installieren“ bzw. „Zum
				Startbildschirm hinzufügen“. Starte die App anschließend über ihr Symbol.
			</p>
			<p>Welche Leisten ausgeblendet werden, hängt vom Browser und deinem Gerät ab.</p>
		{/if}
		<p>Für eine Runde ohne eingehende Mitteilungen aktiviere „Nicht stören“ auf deinem Handy.</p>
	</div>
</Sheet>

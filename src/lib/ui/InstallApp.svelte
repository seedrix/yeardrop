<script lang="ts">
	import { installation } from '$lib/app/installation.svelte';
	import Button from './Button.svelte';
	import Icon from './Icon.svelte';
	import Sheet from './Sheet.svelte';

	let helpOpen = $state(false);
	let promptFailed = $state(false);

	const install = async () => {
		if (installation.pending) return;
		promptFailed = false;
		if (!installation.canPrompt) {
			helpOpen = true;
			return;
		}
		try {
			await installation.prompt();
			helpOpen = false;
		} catch {
			promptFailed = true;
			helpOpen = true;
		}
	};
</script>

{#if installation.showInstall}
	<button
		type="button"
		onclick={install}
		disabled={installation.pending}
		aria-busy={installation.pending}
		class="mt-4 flex min-h-16 w-full items-center gap-3 rounded-2xl border border-line px-4 py-3 text-left hover:border-muted disabled:opacity-40"
	>
		<Icon name="download" size={22} class="shrink-0 text-marigold" />
		<span class="min-w-0 flex-1">
			<span class="block text-sm font-semibold">App installieren</span>
			<span class="mt-0.5 block text-xs text-muted">Direkt vom Startbildschirm öffnen.</span>
		</span>
		<Icon name="forward" size={18} class="shrink-0 text-muted" />
	</button>
{/if}

<Sheet bind:open={helpOpen} title="App installieren">
	<div class="flex flex-col gap-4 text-sm leading-relaxed text-muted">
		<p>Hol dir yeardrop auf den Startbildschirm und öffne das Spiel direkt als App.</p>
		{#if promptFailed}
			<p role="status">
				Der Installationsdialog konnte nicht geöffnet werden. Nutze das Browsermenü.
			</p>
		{/if}
		{#if installation.isAppleMobile}
			<ol class="flex list-decimal flex-col gap-2 pl-5">
				<li>Öffne diese Seite in Safari und tippe auf „Teilen“.</li>
				<li>Wähle „Zum Home-Bildschirm“.</li>
				<li>Aktiviere „Als Web-App öffnen“, falls angezeigt, und tippe auf „Hinzufügen“.</li>
			</ol>
		{:else}
			<p>
				Öffne das Browsermenü und wähle „App installieren“ oder „Zum Startbildschirm hinzufügen“. Am
				Computer findest du die Installation oft auch in der Adressleiste.
			</p>
			<p>
				Fehlt diese Option, öffne die Seite in Chrome oder Edge. Ist die App schon installiert,
				starte sie über ihr Symbol.
			</p>
		{/if}
		{#if installation.canPrompt}
			<Button variant="primary" onclick={install} loading={installation.pending}
				>Jetzt installieren</Button
			>
		{/if}
		<p>Starte das Spiel danach über das yeardrop-Symbol auf deinem Startbildschirm.</p>
	</div>
</Sheet>

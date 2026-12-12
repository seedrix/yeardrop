<script lang="ts">
	import { Html5Qrcode } from 'html5-qrcode';
	import { toasts } from './toasts.svelte';
	import Button from './Button.svelte';
	import Icon from './Icon.svelte';

	interface Props {
		open: boolean;
		/** Called once with the decoded text; the scanner closes itself afterwards. */
		onscan: (text: string) => void;
	}

	let { open = $bindable(), onscan }: Props = $props();

	const readerId = 'qr-reader';
	let dialog = $state<HTMLDialogElement>();
	let scanner: Html5Qrcode | undefined;
	let starting = $state(false);

	const start = async () => {
		if (scanner) {
			return;
		}
		starting = true;
		const instance = new Html5Qrcode(readerId, { verbose: false });
		scanner = instance;
		try {
			await instance.start(
				{ facingMode: 'environment' },
				{
					fps: 10,
					qrbox: (width, height) => ({
						width: Math.min(width, height) * 0.7,
						height: Math.min(width, height) * 0.7
					})
				},
				(text) => {
					// Only the first hit counts; the stop below is asynchronous.
					if (scanner === instance) {
						void stop();
						open = false;
						onscan(text);
					}
				},
				() => {
					// No code in this frame; keep scanning.
				}
			);
		} catch (e) {
			console.error('Scanner could not start:', e);
			toasts.error('Die Kamera lässt sich nicht öffnen. Hat die App Zugriff auf die Kamera?');
			scanner = undefined;
			open = false;
		} finally {
			starting = false;
		}
	};

	const stop = async () => {
		const instance = scanner;
		scanner = undefined;
		if (!instance) {
			return;
		}
		try {
			if (instance.isScanning) {
				await instance.stop();
			}
			instance.clear();
		} catch (e) {
			console.warn('Scanner did not stop cleanly:', e);
		}
	};

	$effect(() => {
		if (!dialog) {
			return;
		}
		if (open) {
			if (!dialog.open) {
				dialog.showModal();
			}
			void start();
		} else {
			void stop();
			if (dialog.open) {
				dialog.close();
			}
		}
	});

	$effect(() => () => void stop());
</script>

<dialog
	bind:this={dialog}
	onclose={() => (open = false)}
	class="m-0 h-dvh max-h-none w-screen max-w-none bg-black text-white backdrop:bg-black/80"
>
	<div class="relative flex h-full flex-col">
		<div
			class="absolute inset-x-0 top-0 z-10 flex items-center justify-between bg-black/60 p-4 safe-top"
		>
			<span class="text-sm text-white/80">Karte in den Rahmen halten</span>
			<Button
				variant="ghost"
				size="icon"
				onclick={() => (open = false)}
				class="text-white! hover:bg-white/10!"
				aria-label="Scanner schließen"
			>
				<Icon name="close" />
			</Button>
		</div>
		<div id={readerId} class="reader flex-1"></div>
		{#if starting}
			<p class="absolute inset-x-0 bottom-10 text-center text-sm text-white/70">Kamera startet …</p>
		{/if}
	</div>
</dialog>

<style>
	.reader :global(video) {
		width: 100% !important;
		height: 100% !important;
		object-fit: cover;
	}
</style>

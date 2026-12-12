<script lang="ts">
	import type { Snippet } from 'svelte';
	import Button from './Button.svelte';
	import Icon from './Icon.svelte';

	interface Props {
		open: boolean;
		title: string;
		children: Snippet;
	}

	let { open = $bindable(), title, children }: Props = $props();
	let dialog = $state<HTMLDialogElement>();

	$effect(() => {
		if (!dialog) {
			return;
		}
		if (open && !dialog.open) {
			dialog.showModal();
		} else if (!open && dialog.open) {
			dialog.close();
		}
	});

	// A tap on the dimmed area (the dialog itself, outside the panel) closes the sheet.
	const onclick = (event: MouseEvent) => {
		if (event.target === dialog) {
			open = false;
		}
	};
</script>

<dialog
	bind:this={dialog}
	onclose={() => (open = false)}
	{onclick}
	class="sheet"
	aria-label={title}
>
	<div class="panel">
		<div class="mx-auto mt-3 h-1 w-9 shrink-0 rounded-full bg-line" aria-hidden="true"></div>
		<header class="flex items-center justify-between shrink-0 gap-3 px-5 pt-2 pb-3">
			<h2 class="display text-3xl">{title}</h2>
			<Button variant="ghost" size="icon" onclick={() => (open = false)} aria-label="Schließen">
				<Icon name="close" />
			</Button>
		</header>
		<div class="min-h-0 overflow-y-auto px-5 pb-[max(env(safe-area-inset-bottom),1.25rem)]">
			{@render children()}
		</div>
	</div>
</dialog>

<style>
	.sheet {
		position: fixed;
		inset: 0;
		margin: auto auto 0;
		width: 100%;
		max-width: 36rem;
		max-height: 85dvh;
		/* The rise animation shifts the panel down; without this the dialog flashes a scrollbar. */
		overflow: hidden;
		padding: 0;
		border: none;
		background: transparent;
		color: var(--color-paper);
	}

	.sheet::backdrop {
		background: rgb(6 5 16 / 0.7);
	}

	.panel {
		display: flex;
		max-height: 85dvh;
		flex-direction: column;
		border-radius: var(--radius-card) var(--radius-card) 0 0;
		border: 1px solid var(--color-line);
		border-bottom: none;
		background: var(--color-ink-2);
		box-shadow: var(--shadow-card);
	}

	.sheet[open] .panel {
		animation: rise 220ms cubic-bezier(0.2, 0.7, 0.2, 1);
	}

	@keyframes rise {
		from {
			transform: translateY(2rem);
			opacity: 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.sheet[open] .panel {
			animation: none;
		}
	}
	@media (min-width: 700px) {
		.sheet {
			margin: auto;
		}
		.panel {
			border-radius: var(--radius-card);
			border-bottom: 1px solid var(--color-line);
		}
	}
</style>

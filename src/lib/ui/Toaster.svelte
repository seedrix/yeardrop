<script lang="ts">
	import { fly } from 'svelte/transition';
	import { toasts } from './toasts.svelte';
</script>

<div
	class="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2 px-4 pb-[calc(env(safe-area-inset-bottom)+5.5rem)]"
	aria-live="polite"
>
	{#each toasts.items as toast (toast.id)}
		<button
			type="button"
			transition:fly={{ y: 16, duration: 200 }}
			onclick={() => toasts.dismiss(toast.id)}
			class={[
				'pointer-events-auto w-full max-w-sm rounded-2xl px-4 py-3 text-left text-sm leading-snug shadow-card',
				toast.kind === 'error' ? 'bg-coral text-on-coral' : 'border border-line bg-ink-3 text-paper'
			]}
			role={toast.kind === 'error' ? 'alert' : 'status'}
		>
			{toast.text}
		</button>
	{/each}
</div>

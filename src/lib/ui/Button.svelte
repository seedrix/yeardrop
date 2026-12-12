<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';

	type Variant = 'primary' | 'secondary' | 'ghost';
	type Size = 'md' | 'lg' | 'tall' | 'icon' | 'icon-lg';

	interface Props extends HTMLButtonAttributes {
		variant?: Variant;
		size?: Size;
		loading?: boolean;
		children: Snippet;
	}

	let {
		variant = 'secondary',
		size = 'md',
		loading = false,
		disabled,
		class: className,
		children,
		...rest
	}: Props = $props();

	const variants: Record<Variant, string> = {
		primary: 'bg-marigold text-on-marigold hover:bg-marigold-bright',
		secondary: 'border border-line bg-ink-2 text-paper hover:border-muted hover:bg-ink-3',
		ghost: 'text-paper hover:bg-paper/6'
	};

	const sizes: Record<Size, string> = {
		md: 'h-12 px-5 text-base',
		lg: 'h-14 px-7 text-lg',
		tall: 'h-14 px-4 text-base',
		icon: 'size-11',
		'icon-lg': 'size-14'
	};
</script>

<button
	{...rest}
	disabled={disabled || loading}
	aria-busy={loading || undefined}
	class={[
		'inline-flex shrink-0 select-none items-center justify-center gap-2 rounded-full font-semibold transition-[background-color,border-color,transform,opacity] duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40',
		variants[variant],
		sizes[size],
		className
	]}
>
	{#if loading}
		<span
			class="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
			aria-hidden="true"
		></span>
	{/if}
	{@render children()}
</button>

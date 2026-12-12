<script lang="ts">
	import { icons, type IconDefinition, type IconName } from './icons';

	interface Props {
		name: IconName;
		size?: number;
		class?: string;
	}

	let { name, size = 20, class: className }: Props = $props();

	const icon = $derived(icons[name] as IconDefinition);
</script>

<svg
	xmlns="http://www.w3.org/2000/svg"
	viewBox="0 0 24 24"
	width={size}
	height={size}
	fill={icon.fill ? 'currentColor' : 'none'}
	stroke={icon.fill && !icon.stroke ? 'none' : 'currentColor'}
	stroke-width="1.75"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
	class={className}
>
	<path d={icon.d} />
</svg>

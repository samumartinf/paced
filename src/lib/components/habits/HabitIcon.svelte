<script lang="ts">
	import * as LucideIcons from '@lucide/svelte';
	// import type { Icon as IconType } from '@lucide/svelte';

	interface HabitIconProps {
		icon: string;
		className?: string;
		size?: 'sm' | 'md' | 'lg';
	}

	const { icon, className = '', size = 'md' }: HabitIconProps = $props();

	const iconSize = $derived(() => {
		switch (size) {
			case 'sm':
				return 'h-4 w-4';
			case 'lg':
				return 'h-6 w-6';
			default:
				return 'h-5 w-5';
		}
	});

	function toPascalCase(str: string) {
		return str
			.replace(/[-_]+/g, ' ')
			.replace(/(?:^|\s)(\w)/g, (_, c) => (c ? c.toUpperCase() : ''))
			.replace(/\s+/g, '');
	}

	const pascalName = $derived(toPascalCase(icon));
	const IconComponent = $derived(
		(LucideIcons[pascalName as keyof typeof LucideIcons] ?? LucideIcons.Activity) as any
	);
</script>

<svelte:component this={IconComponent} class={`${iconSize} ${className}`} />

<script lang="ts">
	import * as LucideIcons from '@lucide/svelte';
	import { Input } from '$lib/components/ui/input';
	import { Button } from '$lib/components/ui/button';
	import { iconsData } from '$lib/components/ui/icons-data';
	import * as m from '$lib/paraglide/messages'

	// Svelte 5 runes props
	const { selectedIcon = $bindable('activity'), onSelectIcon = (icon: string) => {} } = $props<{
		selectedIcon: string;
		onSelectIcon: (icon: string) => void;
	}>();

	let search = $state('');

	// Utility: kebab-case to PascalCase
	function toPascalCase(str: string) {
		return str
			.replace(/[-_]+/g, ' ')
			.replace(/(?:^|\s)(\w)/g, (_, c) => (c ? c.toUpperCase() : ''))
			.replace(/\s+/g, '');
	}

	// Build a lookup table: icon.name → Lucide component
	const iconComponentMap = Object.fromEntries(
		iconsData.map((icon) => [
			icon.name,
			LucideIcons[toPascalCase(icon.name) as keyof typeof LucideIcons] as any
		])
	);

	// Filtered icons
	const filteredIcons = $derived(() =>
		iconsData.filter(
			(icon) =>
				icon.name.toLowerCase().includes(search.toLowerCase()) ||
				(icon.tags?.some((tag) => tag.toLowerCase().includes(search.toLowerCase())) ?? false)
		)
	);
</script>

<div class="relative w-full">
	<!-- Sticky search bar -->
	<div class="sticky top-0 z-10 pb-2">
		<Input placeholder={m.aware_misty_chicken_climb()} bind:value={search} class="mb-2" />
	</div>

	<!-- Scrollable icon grid -->
	<div class="scrollbar-hide max-h-64 overflow-y-auto">
		<div class="grid grid-cols-6 gap-2 sm:grid-cols-8 sm:gap-1.5 md:grid-cols-10 h-auto items-center justify-center">
			{#each filteredIcons() as icon}
				{#if iconComponentMap[icon.name]}
					<Button
						variant="secondary"
						size="icon"
						class="flex aspect-square items-center justify-center rounded-lg p-2
            {selectedIcon === icon.name
							? 'bg-background'
							: ' bg-background'}"
						onclick={() => onSelectIcon(icon.name)}
						aria-label={icon.name}
					>
						{#if iconComponentMap[icon.name]}
							{@const IconComponent = iconComponentMap[icon.name]}
							<IconComponent class="h-6 w-6" />
						{/if}
					</Button>
				{/if}
			{/each}
		</div>
	</div>
</div>

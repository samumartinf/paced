<script lang="ts">
	import * as LucideIcons from '@lucide/svelte';
	import { Input } from '$lib/components/ui/input';
	import { Button } from '$lib/components/ui/button';
	import { HABIT_ICONS } from '$lib/habit-icons';
	import * as m from '$lib/paraglide/messages';

	// Svelte 5 runes props
	const {
		selectedIcon = $bindable('activity'),
		onSelectIcon = (icon: string) => {}
	}: {
		selectedIcon: string;
		onSelectIcon: (icon: string) => void;
	} = $props();

	let search = $state('');

	// HABIT_ICONS is PascalCase ('AlarmClock'); stored habit icons are kebab-case
	// ('alarm-clock', the form the seed data, the iOS widget snapshot map and
	// HabitIcon's toPascalCase all understand). Keep kebab as the value.
	function toKebab(str: string) {
		return str
			.replace(/([a-z0-9])([A-Z])/g, '$1-$2')
			.replace(/([a-zA-Z])(\d)/g, '$1-$2')
			.toLowerCase();
	}

	// The picker offers exactly the curated set — the same list MCP accepts and
	// the widgets can draw — so an icon picked here always renders identically
	// in the app, the iOS widget and the Android widget.
	const icons = HABIT_ICONS.map((name) => ({
		name: toKebab(name),
		component: LucideIcons[name as keyof typeof LucideIcons] as any
	})).filter((icon) => icon.component);

	const matches = $derived(
		search.trim() === ''
			? icons
			: icons.filter((icon) => icon.name.includes(search.trim().toLowerCase()))
	);
</script>

<div class="relative w-full">
	<!-- Sticky search bar -->
	<div class="sticky top-0 z-10 pb-2">
		<Input placeholder={m.aware_misty_chicken_climb()} bind:value={search} class="mb-2" />
	</div>

	<!-- Scrollable icon grid: vertical scroll only — the column count follows the
	     container width (auto-fill, 2.5rem min) so the grid can never poke out
	     sideways inside the narrow habit dialog. -->
	<div class="scrollbar-hide max-h-64 overflow-y-auto overflow-x-hidden">
		<div class="grid h-auto grid-cols-[repeat(auto-fill,minmax(2.5rem,1fr))] items-center gap-2">
			{#each matches as icon (icon.name)}
				<Button
					variant="secondary"
					size="icon"
					class="aspect-square h-auto w-full items-center justify-center rounded-lg p-2
            {selectedIcon === icon.name ? 'bg-background ring-2 ring-primary' : 'bg-background'}"
					onclick={() => onSelectIcon(icon.name)}
					aria-label={icon.name}
				>
					{@const IconComponent = icon.component}
					<IconComponent class="h-6 w-6" />
				</Button>
			{/each}
		</div>
	</div>
</div>

<script lang="ts">
	import { getIcon, iconList } from '$lib/utils/utils';

	// Props using Svelte 5 runes
	const {
		selectedIcon = $bindable('activity'),
		onSelectIcon = (icon: string) => {}
	}: {
		selectedIcon: string;
		onSelectIcon: (icon: string) => void;
	} = $props();

	// Available icons with their components
	const icons = $state(iconList.map((icon) => ({ id: icon, component: getIcon(icon) })));
</script>

<div class="grid grid-cols-6 gap-2 sm:grid-cols-8 sm:gap-1.5 md:grid-cols-10">
	{#each icons as icon}
		<button
			type="button"
			class="flex aspect-square items-center justify-center rounded-lg border p-2
      {selectedIcon === icon.id ? 'border-white bg-zinc-800' : 'border-zinc-800 bg-zinc-800'}"
			onclick={() => onSelectIcon(icon.id)}
			aria-label={icon.id}
		>
			<icon.component class="h-6 w-6" />
		</button>
	{/each}
</div>

<button type="button" class="mt-2 w-full rounded-lg p-3 text-center sm:mt-1.5 sm:p-2 sm:text-sm">
	More icons
</button>

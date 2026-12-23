<script lang="ts">
	import { HabitsColorOptions } from '$lib/types';

	// Props using Svelte 5 runes
	let {
		selectedColor = $bindable(HabitsColorOptions.blue)
	}: {
		selectedColor: HabitsColorOptions;
	} = $props();

	// Available colors with Tailwind names and corresponding HabitsColorOptions
	const colors = $state([
		// First row
		{ type: HabitsColorOptions.red, name: 'red-500', hex: '#f87171' },
		{ type: HabitsColorOptions.orange, name: 'orange-500', hex: '#fb923c' },
		{ type: HabitsColorOptions.amber, name: 'amber-500', hex: '#fbbf24' },
		{ type: HabitsColorOptions.yellow, name: 'yellow-500', hex: '#facc15' },
		{ type: HabitsColorOptions.lime, name: 'lime-500', hex: '#a3e635' },
		{ type: HabitsColorOptions.green, name: 'green-500', hex: '#4ade80' },
		{ type: HabitsColorOptions.emerald, name: 'emerald-500', hex: '#34d399' },

		// Second row
		{ type: HabitsColorOptions.teal, name: 'teal-500', hex: '#2dd4bf' },
		{ type: HabitsColorOptions.cyan, name: 'cyan-500', hex: '#22d3ee' },
		{ type: HabitsColorOptions.sky, name: 'sky-500', hex: '#38bdf8' },
		{ type: HabitsColorOptions.blue, name: 'blue-500', hex: '#60a5fa' },
		{ type: HabitsColorOptions.indigo, name: 'indigo-500', hex: '#818cf8' },
		{ type: HabitsColorOptions.violet, name: 'violet-500', hex: '#a78bfa' },
		{ type: HabitsColorOptions.purple, name: 'purple-500', hex: '#c084fc' },

		// Third row
		{ type: HabitsColorOptions.fuchsia, name: 'fuchsia-500', hex: '#e879f9' },
		{ type: HabitsColorOptions.pink, name: 'pink-500', hex: '#f472b6' },
		{ type: HabitsColorOptions.rose, name: 'rose-500', hex: '#fb7185' },
		{ type: HabitsColorOptions.slate, name: 'slate-400', hex: '#cbd5e1' },
		{ type: HabitsColorOptions.gray, name: 'gray-400', hex: '#9ca3af' },
		{ type: HabitsColorOptions.stone, name: 'stone-400', hex: '#d6d3d1' },
		{ type: HabitsColorOptions.neutral, name: 'neutral-400', hex: '#a8a29e' }
	]);

	// Function to find if a color is selected (by hex, name, or ColorType)
	function isSelected(color: { type: HabitsColorOptions; name: string; hex: string }) {
		return (
			selectedColor === color.hex || selectedColor === color.name || selectedColor === color.type
		);
	}
</script>

<div class="grid grid-cols-11 gap-2 sm:gap-1.5">
	{#each colors as color}
		<button
			type="button"
			class="relative flex aspect-square items-center justify-center rounded-lg p-1 sm:p-0.5"
			style="background-color: {color.hex};"
			onclick={() => (selectedColor = color.type)}
			aria-label={`Select color ${color.name}`}
		>
			{#if isSelected(color)}
				<div class="absolute inset-0 flex items-center justify-center">
					<div class="h-2 w-2 rounded-full bg-white sm:h-1.5 sm:w-1.5"></div>
				</div>
			{/if}
		</button>
	{/each}
</div>

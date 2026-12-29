<script lang="ts">
	import { getColorRGB } from '$lib/utils/utils';
	import type { HabitsColorOptions } from '$lib/types';

	import { Arc, Chart, Svg, Text } from 'layerchart';
	import { Tween } from 'svelte/motion';
	import { mode } from 'mode-watcher';

	// Define props using Svelte 5 runes
	const props: {
		targetCompletions: number;
		completions: number;
		color: string;
		onComplete?: () => void;
		compact?: boolean;
	} = $props();

	// Destructure props with defaults
	let targetCompletions = $derived(props.targetCompletions ?? 0);
	let completions = $derived(props.completions ?? 0);
	let compact = $derived(props.compact ?? false);

	let value = $derived((completions / targetCompletions) * 100);
	// Animated value for the arc fill. Was SpringValue from svelte-ux, whose
	// components create their own theme store that removes the `dark` class
	// (it reads the legacy `theme` key) and broke dark mode (see theme-sync.ts).
	let tweened = new Tween(0, { duration: 320 });
	$effect(() => {
		tweened.target = value;
	});
	let text = $derived(() => {
		if (completions == 0) return '+';
		if (completions == targetCompletions) return '✓';
		return Math.round(completions ?? 0);
	});

	function handleClick() {
		if (props.onComplete) props.onComplete();
	}
</script>

<button
	type="button"
	class="flex cursor-pointer select-none items-center justify-center p-1 {compact
		? 'h-[44px] w-[44px]'
		: 'h-[70px] w-[70px]'}"
	onclick={handleClick}
	aria-label="Complete habit"
>
	<Chart>
		<Svg center>
			{#each { length: targetCompletions } as _, segmentIndex}
				{@const segmentAngle = (2 * Math.PI) / targetCompletions}
				<Arc
					startAngle={segmentIndex * segmentAngle}
					endAngle={(segmentIndex + 1) * segmentAngle}
					innerRadius={-5}
					cornerRadius={2}
					padAngle={0.1}
					class="arc-segment"
					fill={(segmentIndex / targetCompletions) * 100 < tweened.current
						? getColorRGB(props.color as HabitsColorOptions)
						: mode.current === 'dark'
							? 'rgba(255, 255, 255, 0.2)'
							: 'rgba(0, 0, 0, 0.2)'}
				/>
			{/each}
			<Text
				value={completions == 0 ? '+' : Math.round(completions ?? 0)}
				textAnchor="middle"
				verticalAnchor="middle"
				dy={completions == 0 ? 0 : compact ? 0 : 2}
				fill={mode.current === 'dark' ? 'white' : 'black'}
				class="tabular-nums {compact ? 'text-base' : 'text-2xl'}"
			/>
		</Svg>
	</Chart>
</button>

<style>
	:global(.arc-segment) {
		transition: fill 0.5s ease-in-out;
	}
</style>

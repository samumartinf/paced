<script lang="ts">
	import type { Snippet } from 'svelte';

	/**
	 * Circular progress ring around a habit's icon — "variant A · quota ring"
	 * from docs/design/habit-schedules.md §5: arc = done ÷ quota, full ring once
	 * the quota closes. Track is token-ised (zinc-200 / zinc-700) so the dark
	 * theme keeps completions visible.
	 */
	let {
		done,
		goal,
		color,
		size = 28,
		stroke = 2.5,
		label = '',
		children
	}: {
		done: number;
		goal: number;
		/** habit colour as `rgb(...)` */
		color: string;
		/** outer diameter in px */
		size?: number;
		/** ring thickness in px */
		stroke?: number;
		/** accessible label, e.g. "2 of 3 this week" */
		label?: string;
		children?: Snippet;
	} = $props();

	const progress = $derived(Math.min(1, Math.max(0, done / Math.max(1, goal))));
	const radius = $derived((size - stroke) / 2);
	const circumference = $derived(2 * Math.PI * radius);
</script>

<span
	class="relative inline-flex shrink-0 items-center justify-center"
	style="width: {size}px; height: {size}px"
	role="img"
	aria-label={label}
	title={label}
>
	<svg
		class="pointer-events-none absolute inset-0 -rotate-90"
		width={size}
		height={size}
		viewBox="0 0 {size} {size}"
		aria-hidden="true"
	>
		<circle
			cx={size / 2}
			cy={size / 2}
			r={radius}
			fill="none"
			class="stroke-zinc-200 dark:stroke-zinc-700"
			stroke-width={stroke}
		/>
		{#if progress > 0}
			<circle
				cx={size / 2}
				cy={size / 2}
				r={radius}
				fill="none"
				stroke={color}
				stroke-width={stroke}
				stroke-linecap="round"
				stroke-dasharray="{circumference * progress} {circumference}"
			/>
		{/if}
	</svg>
	<span class="relative flex items-center justify-center">{@render children?.()}</span>
</span>

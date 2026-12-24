<script lang="ts">
	import type { WeekDot } from '$lib/utils/habit-progress';

	let {
		days,
		summary = '',
		size = 'md'
	}: {
		/** Oldest first, ending on today (see `getWeekDots`) */
		days: WeekDot[];
		/** Accessible label; defaults to an English summary */
		summary?: string;
		size?: 'sm' | 'md';
	} = $props();

	const SIZE = { sm: 'h-1.5 w-1.5', md: 'h-2 w-2' } as const;
	const STATE = {
		done: 'bg-emerald-500',
		partial: 'bg-emerald-500/45',
		missed: 'bg-zinc-200 dark:bg-zinc-700'
	} as const;

	let doneDays = $derived(days.filter((d) => d.state === 'done').length);
	let label = $derived(
		summary || `Last ${days.length} days: ${doneDays} of ${days.length} complete`
	);
</script>

<div class="inline-flex items-center gap-1.5" role="img" aria-label={label} title={label}>
	{#each days as day, index (day.date)}
		<span
			class="inline-block shrink-0 rounded-full {SIZE[size]} {STATE[day.state]} {index ===
			days.length - 1
				? 'ring-2 ring-emerald-500/30'
				: ''}"
			aria-hidden="true"
		></span>
	{/each}
</div>

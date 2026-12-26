<script lang="ts">
	import { tintAlpha, withAlpha, type WeekDot } from '$lib/utils/habit-progress';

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
		missed: 'bg-zinc-200 dark:bg-zinc-700',
		// no habit was due and nothing was logged: faintest track dot, no "missed" weight
		off: 'bg-zinc-200 opacity-40 dark:bg-zinc-700'
	} as const;
	const EMERALD = 'rgb(16, 185, 129)';

	let doneDays = $derived(days.filter((d) => d.state === 'done').length);
	let label = $derived(
		summary || `Last ${days.length} days: ${doneDays} of ${days.length} complete`
	);
</script>

<div class="inline-flex items-center gap-1.5" role="img" aria-label={label} title={label}>
	{#each days as day, index (day.date)}
		{@const graded = day.state === 'partial' && day.intensity != null}
		<span
			class="inline-block shrink-0 rounded-full {SIZE[size]} {graded
				? 'bg-emerald-500'
				: STATE[day.state]} {index === days.length - 1 ? 'ring-2 ring-emerald-500/30' : ''}"
			style={graded ? `background-color: ${withAlpha(EMERALD, tintAlpha(day.intensity ?? 0))}` : ''}
			aria-hidden="true"
		></span>
	{/each}
</div>

<script lang="ts">
	import { Check } from '@lucide/svelte';
	import HabitIcon from '$lib/components/habits/HabitIcon.svelte';
	import { onColorText } from '$lib/utils/habit-colors';
	import { getColorRGB } from '$lib/utils/utils';
	import * as m from '$lib/paraglide/messages';
	import type { HabitsRecord as Habit } from '$lib/types';

	let { habit, onUndo }: { habit: Habit; onUndo?: () => void } = $props();

	let onText = $derived(onColorText(habit.color));
</script>

<!-- One completed habit inside Today → Done today (FEAT-2). Same 36px tile
     the open row uses, struck through, with the tick it earned. -->
<button
	type="button"
	onclick={() => onUndo?.()}
	aria-label={m.today_undo_habit({ name: habit.name })}
	class="group flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-muted/50"
>
	<div
		class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
		style={`background-color: ${getColorRGB(habit.color)}`}
	>
		<span class={onText}>
			<HabitIcon icon={habit.icon || 'Activity'} size="md" />
		</span>
	</div>
	<span
		class="min-w-0 flex-1 truncate text-sm font-medium text-card-foreground line-through opacity-60"
	>
		{habit.name}
	</span>
	<Check class="h-4 w-4 shrink-0 text-primary" />
</button>

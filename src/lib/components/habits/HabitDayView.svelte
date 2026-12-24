<script lang="ts">
	import HabitDayRow from './HabitDayRow.svelte';
	import HabitSheet from './HabitSheet.svelte';
	import type {
		HabitsRecord as Habit,
		HabitCompletionsRecord as HabitCompletion
	} from '$lib/types';

	const props: {
		habits: Habit[];
		completions: Record<string, HabitCompletion[]>;
		/** Local `YYYY-MM-DD` of the day being shown */
		dayKey: string;
	} = $props();

	// Hold (or right-click) a row to edit the habit.
	let editingHabit = $state<Habit | null>(null);
	let showSheet = $state(false);

	function openEdit(habit: Habit) {
		editingHabit = habit;
		showSheet = true;
	}

	function closeSheet() {
		showSheet = false;
		editingHabit = null;
	}
</script>

<div class="h-full overflow-hidden">
	<div
		class="scrollbar-hide mx-auto h-full max-w-4xl overflow-y-scroll px-1 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-1 sm:px-4"
	>
		<div class="space-y-2">
			{#each props.habits as habit (habit.id)}
				<HabitDayRow
					{habit}
					completions={props.completions[habit.id] ?? []}
					dayKey={props.dayKey}
					onLongPress={() => openEdit(habit)}
				/>
			{/each}
		</div>
	</div>
</div>

{#if editingHabit}
	<HabitSheet habit={editingHabit} open={showSheet} onClose={closeSheet} />
{/if}

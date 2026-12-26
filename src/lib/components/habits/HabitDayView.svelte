<script lang="ts">
	import HabitDayRow from './HabitDayRow.svelte';
	import HabitSheet from './HabitSheet.svelte';
	import { isDueOn, isQuotaHabit } from '$lib/utils/habit-progress';
	import * as m from '$lib/paraglide/messages';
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

	// Habits due on the shown day + weekly-quota habits (always available);
	// the rest sit behind a collapsed "Not scheduled today" line for bonus logs.
	let scheduled = $derived(props.habits.filter((h) => isDueOn(h, props.dayKey) || isQuotaHabit(h)));
	let notScheduled = $derived(
		props.habits.filter((h) => !(isDueOn(h, props.dayKey) || isQuotaHabit(h)))
	);
	let showOff = $state(false);

	$effect(() => {
		// Reset the "not scheduled today" list when the shown day changes
		if (props.dayKey) showOff = false;
	});
</script>

<div class="h-full overflow-hidden">
	<div
		class="scrollbar-hide mx-auto h-full max-w-4xl overflow-y-scroll px-1 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-1 sm:px-4"
	>
		<div class="space-y-2">
			{#each scheduled as habit (habit.id)}
				<HabitDayRow
					{habit}
					completions={props.completions[habit.id] ?? []}
					dayKey={props.dayKey}
					onLongPress={() => openEdit(habit)}
				/>
			{/each}

			{#if notScheduled.length > 0}
				<div class="pt-1">
					<button
						type="button"
						onclick={() => (showOff = !showOff)}
						aria-expanded={showOff}
						class="flex min-h-11 w-full items-center justify-between rounded-xl px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
					>
						<span>{m.habit_not_scheduled_today({ count: notScheduled.length })}</span>
						<span class="text-base leading-none" aria-hidden="true">{showOff ? '−' : '+'}</span>
					</button>
					{#if showOff}
						<div class="mt-1 space-y-2">
							{#each notScheduled as habit (habit.id)}
								<HabitDayRow
									{habit}
									completions={props.completions[habit.id] ?? []}
									dayKey={props.dayKey}
									onLongPress={() => openEdit(habit)}
								/>
							{/each}
						</div>
					{/if}
				</div>
			{/if}
		</div>
	</div>
</div>

{#if editingHabit}
	<HabitSheet habit={editingHabit} open={showSheet} onClose={closeSheet} />
{/if}

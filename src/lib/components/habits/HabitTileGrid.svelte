<script lang="ts">
	import HabitArcTile from './HabitArcTile.svelte';
	import HabitSheet from './HabitSheet.svelte';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import type {
		HabitsRecord as Habit,
		HabitCompletionsRecord as HabitCompletion
	} from '$lib/types';
	import * as m from '$lib/paraglide/messages';

	const props: {
		habits: Habit[];
		completions: Record<string, HabitCompletion[]>;
		isLoading?: boolean;
	} = $props();

	// Long press (or right-click) on a tile opens the edit sheet for that habit.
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

	// Local-first, same rule as HabitList: the skeleton is only for a genuinely
	// empty cold load, and it waits a beat so a fast local read never flashes it.
	const SKELETON_DELAY_MS = 180;
	let showSkeleton = $state(false);
	let skeletonTimer: ReturnType<typeof setTimeout> | undefined;

	$effect(() => {
		const loading = props.isLoading;
		const hasData = props.habits.length > 0;
		clearTimeout(skeletonTimer);
		if (loading && !hasData) {
			skeletonTimer = setTimeout(() => (showSkeleton = true), SKELETON_DELAY_MS);
		} else {
			showSkeleton = false;
		}
		return () => clearTimeout(skeletonTimer);
	});
</script>

<div class="h-full overflow-hidden">
	<div
		class="scrollbar-hide mx-auto h-full max-w-4xl overflow-y-scroll px-1 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-2 sm:px-4"
	>
		{#if showSkeleton}
			<div
				class="grid grid-cols-4 justify-items-center gap-x-2 gap-y-5 sm:grid-cols-6 lg:grid-cols-8"
			>
				{#each Array(12) as _, i (i)}
					<div class="flex flex-col items-center gap-2">
						<Skeleton class="h-12 w-12 rounded-full" />
						<Skeleton class="h-2.5 w-10" />
					</div>
				{/each}
			</div>
		{:else if !props.isLoading && props.habits.length === 0}
			<div class="rounded-lg border border-border/50 bg-card p-8 text-center">
				<p class="mb-4 text-muted-foreground">{m.habits_no_habits_found()}</p>
			</div>
		{:else}
			<p class="pb-3 text-center text-xs text-muted-foreground">{m.habits_grid_hint()}</p>
			<div
				class="grid grid-cols-4 justify-items-center gap-x-2 gap-y-5 sm:grid-cols-6 lg:grid-cols-8"
			>
				{#each props.habits as habit (habit.id)}
					<div data-habit-tile-id={habit.id} class="flex justify-center">
						<HabitArcTile
							{habit}
							completions={props.completions[habit.id] ?? []}
							showLabel
							onLongPress={() => openEdit(habit)}
						/>
					</div>
				{/each}
			</div>
		{/if}
	</div>
</div>

{#if editingHabit}
	<HabitSheet habit={editingHabit} open={showSheet} onClose={closeSheet} />
{/if}

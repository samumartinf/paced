<script lang="ts">
	import HabitList from '$lib/components/habits/HabitList.svelte';
	import HabitDayBar from '$lib/components/habits/HabitDayBar.svelte';
	import HabitDayView from '$lib/components/habits/HabitDayView.svelte';
	import HabitWeekMatrix from '$lib/components/habits/HabitWeekMatrix.svelte';
	import NewHabitSheet from '$lib/components/habits/NewHabitSheet.svelte';
	import HabitCompletionsModal from '$lib/components/habits/HabitCompletionsModal.svelte';
	import { LayoutGrid, Layers, ListChecks } from '@lucide/svelte';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { CalendarDate, getLocalTimeZone, today } from '@internationalized/date';
	import { daysEndingOn } from '$lib/utils/habit-progress';
	import type {
		HabitsRecord as Habit,
		HabitCompletionsRecord as HabitCompletion
	} from '$lib/types';
	import {
		getHabits,
		getCompletions,
		getIsInitialLoading,
		habitsActions
	} from '$lib/stores/habits.svelte';
	import { getShowNewHabit, modalsActions } from '$lib/stores/modals.svelte';
	import { dockActions } from '$lib/stores/dock.svelte';
	import { onMount } from 'svelte';
	import * as m from '$lib/paraglide/messages';

	/** True while this pane is the visible one. */
	let { active = true }: { active?: boolean } = $props();

	// Day (one day, habit rows) · Week (habit × 7-day matrix) · Cards (the full habit cards).
	type HabitsView = 'day' | 'week' | 'cards';
	const VIEW_STORAGE_KEY = 'habits-view';
	// Values stored by the older List/Grid toggle
	const LEGACY_VIEW: Record<string, HabitsView> = { list: 'cards', grid: 'week' };
	let view = $state<HabitsView>('day');

	function setView(next: HabitsView) {
		view = next;
		try {
			localStorage.setItem(VIEW_STORAGE_KEY, next);
		} catch {
			/* private mode / storage disabled — the choice just won't persist */
		}
	}

	let views = $derived([
		{ id: 'day' as const, label: m.habits_view_day(), icon: ListChecks },
		{ id: 'week' as const, label: m.habits_view_week(), icon: LayoutGrid },
		{ id: 'cards' as const, label: m.habits_view_cards(), icon: Layers }
	]);

	// Selected day for the day + week views. The week window is the 7 days ending on it.
	let selectedDate = $state<CalendarDate>(today(getLocalTimeZone()));
	let selectedKey = $derived(
		`${selectedDate.year}-${String(selectedDate.month).padStart(2, '0')}-${String(selectedDate.day).padStart(2, '0')}`
	);
	let days = $derived(daysEndingOn(selectedKey, 7));

	function selectDay(key: string) {
		const [y, mo, d] = key.split('-').map(Number);
		if (!y || !mo || !d) return;
		selectedDate = new CalendarDate(y, mo, d);
	}

	let showCompletionsModal = $state(false);
	let selectedHabit = $state<Habit | null>(null);
	let selectedCompletions = $state<HabitCompletion[]>([]);
	let selectedModalDate = $state<Date | null>(null);
	let showNewHabitSheet = $derived(getShowNewHabit());

	onMount(async () => {
		try {
			const stored = localStorage.getItem(VIEW_STORAGE_KEY);
			if (stored === 'day' || stored === 'week' || stored === 'cards') view = stored;
			else if (stored && LEGACY_VIEW[stored]) view = LEGACY_VIEW[stored];
		} catch {
			/* ignore */
		}
		try {
			await habitsActions.fetchAll();
		} catch (err) {
			console.error('Failed to fetch habits:', err);
		}
	});

	let habits = $derived(getHabits());
	let completions = $derived(getCompletions());
	let isLoading = $derived(getIsInitialLoading());
	// Archived habits still live in the cards view but not in a day's rows
	let activeHabits = $derived(habits.filter((h) => !h.archived));

	// Local-first, same rule as HabitList: skeleton only on an empty cold load, after a beat.
	const SKELETON_DELAY_MS = 180;
	let showSkeleton = $state(false);
	let skeletonTimer: ReturnType<typeof setTimeout> | undefined;

	$effect(() => {
		const loading = isLoading;
		const hasData = habits.length > 0;
		clearTimeout(skeletonTimer);
		if (loading && !hasData) {
			skeletonTimer = setTimeout(() => (showSkeleton = true), SKELETON_DELAY_MS);
		} else {
			showSkeleton = false;
		}
		return () => clearTimeout(skeletonTimer);
	});

	// The dock's plus creates a habit on this screen.
	$effect(() => {
		if (!active) return;
		dockActions.setPlus({
			action: () => modalsActions.openNewHabit(),
			label: m.habits_new_habit()
		});
		return () => dockActions.setPlus(null);
	});

	function handleOpenCompletionsModal(
		event: CustomEvent<{ habit: Habit; completions: HabitCompletion[]; date?: Date }>
	) {
		selectedHabit = event.detail.habit;
		selectedCompletions = event.detail.completions;
		selectedModalDate = event.detail.date ?? null;
		// Mount the modal closed, then open it on the next frame: Svelte only
		// plays in:/out: transitions on a block that changes state, not on the
		// initial render of a freshly mounted component.
		showCompletionsModal = false;
		requestAnimationFrame(() => (showCompletionsModal = true));
	}

	function handleCloseCompletionsModal() {
		showCompletionsModal = false;
		selectedHabit = null;
		selectedCompletions = [];
	}
</script>

<div class="container mx-auto flex h-full max-w-3xl flex-col overflow-hidden px-4 pt-3 sm:px-6">
	<div class="flex shrink-0 items-center justify-end pb-1">
		<div
			class="inline-flex items-center gap-0.5 rounded-xl border border-border bg-muted/60 p-0.5"
			role="group"
			aria-label={m.habits_view_group()}
		>
			{#each views as v (v.id)}
				<button
					type="button"
					aria-label={v.label}
					aria-pressed={view === v.id}
					title={v.label}
					onclick={() => setView(v.id)}
					class="inline-flex h-11 w-11 items-center justify-center rounded-[10px] transition-colors {view ===
					v.id
						? 'bg-background text-foreground shadow-sm'
						: 'text-muted-foreground hover:text-foreground'}"
				>
					<v.icon size={18} />
				</button>
			{/each}
		</div>
	</div>

	<div class="min-h-0 flex-1">
		{#if view === 'cards'}
			<!-- Habit cards (full tracker) -->
			<HabitList
				{habits}
				{completions}
				{isLoading}
				onopenCompletionsModal={handleOpenCompletionsModal}
			/>
		{:else}
			<div class="flex h-full min-h-0 flex-col">
				<div class="shrink-0 pb-2">
					<HabitDayBar {selectedKey} {days} showStrip={view === 'day'} onselect={selectDay} />
				</div>

				<div class="min-h-0 flex-1">
					{#if showSkeleton}
						<div class="space-y-2 pt-1">
							{#each Array(5) as _, i (i)}
								<div
									class="flex items-center gap-3 rounded-xl border border-zinc-200 bg-white px-3 py-3 dark:border-zinc-700 dark:bg-zinc-900"
								>
									<Skeleton class="h-9 w-9 rounded-lg" />
									<div class="flex-1 space-y-1.5">
										<Skeleton class="h-3.5 w-28" />
										<Skeleton class="h-3 w-10" />
									</div>
									<Skeleton class="h-9 w-9 rounded-full" />
								</div>
							{/each}
						</div>
					{:else if !isLoading && activeHabits.length === 0}
						<div class="rounded-lg border border-border/50 bg-card p-8 text-center">
							<p class="mb-4 text-muted-foreground">{m.habits_no_habits_found()}</p>
						</div>
					{:else if view === 'day'}
						<!-- One day: a row per habit with its progress for that day -->
						<HabitDayView habits={activeHabits} {completions} dayKey={selectedKey} />
					{:else}
						<!-- Week: one habit per row, 7-day completion matrix ending on the selected day -->
						<HabitWeekMatrix
							habits={activeHabits}
							{completions}
							{days}
							{selectedKey}
							onselectday={selectDay}
						/>
					{/if}
				</div>
			</div>
		{/if}
	</div>
</div>

{#if active}
	<!-- New Habit Sheet -->
	<NewHabitSheet open={showNewHabitSheet} onClose={() => modalsActions.closeNewHabit()} />

	<!-- Completions Modal -->
	{#if selectedHabit}
		<HabitCompletionsModal
			habit={selectedHabit}
			habitCompletions={selectedCompletions}
			open={showCompletionsModal}
			initialDate={selectedModalDate}
			onClose={handleCloseCompletionsModal}
		/>
	{/if}
{/if}

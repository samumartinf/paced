<script lang="ts">
	import HabitList from '$lib/components/habits/HabitList.svelte';
	import HabitTileGrid from '$lib/components/habits/HabitTileGrid.svelte';
	import NewHabitSheet from '$lib/components/habits/NewHabitSheet.svelte';
	import { LayoutGrid, List } from '@lucide/svelte';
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
	import HabitCompletionsModal from '$lib/components/habits/HabitCompletionsModal.svelte';
	import * as m from '$lib/paraglide/messages';

	/** True while this pane is the visible one. */
	let { active = true }: { active?: boolean } = $props();

	// List (cards with the tracker grid) or Grid (condensed arc tiles).
	type HabitsView = 'list' | 'grid';
	const VIEW_STORAGE_KEY = 'habits-view';
	let view = $state<HabitsView>('list');

	function setView(next: HabitsView) {
		view = next;
		try {
			localStorage.setItem(VIEW_STORAGE_KEY, next);
		} catch {
			/* private mode / storage disabled — the choice just won't persist */
		}
	}

	let showCompletionsModal = $state(false);
	let selectedHabit = $state<Habit | null>(null);
	let selectedCompletions = $state<HabitCompletion[]>([]);
	let selectedDate = $state<Date | null>(null);
	let showNewHabitSheet = $derived(getShowNewHabit());

	onMount(async () => {
		try {
			const stored = localStorage.getItem(VIEW_STORAGE_KEY);
			if (stored === 'list' || stored === 'grid') view = stored;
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
		selectedDate = event.detail.date ?? null;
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
			<button
				type="button"
				aria-label={m.list_name_selector()}
				aria-pressed={view === 'list'}
				title={m.list_name_selector()}
				onclick={() => setView('list')}
				class="inline-flex h-11 w-11 items-center justify-center rounded-[10px] transition-colors {view ===
				'list'
					? 'bg-background text-foreground shadow-sm'
					: 'text-muted-foreground hover:text-foreground'}"
			>
				<List size={18} />
			</button>
			<button
				type="button"
				aria-label={m.grid_name_selector()}
				aria-pressed={view === 'grid'}
				title={m.grid_name_selector()}
				onclick={() => setView('grid')}
				class="inline-flex h-11 w-11 items-center justify-center rounded-[10px] transition-colors {view ===
				'grid'
					? 'bg-background text-foreground shadow-sm'
					: 'text-muted-foreground hover:text-foreground'}"
			>
				<LayoutGrid size={18} />
			</button>
		</div>
	</div>

	<div class="min-h-0 flex-1">
		{#if view === 'grid'}
			<!-- Condensed arc-tile grid -->
			<HabitTileGrid {habits} {completions} {isLoading} />
		{:else}
			<!-- Habit list -->
			<HabitList
				{habits}
				{completions}
				{isLoading}
				onopenCompletionsModal={handleOpenCompletionsModal}
			/>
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
			initialDate={selectedDate}
			onClose={handleCloseCompletionsModal}
		/>
	{/if}
{/if}

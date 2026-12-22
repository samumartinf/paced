<script lang="ts">
	import HabitList from '$lib/components/habits/HabitList.svelte';
	import NewHabitSheet from '$lib/components/habits/NewHabitSheet.svelte';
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

	let showCompletionsModal = $state(false);
	let selectedHabit = $state<Habit | null>(null);
	let selectedCompletions = $state<HabitCompletion[]>([]);
	let selectedDate = $state<Date | null>(null);
	let showNewHabitSheet = $derived(getShowNewHabit());

	onMount(async () => {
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

	function handleSaveNewHabit(habitData: Habit) {
		habitsActions.createHabit(habitData);
		modalsActions.closeNewHabit();
	}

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

<div class="container mx-auto flex h-full max-w-3xl flex-col overflow-hidden px-4 pt-4 sm:px-6">
	<!-- Habit list -->
	<HabitList
		{habits}
		{completions}
		{isLoading}
		onopenCompletionsModal={handleOpenCompletionsModal}
	/>
</div>

{#if active}
	<!-- New Habit Sheet -->
	<NewHabitSheet
		open={showNewHabitSheet}
		onClose={() => modalsActions.closeNewHabit()}
		onSave={handleSaveNewHabit}
	/>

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

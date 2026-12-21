<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import HabitList from '$lib/components/habits/HabitList.svelte';
	import { Plus } from '@lucide/svelte';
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
	import { onMount } from 'svelte';
	import { fly } from 'svelte/transition';
	import { isAndroid } from '$lib/stores/tauri.svelte';
	import HabitCompletionsModal from '$lib/components/habits/HabitCompletionsModal.svelte';
	import * as m from '$lib/paraglide/messages';

	let showNewHabitSheet = $state(false);
	let showCompletionsModal = $state(false);
	let selectedHabit = $state<Habit | null>(null);
	let selectedCompletions = $state<HabitCompletion[]>([]);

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

	function handleSaveNewHabit(habitData: Habit) {
		habitsActions.createHabit(habitData);
		showNewHabitSheet = false;
	}

	function handleOpenCompletionsModal(
		event: CustomEvent<{ habit: Habit; completions: HabitCompletion[] }>
	) {
		selectedHabit = event.detail.habit;
		selectedCompletions = event.detail.completions;
		showCompletionsModal = true;
	}

	function handleCloseCompletionsModal() {
		showCompletionsModal = false;
		selectedHabit = null;
		selectedCompletions = [];
	}
</script>

<svelte:head>
	<title>{m.dashboard_page_title()}</title>
	<meta name="description" content={m.dashboard_page_description()} />
</svelte:head>

<div
	class="container mx-auto flex h-full max-w-3xl flex-col gap-4 overflow-y-auto px-4 pb-20 pt-4 sm:px-6"
>
	<!-- Header -->
	<div class="flex items-center justify-between">
		<div>
			<h1 class="text-xl font-semibold text-zinc-900 dark:text-zinc-100">Habits</h1>
			{#if !isLoading}
				<p class="text-sm text-zinc-500 dark:text-zinc-400">
					{habits.length} habit{habits.length !== 1 ? 's' : ''}
				</p>
			{/if}
		</div>
		<Button onclick={() => (showNewHabitSheet = true)} size="sm" class="gap-1.5">
			<Plus size={16} /> New Habit
		</Button>
	</div>

	<!-- Habit list -->
	<HabitList
		{habits}
		{completions}
		{isLoading}
		onopenCompletionsModal={handleOpenCompletionsModal}
	/>
</div>

<!-- FAB -->
{#if !isAndroid()}
	<div
		class="fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom))] right-6 z-40"
		in:fly={{ y: 20, duration: 300, delay: 200 }}
	>
		<Button
			onclick={() => (showNewHabitSheet = true)}
			size="icon"
			class="group h-12 w-12 rounded-full shadow-lg transition-all duration-300 ease-in-out hover:scale-110 hover:bg-primary/90 hover:shadow-xl active:scale-95 sm:h-14 sm:w-14"
		>
			<Plus size={24} class="transition-transform duration-300 ease-in-out group-hover:rotate-90" />
		</Button>
	</div>
{/if}

{#if isAndroid()}
	<div
		class="fixed bottom-[calc(4rem+env(safe-area-inset-bottom))] right-6 z-40 lg:hidden"
		in:fly={{ y: 20, duration: 300, delay: 200 }}
	>
		<Button
			onclick={() => (showNewHabitSheet = true)}
			size="icon"
			class="group h-12 w-12 rounded-full shadow-lg transition-all duration-300 ease-in-out hover:scale-110 hover:bg-primary/90 hover:shadow-xl active:scale-95 sm:h-14 sm:w-14"
		>
			<Plus size={24} class="transition-transform duration-300 ease-in-out group-hover:rotate-90" />
		</Button>
	</div>
{/if}

<!-- New Habit Sheet -->
<NewHabitSheet
	open={showNewHabitSheet}
	onClose={() => (showNewHabitSheet = false)}
	onSave={handleSaveNewHabit}
/>

<!-- Completions Modal -->
{#if selectedHabit}
	<HabitCompletionsModal
		habit={selectedHabit}
		habitCompletions={selectedCompletions}
		open={showCompletionsModal}
		onClose={handleCloseCompletionsModal}
	/>
{/if}

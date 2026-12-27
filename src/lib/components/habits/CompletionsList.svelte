<script lang="ts">
	import { getCompletions, getHabits, getIsLoading } from '$lib/stores/habits.svelte';
	import { formatDate, formatTime, formatRelativeTime } from '$lib/utils/date-utils';
	import { Button } from '$lib/components/ui/button';
	import { Trash2, Calendar, Clock } from '@lucide/svelte';
	import { habitsActions } from '$lib/stores/habits.svelte';
	import type {
		HabitsRecord as Habit,
		HabitCompletionsResponse as HabitCompletion
	} from '$lib/types';
	import { Badge } from '$lib/components/ui/badge';
	import { getColorWithBrightness } from '$lib/utils/utils';
	import { HabitsColorOptions } from '$lib/types';
	import { onMount } from 'svelte';
	import * as Table from '$lib/components/ui/table/index.js';

	// Props
	const props: {
		habitId?: string; // Optional: show completions for a specific habit only
		limit?: number; // Optional: limit the number of completions shown
		showActions?: boolean; // Optional: show delete buttons
	} = $props();

	// State
	let error = $state<string | null>(null);

	// Get data from stores
	let allHabits = $derived(getHabits());
	let allCompletionsMap = $derived(getCompletions());
	let isLoading = $derived(getIsLoading());

	// Get habit by ID for use in components
	function getHabitById(habitId: string): Habit | undefined {
		return allHabits.find((h) => h.id === habitId);
	}

	type EnrichedCompletion = HabitCompletion & {
		habitName: string;
		habitColor: HabitsColorOptions;
	};

	function processCompletions(): EnrichedCompletion[] {
		if (!allCompletionsMap) return [];

		if (props.habitId) {
			// For specific habit tab
			const habit = getHabitById(props.habitId);
			if (!habit) return [];

			const completions = (allCompletionsMap[props.habitId] || []) as HabitCompletion[];
			return completions
				.map((completion) => ({
					...completion,
					habitName: habit.name,
					habitColor: habit.color
				}))
				.sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());
		} else {
			// For "all" tab
			const allCompletions: EnrichedCompletion[] = [];

			// enrich completions with habit name and color
			Object.entries(allCompletionsMap).forEach(([habitId, completions]) => {
				const habit = getHabitById(habitId);
				if (habit) {
					(completions as HabitCompletion[]).forEach((completion) => {
						allCompletions.push({
							...completion,
							habitName: habit.name,
							habitColor: habit.color
						});
					});
				}
			});

			// Sort by most recent first
			const sorted = allCompletions.sort(
				(a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
			);

			return props.limit ? sorted.slice(0, props.limit) : sorted;
		}
	}

	let habitCompletions = $derived(processCompletions());

	// Delete a completion
	async function deleteCompletion(completion: HabitCompletion, habitId: string) {
		try {
			await habitsActions.deleteCompletion(habitId, completion.id);
		} catch (error) {
			console.error('Failed to delete completion:', error);
		}
	}

	onMount(async () => {
		try {
			// Only fetch if we don't have data yet
			if (!allCompletionsMap || Object.keys(allCompletionsMap).length === 0) {
				await habitsActions.fetchAll();
			}
		} catch (err) {
			error = err as string;
			console.error('Error fetching habits data:', err);
		}
	});
</script>

<div class="w-full">
	{#if isLoading && !allCompletionsMap}
		<div class="p-6 text-center">
			<div
				class="inline-block h-8 w-8 animate-spin rounded-full border-4 border-zinc-500 border-t-zinc-300"
			></div>
			<p class="mt-2 text-muted-foreground">Loading completions...</p>
		</div>
	{:else if error}
		<div class="rounded-md border border-red-900/50 bg-red-950/30 p-4 text-center text-red-300">
			Error loading completions: {error}
		</div>
	{:else if !habitCompletions || habitCompletions.length === 0}
		<div class="rounded-md bg-zinc-800 p-6 text-center text-zinc-400">No completions found</div>
	{:else}
		<div class="overflow-hidden rounded-md border border-zinc-800">
			<Table.Root>
				<Table.Header>
					<Table.Row>
						{#if !props.habitId}
							<Table.Head>Habit</Table.Head>
						{/if}
						<Table.Head>Date</Table.Head>
						<Table.Head>Time</Table.Head>
						<Table.Head>Completed</Table.Head>
						{#if props.showActions !== false}
							<Table.Head class="w-[60px]">Actions</Table.Head>
						{/if}
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each habitCompletions as completion}
						<Table.Row>
							{#if !props.habitId}
								<Table.Cell>
									<Badge
										style="background-color: {getColorWithBrightness(
											completion.habitColor || '#000000',
											9
										)};"
										class="px-2 py-1"
									>
										{completion.habitName}
									</Badge>
								</Table.Cell>
							{/if}
							<Table.Cell>
								<div class="flex items-center gap-2">
									<Calendar class="h-4 w-4 text-zinc-500" />
									<span>{formatDate(new Date(completion.localDate))}</span>
								</div>
							</Table.Cell>
							<Table.Cell>
								<div class="flex items-center gap-2">
									<Clock class="h-4 w-4 text-zinc-500" />
									<span>{formatTime(new Date(completion.completedAt))}</span>
								</div>
							</Table.Cell>
							<Table.Cell>
								{formatRelativeTime(new Date(completion.completedAt))}
							</Table.Cell>
							{#if props.showActions !== false}
								<Table.Cell>
									<Button
										variant="ghost"
										size="icon"
										class="h-8 w-8 text-muted-foreground hover:bg-red-950/20 hover:text-red-400"
										onclick={() =>
											deleteCompletion(completion, props.habitId || completion.habitId)}
									>
										<Trash2 class="h-4 w-4" />
									</Button>
								</Table.Cell>
							{/if}
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>
		</div>
	{/if}
</div>

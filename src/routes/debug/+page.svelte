<script lang="ts">
	import { getLocalTimeZone, today } from '@internationalized/date';
	import HabitCompletionCalendar from '$lib/components/habits/HabitCompletionCalendar.svelte';
	import {
		habitsActions,
		getCompletions,
		getHabits,
		getIsInitialLoading
	} from '$lib/stores/habits.svelte';

	habitsActions.fetchAll();
	let habits = $derived(getHabits());
	let completions = $derived(getCompletions());
	let isLoading = $derived(getIsInitialLoading());
	let value = $state(today(getLocalTimeZone()));

	// Get first available habit for demo purposes
	const selectedHabit = $derived(habits[0]);
	// Filter completions for the selected habit
	const habitCompletions = $derived(selectedHabit ? completions[selectedHabit.id] : []);

	// Filter completions for the selected date
	const selectedDateCompletions = $derived(() => {
		if (!value || !selectedHabit || !habitCompletions) return [];

		const dateString = `${value.year}-${String(value.month).padStart(2, '0')}-${String(value.day).padStart(2, '0')}`;
		return habitCompletions.filter((completion: any) => {
			if (!completion.localDate) return false;

			// Use the same approach as other components to avoid timezone issues
			const completionDate = new Date(completion.localDate);
			const completionDateString = `${completionDate.getFullYear()}-${String(completionDate.getMonth() + 1).padStart(2, '0')}-${String(completionDate.getDate()).padStart(2, '0')}`;

			return completionDateString === dateString;
		});
	});
</script>

<div class="flex h-screen flex-col items-center justify-center p-8">
	{#if isLoading}
		<div class="flex items-center justify-center">
			<div class="text-lg">Loading habits...</div>
		</div>
	{:else if selectedHabit}
		<div class="max-w-md space-y-4">
			<div class="text-center">
				<h1 class="text-2xl font-bold">Habit Calendar</h1>
				<p class="text-muted-foreground">Viewing: {selectedHabit.name}</p>
				<p class="text-sm text-muted-foreground">{habitCompletions.length} completions</p>
			</div>

			<HabitCompletionCalendar
				habit={selectedHabit}
				completions={habitCompletions}
				bind:value
				class="rounded-lg border"
			/>

			<div class="text-center text-sm text-muted-foreground">
				Dots represent habit completions. Multiple dots = multiple completions that day.
			</div>

			{#if value}
				{@const selectedCompletions = selectedDateCompletions()}
				<div class="mt-4 rounded-lg border bg-muted/50 p-4">
					<h3 class="mb-2 font-semibold">
						Selected Date: {value.year}-{String(value.month).padStart(2, '0')}-{String(
							value.day
						).padStart(2, '0')}
					</h3>
					{#if selectedCompletions.length > 0}
						<p class="mb-2 text-sm">
							{selectedCompletions.length} completion{selectedCompletions.length === 1 ? '' : 's'} on
							this date:
						</p>
						<ul class="space-y-1">
							{#each selectedCompletions as completion}
								<li class="rounded border bg-background p-2 text-sm">
									<div class="font-medium">Count: {completion.completionCount || 1}</div>
									<div class="text-xs text-muted-foreground">
										Completed: {new Date(completion.completedAt).toLocaleString()}
									</div>
								</li>
							{/each}
						</ul>
					{:else}
						<p class="text-sm text-muted-foreground">No completions logged for this date.</p>
					{/if}
				</div>
			{/if}
		</div>
	{:else}
		<div class="text-center">
			<div class="text-lg">No habits found</div>
			<p class="text-muted-foreground">Create some habits first to see the calendar view.</p>
		</div>
	{/if}
</div>

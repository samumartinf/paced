<script lang="ts">
	import * as Sheet from '$lib/components/ui/sheet';
	import { Button } from '$lib/components/ui/button';
	import type {
		HabitsRecord as Habit,
		HabitCompletionsRecord as HabitCompletion
	} from '$lib/types';
	import * as Dialog from '$lib/components/ui/dialog/index.js';
	import HabitForm from './HabitForm.svelte';
	import { habitsActions } from '$lib/stores/habits.svelte';
	import HabitCompletionCalendar from './HabitCompletionCalendar.svelte';
	import * as Tabs from '$lib/components/ui/tabs/index.js';
	import HabitIcon from './HabitIcon.svelte';
	import { ListChecks, Settings, Trash2 } from '@lucide/svelte';
	import { today, getLocalTimeZone } from '@internationalized/date';
	import * as m from '$lib/paraglide/messages';
	// Props
	const props = $props<{
		habit: Habit;
		habitCompletions: HabitCompletion[];
		open: boolean;
		onClose: () => void;
	}>();

	// State
	let habit = $derived(props.habit);
	let selectedDate = $state(today(getLocalTimeZone()));
	// let habitCompletions = $state<HabitCompletion[]>(props.habitCompletions);
	let isLoading = $state(false);
	let error = $state<string | null>(null);
	let showEditForm = $state(false);
	let showDeleteConfirm = $state(false);
	let deleteLoading = $state(false);
	let activeTab = $state('settings');

	// Handle sheet closing
	function handleSheetClose() {
		props.onClose();
	}

	// Filter completions for the selected date
	const selectedDateCompletions = $derived(() => {
		if (!selectedDate || !props.habitCompletions) return [];

		const dateString = `${selectedDate.year}-${String(selectedDate.month).padStart(2, '0')}-${String(selectedDate.day).padStart(2, '0')}`;
		return props.habitCompletions.filter((completion: any) => {
			if (!completion.localDate) return false;

			// Use the same approach as the modal to avoid timezone issues
			const completionDate = new Date(completion.localDate);
			const completionDateString = `${completionDate.getFullYear()}-${String(completionDate.getMonth() + 1).padStart(2, '0')}-${String(completionDate.getDate()).padStart(2, '0')}`;

			return completionDateString === dateString;
		});
	});

	// Handle edit form submission
	async function handleSaveHabit(habitData: Habit) {
		if (!habit) return;

		try {
			isLoading = true;

			// Prepare data for the update
			const updateData: Habit = {
				...habit,
				name: habitData.name,
				description: habitData.description || null,
				icon: habitData.icon,
				color: habitData.color,
				dailyCompletionGoal: habitData.dailyCompletionGoal || 1,
				weeklyCompletionGoal: habitData.weeklyCompletionGoal || 5
			};

			// Update the habit
			habitsActions.updateHabit(updateData);

			showEditForm = false;
		} catch (err) {
			console.error('Error updating habit:', err);
			error = `Failed to update habit: ${err}`;
		} finally {
			isLoading = false;
			handleSheetClose();
		}
	}

	// Reset UI state when sheet is closed
	$effect(() => {
		if (!props.open) {
			showEditForm = false;
			showDeleteConfirm = false;
		}
	});

	// Handle habit deletion
	async function handleDeleteHabit() {
		if (!habit) return;

		try {
			deleteLoading = true;
			habitsActions.deleteHabit(habit.id);
			showDeleteConfirm = false;
			handleSheetClose();
		} catch (err) {
			console.error('Error deleting habit:', err);
			error = `Failed to delete habit: ${err}`;
		} finally {
			deleteLoading = false;
		}
	}
</script>

<!-- Main Sheet Component -->
<Sheet.Root open={props.open} onOpenChange={handleSheetClose}>
	<Sheet.Content
		class="flex h-full w-full flex-col overflow-hidden border-none px-0 pt-10 sm:w-full md:w-[500px] lg:w-[600px] xl:w-[700px]"
		side="right"
	>
		<div class="scrollbar-hide flex h-full flex-col overflow-y-auto">
			{#if isLoading && !habit}
				<!-- Loading State -->
				<div class="flex h-full flex-col items-center justify-center p-6">
					<div
						class="mb-4 h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"
					></div>
					<p class="text-sm text-muted-foreground">{m.habits_loading_details()}</p>
				</div>
			{:else if error && !habit}
				<!-- Error State -->
				<Sheet.Header class="border-b border-border/50 px-6 pb-4 pt-6">
					<Sheet.Title class="text-xl font-semibold text-destructive"
						>{m.habits_error_title()}</Sheet.Title
					>
					<Sheet.Description class="text-sm text-muted-foreground">
						{m.habits_error_load_details()}
					</Sheet.Description>
				</Sheet.Header>
				<div class="flex-1 p-6">
					<div
						class="rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive"
					>
						<strong>Error:</strong>
						{error}
					</div>
				</div>
				<div class="px-6 pb-6">
					<Button variant="outline" class="w-full" onclick={handleSheetClose}
						>{m.habits_close()}</Button
					>
				</div>
			{:else if habit}
				<!-- Habit Detail Header -->
				<Sheet.Header class="border-b border-border/50 px-6 pb-4 pt-6">
					<div class="relative flex items-center">
						<div
							class="flex items-center justify-center rounded-full p-2.5 shadow-sm"
							style="background-color: {habit.color}20; border: 1px solid {habit.color}30;"
						>
							<HabitIcon icon={habit.icon} size="sm" className="h-6 w-6" />
						</div>
						<div class="absolute inset-0 flex flex-col items-center justify-center text-center">
							<Sheet.Title class="text-xl font-semibold text-foreground">{habit.name}</Sheet.Title>
							<Sheet.Description class="text-sm text-muted-foreground">
								{habit.description || m.habits_no_description()}
							</Sheet.Description>
						</div>
					</div>
				</Sheet.Header>

				<!-- Tabs for navigation -->
				<div class="flex flex-1 flex-col">
					<Tabs.Root value={activeTab} class="flex h-full flex-col">
						<Tabs.List class="mx-6 mb-0 mt-4 grid w-auto grid-cols-2 rounded-lg bg-muted/50 p-1">
							<Tabs.Trigger
								value="completions"
								class="flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-all data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"
								onclick={() => (activeTab = 'completions')}
							>
								<ListChecks class="h-4 w-4" />
								<span>{m.habits_completions_tab()}</span>
							</Tabs.Trigger>
							<Tabs.Trigger
								value="settings"
								class="flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-all data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"
								onclick={() => (activeTab = 'settings')}
							>
								<Settings class="h-4 w-4" />
								<span>{m.habits_settings_tab()}</span>
							</Tabs.Trigger>
						</Tabs.List>

						<!-- Completions Tab -->
						<Tabs.Content value="completions" class="flex-1 px-6 py-6">
							<div class="space-y-4">
								<h3 class="text-lg font-semibold text-foreground">
									{m.habits_completion_history()}
								</h3>
								<HabitCompletionCalendar
									{habit}
									completions={props.habitCompletions}
									bind:value={selectedDate}
								/>
								{#if selectedDate}
									{@const selectedCompletions = selectedDateCompletions()}
									<div class="mt-4 rounded-lg border bg-muted/50 p-4">
										<h3 class="mb-2 font-semibold">
											{m.habits_selected_date()}: {selectedDate.year}-{String(
												selectedDate.month
											).padStart(2, '0')}-{String(selectedDate.day).padStart(2, '0')}
										</h3>
										{#if selectedCompletions.length > 0}
											<p class="mb-2 text-sm">
												{m.habits_completions_count({ count: selectedCompletions.length })}
											</p>
											<ul class="space-y-1">
												{#each selectedCompletions as completion}
													<li class="rounded border bg-background p-2 text-sm">
														<div class="font-medium">
															{m.habits_completion_count({
																count: completion.completionCount || 1
															})}
														</div>
														<div class="text-xs text-muted-foreground">
															{m.habits_completed_at({
																datetime: new Date(completion.completedAt).toLocaleString()
															})}
														</div>
													</li>
												{/each}
											</ul>
										{:else}
											<p class="text-sm text-muted-foreground">
												{m.habits_no_completions()}
											</p>
										{/if}
									</div>
								{/if}
							</div>
						</Tabs.Content>

						<!-- Settings Tab -->
						<Tabs.Content value="settings" class="flex-1 px-6 py-6">
							<div class="space-y-6">
								<HabitForm habitData={habit} onClose={handleSheetClose} onSave={handleSaveHabit} />

								<!-- Delete Section -->
								<div class="border-t border-border/50 pt-4">
									<div class="space-y-3">
										<h4 class="text-sm font-medium text-foreground">{m.habits_danger_zone()}</h4>
										<p class="text-xs text-muted-foreground">
											{m.habits_delete_warning()}
										</p>
										<Button
											variant="destructive"
											size="sm"
											class="w-full"
											onclick={() => (showDeleteConfirm = true)}
										>
											<Trash2 class="mr-2 h-4 w-4" />
											{m.habits_delete_habit()}
										</Button>
									</div>
								</div>
							</div>
						</Tabs.Content>
					</Tabs.Root>
				</div>

				{#if error}
					<div
						class="mx-6 mb-6 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive"
					>
						<strong>Error:</strong>
						{error}
					</div>
				{/if}
			{:else}
				<!-- Fallback empty state -->
				<div class="flex h-full flex-col items-center justify-center p-6">
					<div
						class="mb-4 h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"
					></div>
					<p class="text-sm text-muted-foreground">{m.habits_loading_data()}</p>
				</div>
			{/if}
		</div>
	</Sheet.Content>
</Sheet.Root>

<!-- Delete Confirmation Dialog -->
<Dialog.Root open={showDeleteConfirm}>
	<Dialog.Portal>
		<Dialog.Overlay />
		<Dialog.Content class="rounded-xl sm:max-w-[425px]">
			<Dialog.Header class="space-y-3">
				<Dialog.Title class="text-lg font-semibold text-foreground"
					>{m.habits_confirm_deletion()}</Dialog.Title
				>
				<Dialog.Description class="text-sm text-muted-foreground">
					{m.habits_delete_confirmation({ name: habit?.name || '' })}
				</Dialog.Description>
			</Dialog.Header>

			<div class="my-6 rounded-lg border border-destructive/20 bg-destructive/10 p-4">
				<p class="text-sm text-destructive">
					<strong>{m.habits_delete_data_warning()}</strong>
				</p>
			</div>

			{#if error}
				<div
					class="mb-4 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive"
				>
					<strong>Error:</strong>
					{error}
				</div>
			{/if}

			<Dialog.Footer class="flex gap-3">
				<Button variant="outline" class="flex-1" onclick={() => (showDeleteConfirm = false)}>
					{m.habits_cancel()}
				</Button>
				<Button
					variant="destructive"
					class="flex-1"
					onclick={handleDeleteHabit}
					disabled={deleteLoading}
				>
					{#if deleteLoading}
						<div
							class="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
						></div>
					{/if}
					{m.habits_delete()}
				</Button>
			</Dialog.Footer>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>

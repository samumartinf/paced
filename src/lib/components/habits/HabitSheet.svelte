<script lang="ts">
	import * as Sheet from '$lib/components/ui/sheet';
	import { Button } from '$lib/components/ui/button';
	import type { HabitsRecord as Habit } from '$lib/types';
	import * as Dialog from '$lib/components/ui/dialog/index.js';
	import HabitForm from './HabitForm.svelte';
	import { habitsActions } from '$lib/stores/habits.svelte';
	import HabitIcon from './HabitIcon.svelte';
	import { Trash2 } from '@lucide/svelte';
	import * as m from '$lib/paraglide/messages';

	// Props
	const props: {
		habit: Habit;
		open: boolean;
		onClose: () => void;
	} = $props();

	// State
	let habit = $derived(props.habit);
	let isLoading = $state(false);
	let error = $state<string | null>(null);
	let showEditForm = $state(false);
	let showDeleteConfirm = $state(false);
	let deleteLoading = $state(false);

	// Handle sheet closing
	function handleSheetClose() {
		props.onClose();
	}

	// Handle edit form submission
	async function handleSaveHabit(habitData: Habit) {
		if (!habit) return;

		try {
			isLoading = true;

			// Prepare data for the update
			const updateData: Habit = {
				...habit,
				name: habitData.name,
				description: habitData.description || '',
				icon: habitData.icon,
				color: habitData.color,
				dailyCompletionGoal: habitData.dailyCompletionGoal || 1,
				weeklyCompletionGoal: habitData.weeklyCompletionGoal || 5,
				schedule: habitData.schedule ?? null,
				reminderEnabled: habitData.reminderEnabled ?? false,
				reminderTime: habitData.reminderTime,
				reminderTimezone: habitData.reminderTimezone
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
		onOpenAutoFocus={(event) => event.preventDefault()}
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
					<div class="flex items-center gap-3">
						<div
							class="flex h-11 w-11 flex-none items-center justify-center rounded-full shadow-sm"
							style="background-color: {habit.color}20; border: 1px solid {habit.color}30;"
						>
							<HabitIcon icon={habit.icon} size="sm" className="h-6 w-6" />
						</div>
						<div class="min-w-0 flex-1">
							<Sheet.Title class="truncate text-xl font-semibold text-foreground"
								>{habit.name}</Sheet.Title
							>
							<Sheet.Description class="line-clamp-3 break-words text-sm text-muted-foreground">
								{habit.description || m.habits_no_description()}
							</Sheet.Description>
						</div>
					</div>
				</Sheet.Header>

				<div class="flex-1 px-6 py-6">
					<div class="space-y-6">
						<HabitForm habitData={habit} onSave={handleSaveHabit} />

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

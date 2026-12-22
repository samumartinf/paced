<script lang="ts">
	import * as Sheet from '$lib/components/ui/sheet';
	import { Plus } from '@lucide/svelte';
	import HabitForm from './HabitForm.svelte';
	import type { HabitsRecord as Habit } from '$lib/types';
	import { habitsActions } from '$lib/stores/habits.svelte';
	import * as m from '$lib/paraglide/messages';
	import { toPocketBaseDate } from '$lib/utils/utils';

	// Props
	const props = $props<{
		open: boolean;
		onClose: () => void;
		onSave: (habitData: Habit) => void;
	}>();

	// State
	let isLoading = $state(false);
	let error = $state<string | null>(null);

	// Handle sheet closing
	function handleSheetClose() {
		props.onClose();
	}

	// Handle form submission
	async function handleSaveHabit(habitData: any) {
		try {
			isLoading = true;
			error = null;

			// Only include the fields required by the create_habit invoke function
			const habitDataForCreation: Habit = {
				id: '',
				createdAt: toPocketBaseDate(),
				endDate: undefined,
				streak: 0,
				lastCompletedAt: undefined,
				name: habitData.name,
				description: habitData.description || '',
				icon: habitData.icon,
				color: habitData.color,
				startDate: toPocketBaseDate(),
				dailyCompletionGoal: habitData.dailyCompletionGoal || 1,
				weeklyCompletionGoal: habitData.weeklyCompletionGoal || 5,
				reminderEnabled: habitData.reminderEnabled ?? false,
				reminderTime: habitData.reminderTime,
				reminderTimezone: habitData.reminderTimezone,
				userId: '0', // This will be enriched by the server
				isInverse: false,
				archived: false,
				orderIndex: 0,
				updatedAt: toPocketBaseDate()
			};

			const result = await habitsActions.createHabit(habitDataForCreation);
			if (result) {
				// Refresh the habits list
				habitsActions.fetchAll();
				handleSheetClose();
			} else {
				error = 'Failed to create habit';
			}
		} catch (err) {
			console.error('Error creating habit:', err);
			error = `Failed to create habit: ${err}`;
		} finally {
			isLoading = false;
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
		<div
			class="scrollbar-hide flex h-full flex-col overflow-y-auto"
			style="padding-top: env(safe-area-inset-top, 0px);"
		>
			<!-- Header -->
			<Sheet.Header class="border-b border-border/50 px-6 pb-4 pt-6">
				<div class="flex items-center gap-3">
					<div class="rounded-full bg-primary p-2.5 text-primary-foreground shadow-sm">
						<Plus size={20} />
					</div>
					<div>
						<Sheet.Title class="text-xl font-semibold text-foreground"
							>{m.habits_new_habit()}</Sheet.Title
						>
						<Sheet.Description class="text-sm text-muted-foreground"
							>{m.habits_create_description()}</Sheet.Description
						>
					</div>
				</div>
			</Sheet.Header>

			<!-- Content -->
			<div class="flex-1 px-6 py-6">
				<HabitForm onClose={handleSheetClose} onSave={handleSaveHabit} />

				{#if error}
					<div
						class="mt-4 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive"
					>
						<strong>{m.habits_error_prefix()}</strong>
						{error}
					</div>
				{/if}

				{#if isLoading}
					<div class="mt-6 flex justify-center">
						<div class="flex items-center gap-2 text-sm text-muted-foreground">
							<div
								class="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent"
							></div>
							{m.habits_creating()}
						</div>
					</div>
				{/if}
			</div>
		</div>
	</Sheet.Content>
</Sheet.Root>

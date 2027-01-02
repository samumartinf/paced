<script lang="ts">
	import { onColorText } from '$lib/utils/habit-colors';
	import {
		type HabitsRecord as Habit,
		type HabitCompletionsRecord as HabitCompletion,
		HabitsColorOptions
	} from '$lib/types';
	import { asIso } from '$lib/types/helpers';
	import * as Dialog from '$lib/components/ui/dialog/index.js';
	import { habitsActions } from '$lib/stores/habits.svelte';
	import HabitCompletionCalendar from './HabitCompletionCalendar.svelte';
	import HabitCompletionArc from './HabitCompletionArc.svelte';
	import HabitIcon from './HabitIcon.svelte';
	import QuotaPill from './QuotaPill.svelte';
	import { today, getLocalTimeZone, CalendarDate } from '@internationalized/date';
	import { Button } from '$lib/components/ui/button';
	import { Plus, Trash2, Calendar as CalendarIcon, Check, X, RotateCcw } from '@lucide/svelte';
	import { getColorRGB } from '$lib/utils/utils';
	import {
		completionDateKey,
		countCompletionsOnDate,
		isQuotaHabit,
		quotaProgress
	} from '$lib/utils/habit-progress';
	import { toast } from 'svelte-sonner';
	import { fade, scale } from 'svelte/transition';
	import { quintOut } from 'svelte/easing';
	import * as m from '$lib/paraglide/messages';

	let {
		habit,
		habitCompletions,
		open = $bindable(),
		onClose,
		initialDate = null
	}: {
		habit: Habit;
		habitCompletions: HabitCompletion[];
		open: boolean;
		onClose: () => void;
		/** Day to open on (tapped in the habit grid); defaults to today. */
		initialDate?: Date | null;
	} = $props();

	let selectedDate = $state(today(getLocalTimeZone()));

	// Follow the tapped day each time the modal opens.
	$effect(() => {
		if (!open) return;
		const day = initialDate;
		selectedDate = day
			? new CalendarDate(day.getFullYear(), day.getMonth() + 1, day.getDate())
			: today(getLocalTimeZone());
	});
	let isLoading = $state(false);
	let localCompletions = $state<HabitCompletion[]>(habitCompletions);
	let onText = $derived(onColorText(habit.color));

	// Update local completions when props change
	$effect(() => {
		localCompletions = habitCompletions;
	});

	// `YYYY-MM-DD` of the selected day ('' when nothing is selected)
	const selectedDateKey = $derived(() =>
		selectedDate
			? `${selectedDate.year}-${String(selectedDate.month).padStart(2, '0')}-${String(selectedDate.day).padStart(2, '0')}`
			: ''
	);

	// Convert DateValue to Date for API calls
	function dateValueToDate(dateValue: typeof selectedDate): Date {
		return dateValue.toDate(getLocalTimeZone());
	}

	// Weekly-quota habits: n/N pill in the header (progress for the week of today)
	const quota = $derived(
		isQuotaHabit(habit) ? quotaProgress(habit, localCompletions, new Date()) : null
	);
	const quotaLabel = $derived(
		quota ? m.habits_quota_aria({ done: quota.done, goal: quota.goal }) : ''
	);

	// Units logged on the selected date (a record's `count` can be > 1)
	const dailyCompletions = $derived(() => {
		if (!selectedDate) return 0;
		return countCompletionsOnDate(localCompletions, selectedDateKey());
	});

	// Check if we can add more completions for the selected date
	const canAddCompletion = $derived(() => {
		if (!selectedDate) return false;
		const selectedDateObj = dateValueToDate(selectedDate);
		const now = new Date();
		now.setHours(23, 59, 59, 999); // End of today

		// Can't add completions for future dates
		if (selectedDateObj > now) return false;

		// Check if we've reached the daily limit
		return dailyCompletions() < (habit.dailyCompletionGoal || 1);
	});

	// Check if we should show reset button (max completions reached)
	const shouldShowReset = $derived(() => {
		const currentCount = dailyCompletions();
		const maxCompletions = habit.dailyCompletionGoal || 1;
		return currentCount >= maxCompletions && currentCount > 0;
	});

	// Check if fully completed for selected date
	const fullyCompleted = $derived(() => {
		return dailyCompletions() >= (habit.dailyCompletionGoal || 1);
	});

	// Handle date selection - toggle completion for that date
	async function handleDateClick() {
		if (!selectedDate || isLoading) return;

		const currentCount = dailyCompletions();
		const maxCompletions = habit.dailyCompletionGoal || 1;
		const date = dateValueToDate(selectedDate);

		// Optimistically update UI
		if (currentCount < maxCompletions) {
			// Add a completion
			const tempId = `temp-${Date.now()}-${Math.random()}`;
			const tempCompletion: HabitCompletion = {
				id: tempId,
				habitId: habit.id,
				userId: habit.userId,
				completedAt: date.toISOString(),
				localDate: date.toISOString(),
				timezoneOffsetInMinutes: new Date().getTimezoneOffset(),
				completionCount: 1,
				createdAt: asIso(date.toISOString()),
				updatedAt: asIso(date.toISOString())
			};
			localCompletions = [...localCompletions, tempCompletion];
		} else {
			// Delete all completions for this date
			const targetDateString = selectedDateKey();
			localCompletions = localCompletions.filter((c) => completionDateKey(c) !== targetDateString);
		}

		try {
			isLoading = true;
			if (currentCount < maxCompletions) {
				// Add completion
				const dateString = `${selectedDate.year}-${String(selectedDate.month).padStart(2, '0')}-${String(selectedDate.day).padStart(2, '0')}`;
				const newCompletion = await habitsActions.createCompletion(habit.id, dateString);

				// Replace the optimistic temp row with the real record — and, because
				// completeHabit increments the day's existing row in place (same id),
				// drop the stale snapshot too or the day gets counted twice.
				const real = newCompletion as unknown as HabitCompletion;
				localCompletions = [
					...localCompletions.filter((c) => !c.id.startsWith('temp-') && c.id !== real.id),
					real
				];

				toast.success('Completion added successfully');
			} else {
				// Delete all completions for this date
				await habitsActions.deleteDailyCompletions(habit.id, date);
				toast.success('All completions deleted successfully');
			}
		} catch (error) {
			// Revert optimistic update on error
			localCompletions = habitCompletions;
			console.error('Failed to update completion:', error);
			toast.error('Failed to update completion');
		} finally {
			isLoading = false;
		}
	}

	// Format date for display
	function formatSelectedDate(): string {
		if (!selectedDate) return '';
		return `${selectedDate.year}-${String(selectedDate.month).padStart(2, '0')}-${String(selectedDate.day).padStart(2, '0')}`;
	}

	// Handle modal close
	function handleClose() {
		if (onClose) onClose();
	}

	// Handle modal open state change
	$effect(() => {
		if (!open) {
			// Reset selected date when modal closes
			selectedDate = today(getLocalTimeZone());
		}
	});

	// Handle escape key to close modal
	$effect(() => {
		function handleKeyDown(e: KeyboardEvent) {
			if (e.key === 'Escape' && open) {
				handleClose();
			}
		}

		if (open) {
			document.addEventListener('keydown', handleKeyDown);
			return () => {
				document.removeEventListener('keydown', handleKeyDown);
			};
		}
	});
</script>

{#if open}
	<div
		class="fixed inset-0 z-[9999] flex items-start justify-center p-4 pt-[10vh] sm:items-center sm:pt-4"
		in:fade={{ duration: 200, easing: quintOut }}
		out:fade={{ duration: 150, easing: quintOut }}
	>
		<!-- Backdrop -->
		<div
			class="fixed inset-0 bg-black/50 dark:bg-black/50"
			role="button"
			aria-label="Close modal"
			tabindex="0"
			onclick={handleClose}
			onkeydown={(e) => {
				if (e.key === 'Enter' || e.key === ' ') {
					e.preventDefault();
					handleClose();
				}
			}}
			in:fade={{ duration: 200, easing: quintOut }}
			out:fade={{ duration: 150, easing: quintOut }}
		></div>

		<!-- Modal -->
		<div
			class="relative z-[10000] max-h-[80dvh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-xl border border-border bg-card shadow-2xl"
			in:scale={{ duration: 300, easing: quintOut, start: 0.8 }}
			out:scale={{ duration: 200, easing: quintOut, start: 0.8 }}
			style="transform-origin: center bottom;"
		>
			<!-- Header -->
			<div class="flex items-start justify-between p-6 pb-4">
				<div class="flex-1">
					<div class="flex items-center gap-3">
						<div class="flex items-center gap-2">
							<HabitIcon icon={habit.icon} />
							<span class="text-xl font-semibold text-card-foreground">{habit.name}</span>
							{#if quota}
								<QuotaPill
									done={quota.done}
									goal={quota.goal}
									color={getColorRGB(habit.color)}
									label={quotaLabel}
									class="h-5 px-2 text-xs"
								/>
							{/if}
						</div>
					</div>
				</div>
				<button
					onclick={handleClose}
					class="ml-4 rounded-full p-1 text-muted-foreground transition-colors hover:text-foreground"
				>
					<X class="h-5 w-5" />
				</button>
			</div>

			<div class="space-y-6 px-6">
				<!-- Calendar Component -->
				<div class="space-y-4">
					<div class="rounded-lg bg-muted/30 p-4">
						<HabitCompletionCalendar
							{habit}
							completions={localCompletions}
							bind:value={selectedDate}
							class="w-full"
						/>
					</div>
				</div>

				<!-- Selected Date Details -->
				{#if selectedDate}
					{@const currentCount = dailyCompletions()}
					{@const maxCompletions = habit.dailyCompletionGoal || 1}
					<div class="space-y-4">
						<div class="flex items-center justify-between">
							<div class="flex items-center gap-4">
								<!-- Completion Indicator -->
								{#if habit.dailyCompletionGoal && habit.dailyCompletionGoal > 1}
									<HabitCompletionArc
										completions={dailyCompletions()}
										targetCompletions={habit.dailyCompletionGoal || 1}
										color={habit.color.toString()}
										onComplete={handleDateClick}
									/>
								{:else}
									<button
										onclick={handleDateClick}
										class="rounded-full p-2 transition-all duration-500 ease-in-out {fullyCompleted()
											? 'scale-105 text-white'
											: 'bg-muted hover:text-white'}"
										style={fullyCompleted() ? `background-color: ${getColorRGB(habit.color)}` : ''}
									>
										<Check class="h-8 w-8 transition-colors duration-500" />
									</button>
								{/if}

								<!-- Date Display -->
								<div>
									<h3 class="text-lg font-semibold text-card-foreground">
										{formatSelectedDate()}
									</h3>
									<p class="text-sm text-muted-foreground">
										{m.minor_maroon_goat_zip({ currentCount, maxCompletions })}
									</p>
								</div>
							</div>
						</div>
						<div class="space-y-2"></div>
					</div>
				{/if}
			</div>
		</div>
	</div>
{/if}

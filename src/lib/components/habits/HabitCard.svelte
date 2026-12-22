<script lang="ts">
	import HabitTracker from './HabitTracker.svelte';
	import { Progress } from '$lib/components/ui/progress';
	import HabitCompletionArc from './HabitCompletionArc.svelte';
	import HabitIcon from './HabitIcon.svelte';
	import { Pencil, Check, Calendar } from '@lucide/svelte';
	import type {
		HabitCompletionsRecord as HabitCompletion,
		HabitsRecord as Habit
	} from '$lib/types';
	import { asIso } from '$lib/types/helpers';
	import HabitSheet from './HabitSheet.svelte';
	import { habitsActions } from '$lib/stores/habits.svelte';
	import { Button } from '$lib/components/ui/button';
	import { impactFeedback } from '@tauri-apps/plugin-haptics';
	import { getColorRGB } from '$lib/utils/utils';
	import { vibrate } from '$lib/utils/motion';

	interface HabitCardProps {
		habit: Habit;
		completions: HabitCompletion[];
		showWeeklyProgress?: boolean;
		isDragging?: boolean;
		onDragSetup?: (element: HTMLElement) => void;
		onDragCleanup?: (habitId?: string) => void;
		onopenCompletionsModal?: (
			event: CustomEvent<{ habit: Habit; completions: HabitCompletion[] }>
		) => void;
	}

	// Props
	const props: HabitCardProps = $props<{
		habit: Habit;
		completions: HabitCompletion[];
		showWeeklyProgress?: boolean;
		isDragging?: boolean;
		onDragSetup?: (element: HTMLElement) => void;
		onDragCleanup?: (habitId?: string) => void;
		onopenCompletionsModal?: (
			event: CustomEvent<{ habit: Habit; completions: HabitCompletion[] }>
		) => void;
	}>();

	// Consolidated state management
	let completions = $state<HabitCompletion[]>(props.completions);
	let isUpdating = $state(false);
	let celebrating = $state(false);
	let celebrateTimer: ReturnType<typeof setTimeout> | undefined;

	/** Restart the completion pop/ring: false -> true on the next frame so the animation replays. */
	function celebrate() {
		celebrating = false;
		clearTimeout(celebrateTimer);
		requestAnimationFrame(() => {
			celebrating = true;
			celebrateTimer = setTimeout(() => (celebrating = false), 700);
		});
	}
	let cardElement: HTMLElement;
	let dragHandleElement = $state<HTMLElement | undefined>(undefined);

	// Derived values
	let habit = $derived(props.habit);
	let habitColorClass = $derived(getColorClass(habit.color.toString()));
	let showWeeklyProgress = $derived(props.showWeeklyProgress ?? false);

	// Computed values from completions
	let dailyCompletions = $derived(calculateDailyCompletions(completions));
	let fullyCompletedToday = $derived(dailyCompletions >= habit.dailyCompletionGoal);
	let calculatedStreak = $derived(calculateStreak(completions));
	let weeklyProgressDays = $derived(calculateWeeklyProgressDays(completions));

	// Update completions when props change
	$effect(() => {
		completions = props.completions;
	});

	// Setup drag on the handle area (icon + name), not the whole card
	$effect(() => {
		if (dragHandleElement && props.onDragSetup) {
			props.onDragSetup(dragHandleElement);
		}

		return () => {
			props.onDragCleanup?.(props.habit.id);
		};
	});

	function calculateDailyCompletions(completions: HabitCompletion[]): number {
		if (!props.habit) return 0;
		if (!completions || completions.length === 0) return 0;

		const today = new Date();
		const todayString = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

		return completions.filter((completion) => {
			if (!completion.localDate) return false;

			const completionDate = new Date(completion.localDate);
			const completionDateString = `${completionDate.getFullYear()}-${String(completionDate.getMonth() + 1).padStart(2, '0')}-${String(completionDate.getDate()).padStart(2, '0')}`;

			return completionDateString === todayString;
		}).length;
	}

	function getColorClass(color: string): string {
		return `bg-${color}-500`;
	}

	function calculateCompletedThisWeek(completions: HabitCompletion[]): number {
		if (!props.habit) return 0;
		if (!completions || completions.length === 0) return 0;

		const today = new Date();
		const startOfWeek = new Date(today);
		startOfWeek.setDate(today.getDate() - (today.getDay() || 7) + 1);
		startOfWeek.setHours(0, 0, 0, 0);
		const endOfWeek = new Date(startOfWeek);
		endOfWeek.setDate(startOfWeek.getDate() + 6);
		endOfWeek.setHours(23, 59, 59, 999);

		const completionsInWeek = completions.filter((completion) => {
			const completionDate = new Date(completion.localDate);
			completionDate.setHours(0, 0, 0, 0);
			return completionDate >= startOfWeek && completionDate <= endOfWeek;
		});

		return completionsInWeek.length;
	}

	// Add state for detail sheet
	let showDetailSheet = $state(false);

	// Calculate streak from completions history
	function calculateStreak(completions: HabitCompletion[]): number {
		if (!completions || completions.length === 0) return 0;

		// Sort completions by date (most recent first)
		const sortedCompletions = [...completions].sort(
			(a, b) => new Date(b.localDate).getTime() - new Date(a.localDate).getTime()
		);

		// Get today's date and format as YYYY-MM-DD
		const today = new Date();
		const todayString = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
		const hasTodayCompletion = sortedCompletions.some((c) => {
			if (!c.localDate) return false;
			const completionDate = new Date(c.localDate);
			const completionDateString = `${completionDate.getFullYear()}-${String(completionDate.getMonth() + 1).padStart(2, '0')}-${String(completionDate.getDate()).padStart(2, '0')}`;
			return completionDateString === todayString;
		});

		// If no completion today, we check the latest completion
		if (!hasTodayCompletion && sortedCompletions.length > 0) {
			const latestDate = new Date(sortedCompletions[0].localDate);
			const daysSinceLatest = Math.floor(
				(today.getTime() - latestDate.getTime()) / (1000 * 60 * 60 * 24)
			);

			// If the latest completion is not yesterday, streak is broken
			if (daysSinceLatest > 1) return 0;
		}

		let currentStreak = hasTodayCompletion ? 1 : 0;
		let previousDate = hasTodayCompletion ? today : null;

		// Calculate streak by checking consecutive days
		for (const completion of sortedCompletions) {
			const completionDate = new Date(completion.localDate);

			// Skip today's completion as we've already counted it
			if (hasTodayCompletion && completionDate === today) continue;

			// If this is the first date we're checking
			if (previousDate === null) {
				previousDate = completionDate;
				currentStreak = 1;
				continue;
			}

			// Calculate days between this completion and previous one
			const prevDate = new Date(previousDate);
			const daysBetween = Math.floor(
				(prevDate.getTime() - completionDate.getTime()) / (1000 * 60 * 60 * 24)
			);

			// If consecutive day (1 day apart), increment streak
			if (daysBetween === 1) {
				currentStreak++;
				previousDate = completionDate;
			}
			// If same day, just update previousDate
			else if (daysBetween === 0) {
				previousDate = completionDate;
			}
			// If not consecutive, break the streak calculation
			else {
				break;
			}
		}

		return currentStreak;
	}

	// Open detail sheet
	function openDetailSheet() {
		showDetailSheet = true;
	}

	// Close detail sheet
	function handleSheetClose() {
		showDetailSheet = false;
	}

	// Open completions modal
	function openCompletionsModal() {
		props.onopenCompletionsModal?.(
			new CustomEvent('openCompletionsModal', {
				detail: { habit, completions }
			})
		);
	}

	// --- Fix weekly progress logic ---
	function calculateWeeklyProgressDays(completions: HabitCompletion[]): number {
		if (!props.habit || !completions || completions.length === 0) return 0;
		const dailyGoal = props.habit.dailyCompletionGoal || 1;
		// Get start of week (Monday)
		const today = new Date();
		const startOfWeek = new Date(today);
		startOfWeek.setDate(today.getDate() - (today.getDay() || 7) + 1);
		startOfWeek.setHours(0, 0, 0, 0);
		const endOfWeek = new Date(startOfWeek);
		endOfWeek.setDate(startOfWeek.getDate() + 6);
		endOfWeek.setHours(23, 59, 59, 999);
		// Map of dateString to count
		const dayCounts: Record<string, number> = {};
		completions.forEach((c) => {
			const d = new Date(c.localDate);
			if (d >= startOfWeek && d <= endOfWeek) {
				const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
				dayCounts[ds] = (dayCounts[ds] || 0) + (c.completionCount || 1);
			}
		});
		// Count days where daily goal was met
		return Object.values(dayCounts).filter((count) => count >= dailyGoal).length;
	}

	async function handleArcComplete() {
		if (isUpdating) return;
		if ('__TAURI__' in window) {
			await impactFeedback('medium');
		} else {
			vibrate(12);
		}

		const now = new Date();
		const todayString = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
		const todayCompletions = completions.filter((c) => {
			if (!c.localDate) return false;
			const completionDate = new Date(c.localDate);
			const completionDateString = `${completionDate.getFullYear()}-${String(completionDate.getMonth() + 1).padStart(2, '0')}-${String(completionDate.getDate()).padStart(2, '0')}`;
			return completionDateString === todayString;
		});

		// Optimistically update UI
		if (todayCompletions.length < habit.dailyCompletionGoal) {
			celebrate();
			const newCompletion: HabitCompletion = {
				id: `temp-${Date.now()}`,
				habitId: habit.id,
				localDate: now.toISOString(),
				completionCount: 1,
				completedAt: now.toISOString(),
				createdAt: asIso(now.toISOString()),
				updatedAt: asIso(now.toISOString()),
				userId: habit.userId,
				timezoneOffsetInMinutes: now.getTimezoneOffset()
			};
			completions = [...completions, newCompletion];
		} else {
			completions = completions.filter((completion) => {
				if (!completion.localDate) return true;
				const completionDate = new Date(completion.localDate);
				const completionDateString = `${completionDate.getFullYear()}-${String(completionDate.getMonth() + 1).padStart(2, '0')}-${String(completionDate.getDate()).padStart(2, '0')}`;
				return completionDateString !== todayString;
			});
		}

		try {
			isUpdating = true;
			if (calculateDailyCompletions(props.completions) < habit.dailyCompletionGoal) {
				await habitsActions.handleCompletion(habit.id, now);
			} else {
				await habitsActions.deleteDailyCompletions(habit.id, now);
			}
		} catch (error) {
			console.error('Failed to update completion:', error);
			// Revert optimistic update on error
			completions = props.completions;
		} finally {
			isUpdating = false;
		}
	}
</script>

<div
	bind:this={cardElement}
	data-habit-id={habit.id}
	class="hover:scale-102 mx-auto w-full max-w-4xl transform overflow-hidden rounded-2xl border border-border/50 bg-card p-2 shadow-md transition-all duration-200 ease-in-out hover:border-border hover:shadow-lg {props.isDragging
		? 'scale-95 opacity-50'
		: ''}"
>
	{#if !props.habit}
		<!-- Error state when habit doesn't exist -->
		<div class="flex h-32 items-center justify-center p-5">
			<div class="text-destructive">Habit not found</div>
		</div>
	{:else}
		<div class="flex flex-col gap-1 px-1">
			<!-- Header: icon, name/desc, edit button -->
			<div class="flex w-full items-center gap-2">
				<!-- Drag handle: icon + name -->
				<div
					bind:this={dragHandleElement}
					class="-m-1 flex min-w-0 flex-1 cursor-grab items-center gap-2 rounded-lg p-1 active:cursor-grabbing"
				>
					<div
						class="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-full text-2xl transition-colors {fullyCompletedToday
							? habitColorClass + ' text-white'
							: 'bg-muted'} duration-500"
					>
						<HabitIcon icon={habit.icon || 'activity'} size="md" className="" />
					</div>
					<div class="flex min-w-0 flex-1 flex-col justify-center p-1">
						<span class="truncate text-base font-bold leading-tight text-card-foreground"
							>{habit.name}</span
						>
					</div>
				</div>
				<Button
					aria-label="Open completion modal"
					variant="ghost"
					size="icon"
					onclick={openCompletionsModal}
					class="ml-1 h-8 w-8 bg-muted text-muted-foreground hover:bg-muted hover:text-foreground sm:ml-2 sm:h-10 sm:w-10"
				>
					<Calendar class="h-3 w-3 sm:h-4 sm:w-4" />
				</Button>
				<Button
					aria-label="Edit habit"
					variant="ghost"
					size="icon"
					onclick={openDetailSheet}
					class="ml-1 h-8 w-8 bg-muted text-muted-foreground hover:bg-muted hover:text-foreground sm:h-10 sm:w-10"
				>
					<Pencil class="h-3 w-3 sm:h-4 sm:w-4" />
				</Button>
				<!-- Daily Completion Arc -->
				{#if habit.dailyCompletionGoal > 1}
					<div class="flex justify-center">
						<HabitCompletionArc
							completions={calculateDailyCompletions(completions)}
							targetCompletions={habit.dailyCompletionGoal}
							color={habit.color}
							onComplete={handleArcComplete}
						/>
					</div>
				{:else}
					<div class="my-3 ml-1 flex justify-center">
						<div class="relative flex items-center justify-center">
							{#if celebrating}
								<span
									class="habit-ring pointer-events-none absolute inset-0 rounded-full"
									style="background-color: {getColorRGB(habit.color)}"
								></span>
							{/if}
							<button
								onclick={handleArcComplete}
								class="relative rounded-full p-2 transition-all duration-300 ease-out {fullyCompletedToday
									? 'scale-105 text-white'
									: 'bg-muted text-muted-foreground hover:text-white'} {celebrating
									? 'habit-pop'
									: ''}"
								style={fullyCompletedToday ? `background-color: ${getColorRGB(habit.color)}` : ''}
							>
								<Check class="h-8 w-8 transition-colors duration-300" />
							</button>
						</div>
					</div>
				{/if}
			</div>

			<!-- Github style tracker -->
			<div class="py-1">
				<HabitTracker {habit} {completions} size="medium" />
			</div>
		</div>
	{/if}
</div>

<!-- Detail Sheet -->
<HabitSheet {habit} open={showDetailSheet} onClose={handleSheetClose} />

<style>
	/* Completion pop: overshoot, settle, and hold the completed scale */
	@keyframes habit-pop {
		0% {
			transform: scale(1);
		}
		35% {
			transform: scale(1.18);
		}
		65% {
			transform: scale(0.97);
		}
		100% {
			transform: scale(1.05);
		}
	}

	.habit-pop {
		animation: habit-pop 420ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
	}

	/* Ring that expands out of the button and fades */
	@keyframes habit-ring {
		0% {
			opacity: 0.5;
			transform: scale(0.9);
		}
		100% {
			opacity: 0;
			transform: scale(1.7);
		}
	}

	.habit-ring {
		animation: habit-ring 630ms cubic-bezier(0.4, 0, 0.6, 1) forwards;
	}
</style>

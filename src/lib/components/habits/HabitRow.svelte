<script lang="ts">
	import { onColorText } from '$lib/utils/habit-colors';
	import HabitIcon from './HabitIcon.svelte';
	import HabitCompletionArc from './HabitCompletionArc.svelte';
	import QuotaRing from './QuotaRing.svelte';
	import QuotaPill from './QuotaPill.svelte';
	import { Check } from '@lucide/svelte';
	import type {
		HabitsRecord as Habit,
		HabitCompletionsRecord as HabitCompletion
	} from '$lib/types';
	import { habitsActions } from '$lib/stores/habits.svelte';
	import { getColorRGB } from '$lib/utils/utils';
	import { vibrate } from '$lib/utils/motion';
	import {
		countCompletionsOnDate,
		isQuotaHabit,
		quotaProgress,
		toLocalDateKey
	} from '$lib/utils/habit-progress';
	import * as m from '$lib/paraglide/messages';

	let {
		habit,
		completions = [],
		onToggle
	}: {
		habit: Habit;
		completions: HabitCompletion[];
		/** Called with the state the tap is moving to (true = complete) — Today uses it for the fly-to-done motion. */
		onToggle?: (willBeComplete: boolean) => void;
	} = $props();

	let isUpdating = $state(false);
	// White text was 2.1:1 on the lighter habit colours (DES-9).
	let onText = $derived(onColorText(habit.color));
	let celebrating = $state(false);
	let celebrateTimer: ReturnType<typeof setTimeout> | undefined;
	// Optimistic units for the tap in flight; null = trust the store
	let optimistic = $state<number | null>(null);

	function celebrate() {
		celebrating = false;
		clearTimeout(celebrateTimer);
		requestAnimationFrame(() => {
			celebrating = true;
			celebrateTimer = setTimeout(() => (celebrating = false), 780);
		});
	}

	let dailyCompletions = $derived(
		optimistic ?? countCompletionsOnDate(completions, toLocalDateKey(new Date()))
	);

	let goal = $derived(habit.dailyCompletionGoal || 1);
	let fullyCompleted = $derived(dailyCompletions >= goal);
	let quota = $derived(isQuotaHabit(habit) ? quotaProgress(habit, completions, new Date()) : null);
	let quotaLabel = $derived(
		quota ? m.habits_quota_aria({ done: quota.done, goal: quota.goal }) : ''
	);

	async function handleToggle() {
		if (isUpdating) return;
		isUpdating = true;

		const now = new Date();
		const wasComplete = dailyCompletions >= goal;
		onToggle?.(!wasComplete);

		if (!wasComplete) {
			celebrate();
			vibrate(12);
			// One tap = one unit; a multi-goal habit fills up one unit at a time
			optimistic = Math.min(goal, dailyCompletions + 1);
		} else {
			optimistic = 0;
		}

		try {
			if (!wasComplete) {
				await habitsActions.handleCompletion(habit.id, now);
			} else {
				await habitsActions.deleteDailyCompletions(habit.id, now);
			}
		} catch (err) {
			console.error('Failed to toggle habit:', err);
		} finally {
			optimistic = null;
			isUpdating = false;
		}
	}
</script>

<button
	onclick={handleToggle}
	class="group flex w-full items-center gap-3 rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-left transition-all hover:border-zinc-300 hover:shadow-sm dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-600"
>
	<!-- Icon -->
	{#if quota}
		<QuotaRing
			done={quota.done}
			goal={quota.goal}
			color={getColorRGB(habit.color)}
			size={36}
			stroke={3}
			label={quotaLabel}
		>
			<span
				class="flex h-[30px] w-[30px] items-center justify-center rounded-full {quota.done >=
				quota.goal
					? 'text-white'
					: 'bg-muted text-muted-foreground'}"
				style={quota.done >= quota.goal ? `background-color: ${getColorRGB(habit.color)}` : ''}
			>
				<HabitIcon icon={habit.icon || 'Activity'} size="sm" />
			</span>
		</QuotaRing>
	{:else}
		<div
			class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors duration-300 {fullyCompleted
				? onText
				: 'bg-muted'}"
			style={fullyCompleted ? `background-color: ${getColorRGB(habit.color)}` : ''}
		>
			<HabitIcon icon={habit.icon || 'Activity'} size="md" />
		</div>
	{/if}

	<!-- Name -->
	<div class="min-w-0 flex-1">
		<span class="flex items-center gap-1.5">
			<span
				class="truncate text-sm font-medium text-card-foreground"
				class:line-through={fullyCompleted && !quota}
				class:opacity-60={fullyCompleted && !quota}
			>
				{habit.name}
			</span>
			{#if quota}
				<QuotaPill
					done={quota.done}
					goal={quota.goal}
					color={getColorRGB(habit.color)}
					label={quotaLabel}
				/>
			{/if}
		</span>
	</div>

	<!-- Completion arc or check button -->
	{#if goal > 1}
		<HabitCompletionArc
			completions={dailyCompletions}
			targetCompletions={goal}
			color={habit.color}
			compact
		/>
	{:else}
		<div
			class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all duration-300 {fullyCompleted
				? ''
				: 'bg-muted'} {celebrating ? 'habit-pop' : ''}"
			style={fullyCompleted ? `background-color: ${getColorRGB(habit.color)}` : ''}
		>
			<Check
				class="h-5 w-5 transition-colors duration-300 {fullyCompleted
					? onText
					: 'text-muted-foreground group-hover:text-foreground'}"
			/>
		</div>
	{/if}
</button>

<style>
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

	:global(.habit-pop) {
		animation: habit-pop 470ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
	}
</style>

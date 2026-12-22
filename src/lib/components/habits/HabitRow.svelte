<script lang="ts">
	import HabitIcon from './HabitIcon.svelte';
	import HabitCompletionArc from './HabitCompletionArc.svelte';
	import { Check } from '@lucide/svelte';
	import type {
		HabitsRecord as Habit,
		HabitCompletionsRecord as HabitCompletion
	} from '$lib/types';
	import { habitsActions } from '$lib/stores/habits.svelte';
	import { getColorRGB } from '$lib/utils/utils';
	import { vibrate } from '$lib/utils/motion';

	let {
		habit,
		completions = []
	}: {
		habit: Habit;
		completions: HabitCompletion[];
	} = $props();

	let internalCompletions = $state(completions);
	let isUpdating = $state(false);
	let celebrating = $state(false);
	let celebrateTimer: ReturnType<typeof setTimeout> | undefined;

	function celebrate() {
		celebrating = false;
		clearTimeout(celebrateTimer);
		requestAnimationFrame(() => {
			celebrating = true;
			celebrateTimer = setTimeout(() => (celebrating = false), 780);
		});
	}

	$effect(() => {
		internalCompletions = completions;
	});

	let dailyCompletions = $derived.by(() => {
		const today = new Date();
		const ts = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
		return internalCompletions
			.filter((c) => {
				if (!c.localDate) return false;
				const d = new Date(c.localDate);
				return (
					`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` ===
					ts
				);
			})
			.reduce((sum, c) => sum + (c.completionCount || 1), 0);
	});

	let goal = $derived(habit.dailyCompletionGoal || 1);
	let fullyCompleted = $derived(dailyCompletions >= goal);

	async function handleToggle() {
		if (isUpdating) return;
		isUpdating = true;

		const now = new Date();
		const wasComplete = dailyCompletions >= goal;

		if (!wasComplete) {
			celebrate();
			vibrate(12);
		}

		// Optimistic update
		if (!wasComplete) {
			internalCompletions = [
				...internalCompletions,
				{
					id: `temp-${Date.now()}`,
					habitId: habit.id,
					localDate: now.toISOString(),
					completionCount: 1,
					completedAt: now.toISOString(),
					createdAt: now.toISOString(),
					updatedAt: now.toISOString(),
					userId: habit.userId,
					timezoneOffsetInMinutes: now.getTimezoneOffset()
				} as HabitCompletion
			];
		} else {
			const today = new Date();
			const ts = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
			internalCompletions = internalCompletions.filter((c) => {
				if (!c.localDate) return true;
				const d = new Date(c.localDate);
				return (
					`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` !==
					ts
				);
			});
		}

		try {
			if (!wasComplete) {
				await habitsActions.handleCompletion(habit.id, now);
			} else {
				await habitsActions.deleteDailyCompletions(habit.id, now);
			}
		} catch (err) {
			console.error('Failed to toggle habit:', err);
			internalCompletions = completions; // revert
		} finally {
			isUpdating = false;
		}
	}
</script>

<button
	onclick={handleToggle}
	class="group flex w-full items-center gap-3 rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-left transition-all hover:border-zinc-300 hover:shadow-sm dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-600"
>
	<!-- Icon -->
	<div
		class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors duration-300 {fullyCompleted
			? 'text-white'
			: 'bg-muted'}"
		style={fullyCompleted ? `background-color: ${getColorRGB(habit.color)}` : ''}
	>
		<HabitIcon icon={habit.icon || 'Activity'} size="md" />
	</div>

	<!-- Name -->
	<div class="min-w-0 flex-1">
		<span
			class="block truncate text-sm font-medium text-card-foreground"
			class:line-through={fullyCompleted}
			class:opacity-60={fullyCompleted}
		>
			{habit.name}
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
					? 'text-white'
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

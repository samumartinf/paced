<script lang="ts">
	import { Check, Plus } from '@lucide/svelte';
	import HabitIcon from './HabitIcon.svelte';
	import QuotaRing from './QuotaRing.svelte';
	import QuotaPill from './QuotaPill.svelte';
	import { habitsActions } from '$lib/stores/habits.svelte';
	import { getColorRGB } from '$lib/utils/utils';
	import { vibrate } from '$lib/utils/motion';
	import { createLongPress } from '$lib/utils/long-press';
	import {
		countCompletionsOnDate,
		dateFromKey,
		isQuotaHabit,
		quotaProgress,
		withAlpha
	} from '$lib/utils/habit-progress';
	import type {
		HabitsRecord as Habit,
		HabitCompletionsRecord as HabitCompletion
	} from '$lib/types';
	import * as m from '$lib/paraglide/messages';

	let {
		habit,
		completions = [],
		dayKey,
		onLongPress
	}: {
		habit: Habit;
		completions?: HabitCompletion[];
		/** Local `YYYY-MM-DD` of the day this row stands for (today or any past day) */
		dayKey: string;
		/** Hold the row (or right-click) — the day view opens the edit sheet */
		onLongPress?: () => void;
	} = $props();

	let goal = $derived(Math.max(1, habit.dailyCompletionGoal || 1));
	let color = $derived(getColorRGB(habit.color));

	// Units for the tap in flight; null = trust the store
	let optimistic = $state<number | null>(null);
	let count = $derived(optimistic ?? countCompletionsOnDate(completions, dayKey));
	let done = $derived(count >= goal);
	let pct = $derived(Math.min(100, Math.round((count / goal) * 100)));
	// Weekly-quota habits show the week's progress on the icon (ring) + an n/N pill
	let quota = $derived(isQuotaHabit(habit) ? quotaProgress(habit, completions, dayKey) : null);
	let quotaLabel = $derived(
		quota ? m.habits_quota_aria({ done: quota.done, goal: quota.goal }) : ''
	);
	// Tint deepens with every unit: a part-full row is faint, a complete one is rich
	let tint = $derived(0.1 + 0.24 * Math.min(1, count / goal));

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

	const press = createLongPress(() => {
		if (!onLongPress) return;
		vibrate(18);
		onLongPress();
	});

	async function handleToggle() {
		if (press.consume()) return;
		if (isUpdating) return;
		const date = dateFromKey(dayKey);
		if (!date) return;
		isUpdating = true;

		const wasDone = done;
		if (!wasDone) {
			celebrate();
			vibrate(12);
			// One tap logs one unit; a multi-goal habit fills up one unit at a time
			optimistic = Math.min(goal, count + 1);
		} else {
			optimistic = 0;
		}

		try {
			if (!wasDone) {
				await habitsActions.handleCompletion(habit.id, date);
			} else {
				await habitsActions.deleteDailyCompletions(habit.id, date);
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
	type="button"
	onclick={handleToggle}
	onpointerdown={(event) => onLongPress && press.start(event)}
	onpointerup={press.cancel}
	onpointerleave={press.cancel}
	onpointercancel={press.cancel}
	oncontextmenu={(event) => onLongPress && press.contextmenu(event)}
	data-habit-day-row={habit.id}
	aria-label={m.habits_progress_aria({ name: habit.name, count, goal })}
	aria-pressed={done}
	title={`${habit.name} · ${count}/${goal}`}
	class="group relative flex w-full select-none items-center gap-3 overflow-hidden rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-left transition-all hover:border-zinc-300 hover:shadow-sm dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-600"
>
	<!-- Progress tint: fills the row in the habit colour as units are logged -->
	<span
		aria-hidden="true"
		class="pointer-events-none absolute inset-y-0 left-0 transition-[width] duration-300 ease-out"
		style="width: {pct}%; background-color: {withAlpha(color, tint)}"
	></span>

	{#if quota}
		<QuotaRing done={quota.done} goal={quota.goal} {color} size={36} stroke={3} label={quotaLabel}>
			<span
				class="flex h-[30px] w-[30px] items-center justify-center rounded-full transition-colors duration-300 {quota.done >=
				quota.goal
					? 'text-white'
					: 'bg-muted text-foreground'}"
				style={quota.done >= quota.goal ? `background-color: ${color}` : ''}
			>
				<HabitIcon icon={habit.icon || 'activity'} size="sm" />
			</span>
		</QuotaRing>
	{:else}
		<span
			class="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors duration-300 {done
				? 'text-white'
				: 'bg-muted'}"
			style={done ? `background-color: ${color}` : ''}
		>
			<HabitIcon icon={habit.icon || 'activity'} size="md" />
		</span>
	{/if}

	<span class="relative min-w-0 flex-1">
		<span class="flex items-center gap-1.5">
			<span class="truncate text-sm font-medium text-card-foreground {done ? 'opacity-70' : ''}"
				>{habit.name}</span
			>
			{#if quota}
				<QuotaPill done={quota.done} goal={quota.goal} {color} label={quotaLabel} />
			{/if}
		</span>
		<span class="block text-xs tabular-nums text-muted-foreground">{count}/{goal}</span>
	</span>

	<span
		aria-hidden="true"
		class="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all duration-300 {done
			? `text-white ${celebrating ? 'habit-pop' : ''}`
			: 'bg-muted text-muted-foreground group-hover:text-foreground'}"
		style={done ? `background-color: ${color}` : ''}
	>
		{#if done}
			<Check class="h-5 w-5" />
		{:else}
			<Plus class="h-5 w-5" />
		{/if}
	</span>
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
			transform: scale(1);
		}
	}

	:global(.habit-pop) {
		animation: habit-pop 470ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
	}
</style>

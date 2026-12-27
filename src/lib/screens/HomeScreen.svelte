<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { ArrowRight } from '@lucide/svelte';
	import HabitRow from '$lib/components/habits/HabitRow.svelte';
	import WeekDotRow from '$lib/components/habits/WeekDotRow.svelte';
	import { getWeekDots, isOpenOn, toLocalDateKey } from '$lib/utils/habit-progress';
	import * as m from '$lib/paraglide/messages';
	import TaskListItem from '$lib/components/todos/TaskListItem.svelte';
	import CreateTaskModal from '$lib/components/todos/CreateTaskModal.svelte';
	import type {
		HabitsRecord as Habit,
		HabitCompletionsRecord as HabitCompletion,
		TasksRecord as Task,
		ProjectsRecord as Project
	} from '$lib/types';
	import { getHabits, getCompletions, habitsActions } from '$lib/stores/habits.svelte';
	import {
		getTasks,
		getProjects,
		getIsInitialLoading as getTasksLoading,
		tasksActions
	} from '$lib/stores/tasks.svelte';
	import { getShowEditTask, getEditingTask, modalsActions } from '$lib/stores/modals.svelte';
	import { onMount } from 'svelte';

	/** True while this pane is the visible one. */
	let { active = true }: { active?: boolean } = $props();

	onMount(async () => {
		try {
			await Promise.all([habitsActions.fetchAll(), tasksActions.fetchAll()]);
		} catch (err) {
			console.error('Failed to fetch dashboard data:', err);
		}
	});

	let habits = $derived(getHabits());
	let completions = $derived(getCompletions());
	let tasks = $derived(getTasks());
	let projects = $derived(getProjects());
	let tasksLoading = $derived(getTasksLoading());

	// Top 3 habits still open today: due today (weekly-quota habits are always
	// available) and not yet at the daily goal — a finished habit leaves the list.
	let todayKey = $derived(toLocalDateKey(new Date()));
	let topHabits = $derived(
		habits.filter((h) => isOpenOn(h, completions[h.id] || [], todayKey)).slice(0, 3)
	);

	// The week as one line: seven dots ending today (all non-archived habits)
	let weekDots = $derived(getWeekDots(habits, completions));
	let weekSummary = $derived(
		m.home_week_summary({
			done: weekDots.filter((d) => d.state === 'done').length,
			total: weekDots.length
		})
	);

	// Top tasks: overdue first, then due today, then priority, then in-progress — max 6
	let dashboardTasks = $derived.by(() => {
		const now = new Date();
		const active = tasks.filter((t) => t.status !== 'done' && t.status !== 'archived');

		const overdue = active
			.filter((t) => t.dueDate && new Date(t.dueDate) < now)
			.sort((a, b) => new Date(a.dueDate!).getTime() - new Date(b.dueDate!).getTime());

		const dueToday = active
			.filter((t) => {
				if (!t.dueDate) return false;
				const d = new Date(t.dueDate);
				const today = new Date();
				return d.toDateString() === today.toDateString();
			})
			.filter((t) => !overdue.includes(t));

		const priority = active
			.filter((t) => t.priority === 'urgent' || t.priority === 'high')
			.filter((t) => !overdue.includes(t) && !dueToday.includes(t))
			.sort((a, b) => {
				const prio = { urgent: 0, high: 1, medium: 2, low: 3 };
				return (
					(prio[a.priority as keyof typeof prio] || 2) -
					(prio[b.priority as keyof typeof prio] || 2)
				);
			});

		const inProgress = active
			.filter((t) => t.status === 'in-progress')
			.filter((t) => !overdue.includes(t) && !dueToday.includes(t) && !priority.includes(t));

		return [...overdue, ...dueToday, ...priority, ...inProgress].slice(0, 6);
	});

	function handleTaskClick(task: Task) {
		modalsActions.openEditTask(task);
	}

	async function handleTaskUpdate(_taskId: string, updatedTask: Task) {
		try {
			await tasksActions.updateTask(updatedTask);
			modalsActions.closeEditTask();
		} catch (err) {
			console.error('Failed to update task:', err);
		}
	}

	async function handleTaskDelete(taskId: string) {
		try {
			await tasksActions.deleteTask(taskId);
			modalsActions.closeEditTask();
		} catch (err) {
			console.error('Failed to delete task:', err);
		}
	}

	async function handleTaskStatusChange(taskId: string, newStatus: Task['status']) {
		try {
			await tasksActions.moveTask(taskId, newStatus);
		} catch (err) {
			console.error('Failed to update task status:', err);
		}
	}
</script>

<div
	class="container mx-auto flex h-full max-w-3xl flex-col gap-4 overflow-y-auto px-4 pb-[calc(7.5rem+env(safe-area-inset-bottom))] pt-4 sm:px-6"
>
	<!-- Habits -->
	<section>
		{#if topHabits.length > 0}
			<div class="mb-2 flex items-center justify-between gap-2">
				<div class="flex min-w-0 items-center gap-2">
					<h2 class="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
						{m.home_todays_habits()}
					</h2>
					<WeekDotRow days={weekDots} summary={weekSummary} size="sm" />
				</div>
				<a
					href="/app/habits"
					class="flex shrink-0 items-center gap-1 text-xs text-purple-600 hover:underline dark:text-purple-400"
				>
					{m.home_view_all()}
					<ArrowRight size={12} />
				</a>
			</div>
			<div class="space-y-2">
				{#each topHabits as habit}
					<HabitRow {habit} completions={completions[habit.id] || []} />
				{/each}
			</div>
		{:else}
			<a
				href="/app/habits"
				class="group flex items-center gap-3 rounded-xl border border-zinc-200 bg-white px-3 py-2.5 transition-all hover:border-purple-200 hover:shadow-sm dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-purple-800"
			>
				<span
					class="flex items-center gap-1 text-sm font-medium text-zinc-500 group-hover:text-purple-600 dark:text-zinc-400"
					>{m.home_get_started_habits()} <ArrowRight size={12} /></span
				>
			</a>
		{/if}
	</section>

	<!-- Tasks -->
	<section>
		<div class="mb-2 flex items-center justify-between">
			<h2 class="text-sm font-semibold text-zinc-700 dark:text-zinc-300">{m.home_tasks()}</h2>
			<a
				href="/app/todos"
				class="flex items-center gap-1 text-xs text-purple-600 hover:underline dark:text-purple-400"
			>
				{m.home_view_all()}
				<ArrowRight size={12} />
			</a>
		</div>

		{#if tasksLoading}
			<div class="space-y-2">
				{#each Array(4) as _}
					<div class="h-12 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-800"></div>
				{/each}
			</div>
		{:else if dashboardTasks.length > 0}
			<div
				class="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-900"
			>
				{#each dashboardTasks as task}
					<div class="border-b border-zinc-100 last:border-0 dark:border-zinc-800">
						<TaskListItem
							{task}
							{projects}
							compact
							onTaskClick={handleTaskClick}
							onTaskStatusChange={handleTaskStatusChange}
						/>
					</div>
				{/each}
			</div>
		{:else}
			<p class="py-4 text-center text-sm text-muted-foreground">{m.home_all_clear()}</p>
		{/if}
	</section>
</div>

{#if active}
	<!-- Edit Task Modal (for when user taps a task on dashboard) -->
	<CreateTaskModal
		open={getShowEditTask()}
		onClose={() => modalsActions.closeEditTask()}
		task={getEditingTask()}
		onUpdateTask={handleTaskUpdate}
		onDeleteTask={handleTaskDelete}
		{projects}
	/>
{/if}

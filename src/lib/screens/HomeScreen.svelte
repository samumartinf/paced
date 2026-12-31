<script lang="ts">
	import { browser } from '$app/environment';
	import { onMount, tick } from 'svelte';
	import HabitRow from '$lib/components/habits/HabitRow.svelte';
	import TodayDoneHabitRow from '$lib/components/today/TodayDoneHabitRow.svelte';
	import TaskListItem from '$lib/components/todos/TaskListItem.svelte';
	import CreateTaskModal from '$lib/components/todos/CreateTaskModal.svelte';
	import type {
		HabitsRecord as Habit,
		HabitCompletionsRecord as HabitCompletion,
		TasksRecord as Task
	} from '$lib/types';
	import { getHabits, getCompletions, habitsActions } from '$lib/stores/habits.svelte';
	import {
		getTasks,
		getProjects,
		getIsInitialLoading as getTasksLoading,
		tasksActions
	} from '$lib/stores/tasks.svelte';
	import { getShowEditTask, getEditingTask, modalsActions } from '$lib/stores/modals.svelte';
	import { getUser } from '$lib/stores/auth-pocketbase.svelte';
	import { buildToday } from '$lib/utils/today';
	import { isRotateTasksEnabled } from '$lib/utils/rotate-preference';
	import { flyFromRect } from '$lib/utils/motion';
	import * as m from '$lib/paraglide/messages';

	/** True while this pane is the visible one. */
	let { active = true }: { active?: boolean } = $props();

	const HINT_KEY = 'paced_done_hint';

	onMount(async () => {
		try {
			await Promise.all([habitsActions.fetchAll(), tasksActions.fetchAll()]);
		} catch (err) {
			console.error('Failed to fetch dashboard data:', err);
		}
	});

	// Client-only preferences are read after mount so the static shell and the
	// first paint agree (docs/design/today-view.md §4).
	let rotateTasks = $state(false);
	let hintVisible = $state(false);
	onMount(() => {
		rotateTasks = isRotateTasksEnabled();
		if (browser) {
			try {
				hintVisible = localStorage.getItem(HINT_KEY) !== '1';
			} catch {
				// storage unavailable — no hint
			}
		}
	});

	let habits = $derived(getHabits());
	let completions = $derived(getCompletions());
	let tasks = $derived(getTasks());
	let projects = $derived(getProjects());
	let tasksLoading = $derived(getTasksLoading());
	let userId = $derived(getUser()?.id ?? '');

	// The Today list: overdue → due today → coming up → open habits → done today.
	let view = $derived(
		buildToday({ tasks, habits, completions, today: new Date(), rotate: rotateTasks, userId })
	);

	let hasOpenTasks = $derived(
		view.overdue.length + view.dueToday.length + view.comingUp.length > 0
	);
	let isEmpty = $derived(!hasOpenTasks && view.habits.length === 0 && view.done.length === 0);

	// --- the move: a completed row flies into Done today (today-view.md §6) ---
	const pendingFly = new Map<
		string,
		{ left: number; top: number; width: number; height: number }
	>();
	let prevDoneKeys: Set<string> = new Set();

	function captureRow(key: string, selector: string) {
		if (!browser) return;
		const el = document.querySelector(selector);
		if (!el) return;
		const r = el.getBoundingClientRect();
		pendingFly.set(key, { left: r.left, top: r.top, width: r.width, height: r.height });
	}

	$effect(() => {
		const keys = new Set(view.done.map((d) => d.key));
		for (const key of keys) {
			if (prevDoneKeys.has(key)) continue;
			const from = pendingFly.get(key);
			if (!from) continue;
			pendingFly.delete(key);
			const dest = document.querySelector(`[data-today-done="${key}"]`);
			flyFromRect(dest, from);
		}
		prevDoneKeys = keys;
	});

	function markHintSeen() {
		if (!hintVisible) return;
		hintVisible = false;
		if (browser) {
			try {
				localStorage.setItem(HINT_KEY, '1');
			} catch {
				// storage unavailable
			}
		}
	}

	async function flyBack(
		key: string,
		fromSelector: string,
		toSelector: string,
		run: () => Promise<unknown>
	) {
		captureRow(key, fromSelector);
		await run();
		await tick();
		const from = pendingFly.get(key);
		pendingFly.delete(key);
		const dest = document.querySelector(toSelector);
		if (from && dest) flyFromRect(dest, from);
	}

	function handleTaskClick(task: Task) {
		modalsActions.openEditTask(task);
	}

	async function handleTaskStatusChange(taskId: string, newStatus: Task['status']) {
		const key = `task:${taskId}`;
		try {
			if (newStatus === 'done') {
				captureRow(key, `[data-today-row="${key}"]`);
				markHintSeen();
				await tasksActions.moveTask(taskId, newStatus);
			} else {
				// Undone from Done today — fly it back to its section.
				await flyBack(key, `[data-today-done="${key}"]`, `[data-today-row="${key}"]`, () =>
					tasksActions.moveTask(taskId, newStatus)
				);
			}
		} catch (err) {
			pendingFly.delete(key);
			console.error('Failed to update task status:', err);
		}
	}

	function handleHabitToggle(habit: Habit, willBeComplete: boolean) {
		if (willBeComplete) captureRow(`habit:${habit.id}`, `[data-today-row="habit:${habit.id}"]`);
	}

	async function undoHabit(habit: Habit) {
		const key = `habit:${habit.id}`;
		try {
			await flyBack(key, `[data-today-done="${key}"]`, `[data-today-row="${key}"]`, () =>
				habitsActions.deleteDailyCompletions(habit.id, new Date())
			);
		} catch (err) {
			pendingFly.delete(key);
			console.error('Failed to undo habit:', err);
		}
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
</script>

<div
	class="container mx-auto flex h-full max-w-3xl flex-col overflow-y-auto px-4 pb-[calc(7.5rem+env(safe-area-inset-bottom))] pt-4 sm:px-6"
>
	<header class="mb-3 flex items-baseline justify-between gap-2 px-1">
		<h1 class="text-lg font-semibold tracking-tight">{m.today_title()}</h1>
		{#if view.doneTodayCount > 0}
			<span class="text-xs font-medium text-muted-foreground">
				{m.today_done_count({ count: view.doneTodayCount })}
			</span>
		{/if}
	</header>

	{#if tasksLoading}
		<div class="space-y-2">
			{#each Array(4) as _}
				<div class="h-12 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-800"></div>
			{/each}
		</div>
	{:else}
		{#if hintVisible && hasOpenTasks}
			<p class="mb-2 px-1 text-xs text-muted-foreground">{m.today_one_tap_hint()}</p>
		{/if}

		<!-- Habits lead: they are the daily ritual and get pushed off-screen when a day has several tasks -->
		{#if view.habits.length > 0}
			<section class="mb-3" aria-label={m.today_section_habits()}>
				<h2 class="today-label text-muted-foreground">{m.today_section_habits()}</h2>
				<div class="space-y-2">
					{#each view.habits as habit (habit.id)}
						<div data-today-row={`habit:${habit.id}`}>
							<HabitRow
								{habit}
								completions={completions[habit.id] || []}
								onToggle={(willBeComplete) => handleHabitToggle(habit, willBeComplete)}
							/>
						</div>
					{/each}
				</div>
			</section>
		{/if}

		{#if view.overdue.length > 0}
			{@render taskSection(m.today_section_overdue(), view.overdue, 'text-destructive')}
		{/if}
		{#if view.dueToday.length > 0}
			{@render taskSection(m.today_section_due_today(), view.dueToday, 'text-muted-foreground')}
		{/if}
		{#if view.comingUp.length > 0}
			{@render taskSection(m.today_section_coming_up(), view.comingUp, 'text-muted-foreground')}
		{/if}

		{#if isEmpty}
			<p class="py-10 text-center text-sm text-muted-foreground">{m.home_all_clear()}</p>
		{:else if !hasOpenTasks && view.habits.length === 0 && view.done.length > 0}
			<p class="py-4 text-center text-sm text-muted-foreground">{m.home_all_clear()}</p>
		{/if}

		{#if view.done.length > 0}
			<section class="mt-2" aria-label={m.today_section_done()}>
				<h2 class="today-label text-muted-foreground">{m.today_section_done()}</h2>
				<div class="overflow-hidden rounded-xl border border-border bg-card">
					{#each view.done as entry (entry.key)}
						<div data-today-done={entry.key} class="border-b border-border/60 last:border-0">
							{#if entry.kind === 'task'}
								<TaskListItem
									task={entry.task}
									{projects}
									compact
									oneTapDone
									hideDue
									onTaskClick={handleTaskClick}
									onTaskStatusChange={handleTaskStatusChange}
								/>
							{:else}
								<TodayDoneHabitRow habit={entry.habit} onUndo={() => undoHabit(entry.habit)} />
							{/if}
						</div>
					{/each}
				</div>
			</section>
		{/if}
	{/if}
</div>

{#snippet taskSection(title: string, list: Task[], tone: string)}
	<section class="mb-3" aria-label={title}>
		<h2 class="today-label {tone}">{title}</h2>
		<div class="overflow-hidden rounded-xl border border-border bg-card">
			{#each list as task (task.id)}
				<div data-today-row={`task:${task.id}`} class="border-b border-border/60 last:border-0">
					<TaskListItem
						{task}
						{projects}
						compact
						oneTapDone
						onTaskClick={handleTaskClick}
						onTaskStatusChange={handleTaskStatusChange}
					/>
				</div>
			{/each}
		</div>
	</section>
{/snippet}

{#if active}
	<!-- Edit Task Modal (for when user taps a task on the Today list) -->
	<CreateTaskModal
		open={getShowEditTask()}
		onClose={() => modalsActions.closeEditTask()}
		task={getEditingTask()}
		onUpdateTask={handleTaskUpdate}
		onDeleteTask={handleTaskDelete}
		{projects}
	/>
{/if}

<style>
	.today-label {
		margin: 0 0 0.375rem;
		padding: 0 0.25rem;
		font-size: 11px;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}
</style>

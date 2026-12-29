<script lang="ts">
	import { TasksStatusOptions, type TasksRecord as Task } from '$lib/types';
	import {
		Layers,
		TriangleAlert,
		SignalLow,
		SignalMedium,
		SignalHigh,
		CircleDot,
		CircleDashed,
		CircleCheckBig,
		Calendar,
		Bell
	} from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import * as Tooltip from '$lib/components/ui/tooltip';
	import {
		type DueInfo,
		getTextColorClass,
		formatDueDate,
		getPriorityIcon,
		getPriorityColor
	} from '$lib/utils/utils';
	import * as m from '$lib/paraglide/messages';
	import { modalsActions } from '$lib/stores/modals.svelte';
	import { impactFeedback } from '@tauri-apps/plugin-haptics';
	import TaskDescription from './TaskDescription.svelte';
	import { vibrate } from '$lib/utils/motion';

	let {
		task,
		onTaskClick,
		onTaskStatusChange,
		onTaskUpdate,
		onTaskDelete,
		projects = [],
		isDragging = false,
		onDragSetup,
		onDragCleanup,
		showArchived = false,
		compact = false,
		/** Checkbox completes directly (todo/in-progress → done, done → todo) instead of cycling through in-progress — Today list. */
		oneTapDone = false,
		/** Done today rows hide the due-date chip: no overdue red on something already finished. */
		hideDue = false
	}: {
		task: Task;
		onTaskClick?: (task: Task) => void;
		onTaskStatusChange?: (taskId: string, newStatus: Task['status']) => void;
		onTaskUpdate?: (taskId: string, updatedTask: Task) => void;
		onTaskDelete?: (taskId: string) => void;
		projects?: any[];
		isDragging?: boolean;
		onDragSetup?: (element: HTMLElement) => void;
		onDragCleanup?: () => void;
		showArchived?: boolean;
		compact?: boolean;
		oneTapDone?: boolean;
		hideDue?: boolean;
	} = $props();

	let itemElement: HTMLElement;
	let popping = $state(false);
	let popTimer: ReturnType<typeof setTimeout> | undefined;

	function popStatusIcon() {
		popping = false;
		clearTimeout(popTimer);
		requestAnimationFrame(() => {
			popping = true;
			popTimer = setTimeout(() => (popping = false), 560);
		});
	}

	// Setup drag when element is available
	$effect(() => {
		if (itemElement && onDragSetup) {
			onDragSetup(itemElement);
		}

		return () => {
			onDragCleanup?.();
		};
	});

	function handleClick() {
		if (onTaskClick) {
			onTaskClick(task);
		} else {
			modalsActions.openEditTask(task);
		}
	}

	function handleTaskUpdate(taskId: string, updatedTask: Task) {
		onTaskUpdate?.(taskId, updatedTask);
		modalsActions.closeEditTask();
	}

	const dueInfo: DueInfo | undefined = $derived(formatDueDate(task.dueDate, task));

	function handleStatusChange() {
		if ('__TAURI_INTERNALS__' in window || '__TAURI__' in window) {
			impactFeedback('medium');
		} else {
			vibrate(12);
		}
		if (oneTapDone) {
			const next = task.status === 'done' ? TasksStatusOptions.todo : TasksStatusOptions.done;
			if (next === TasksStatusOptions.done) popStatusIcon();
			onTaskStatusChange?.(task.id, next);
		} else if (task.status === 'todo') {
			onTaskStatusChange?.(task.id, TasksStatusOptions['in-progress']);
		} else if (task.status === 'in-progress') {
			popStatusIcon();
			onTaskStatusChange?.(task.id, TasksStatusOptions.done);
		} else if (task.status === 'done') {
			onTaskStatusChange?.(task.id, TasksStatusOptions.todo);
		}
	}

	function changeTaskStatus(newStatus: Task['status']) {
		onTaskStatusChange?.(task.id, newStatus);
	}
</script>

<div
	bind:this={itemElement}
	data-task-id={task.id}
	class="group relative flex w-full cursor-pointer items-center gap-4 rounded-md px-2 py-2 transition-all duration-200 hover:bg-muted/50 {isDragging
		? 'scale-95 opacity-50'
		: ''}"
	onclick={handleClick}
	onkeydown={(e) => {
		// Activate the row with keyboard, matching the click behavior
		if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			handleClick();
		}
	}}
	role="button"
	tabindex="0"
>
	<!-- Status Checkbox -->
	<Button
		variant="ghost"
		size="icon"
		class="hitbox relative h-5 w-5"
		onclick={(e) => {
			e.stopPropagation();
			handleStatusChange();
		}}
	>
		<span class="flex items-center justify-center {popping ? 'status-pop' : ''}">
			{#if task.status === 'done'}
				<CircleCheckBig class="text-primary" />
			{:else if task.status === 'in-progress'}
				<CircleDot class="text-orange-500" />
			{:else}
				<CircleDashed class="text-muted-foreground" />
			{/if}
		</span>
	</Button>

	<!-- Priority Signal -->
	<div class="flex w-5 flex-shrink-0 items-center">
		{#if task.priority}
			{@const PriorityIcon = getPriorityIcon(task.priority)}
			<PriorityIcon size={24} class={getPriorityColor(task.priority)} />
		{/if}
	</div>

	<!-- Task Title and Content -->
	<div class="min-w-0 flex-1">
		<div class="flex items-start gap-3">
			<div class="min-w-0 flex-1">
				<h3
					class="truncate text-sm font-medium leading-relaxed text-card-foreground
          {task.status === 'done' ? 'line-through opacity-60' : ''}"
				>
					{task.title}
				</h3>
				{#if task.description && !compact}
					<div class="mt-1 line-clamp-2 max-h-8 overflow-hidden text-xs text-muted-foreground">
						<TaskDescription description={task.description} editable={false} />
					</div>
				{:else if task.description && compact}
					<span class="mt-0.5 text-[10px] text-zinc-300 dark:text-zinc-500" title="Has details"
						>···</span
					>
				{/if}
			</div>
		</div>
	</div>

	<!-- Reminder indicator -->
	<div class="flex flex-shrink-0 items-center gap-2">
		{#if task.reminderEnabled}
			<Tooltip.Provider>
				<Tooltip.Root>
					<Tooltip.Trigger>
						<Bell size={14} class="text-amber-500" />
					</Tooltip.Trigger>
					<Tooltip.Content class="border-none">
						<p>{m.task_reminder_set()}</p>
					</Tooltip.Content>
				</Tooltip.Root>
			</Tooltip.Provider>
		{/if}
	</div>

	<!-- Project Badge -->
	{#if task.projectId}
		{@const project = projects.find((p) => p.id === task.projectId)}
		{#if project}
			<Tooltip.Provider>
				<Tooltip.Root>
					<Tooltip.Trigger>
						<div class="flex items-center gap-1">
							<Layers size={14} class={getTextColorClass(project.color)} />
							<span class="hidden max-w-24 truncate text-xs text-muted-foreground md:inline">
								{project.name}
							</span>
						</div>
					</Tooltip.Trigger>
					<Tooltip.Content class="border-none">
						<p>{project.name}</p>
					</Tooltip.Content>
				</Tooltip.Root>
			</Tooltip.Provider>
		{/if}
	{/if}

	<!-- Due Date -->
	<div class="flex min-w-0 flex-shrink-0 items-center gap-2">
		{#if task.dueDate && !hideDue}
			{#if dueInfo.isOverdue}
				<Calendar size={14} class="text-destructive" />
			{:else}
				<Calendar size={14} class="text-muted-foreground" />
			{/if}
			<div
				class="text-xs font-medium {dueInfo.isOverdue
					? 'text-destructive'
					: 'text-muted-foreground'} whitespace-nowrap"
			>
				{dueInfo.text}
			</div>
		{:else}
			<div class="hidden w-16 sm:block"></div>
		{/if}
	</div>

	<!-- Unarchive Button (always visible, far right) -->
	{#if showArchived && task.status === 'archived'}
		<div class="ml-2 flex items-center">
			<Tooltip.Provider>
				<Tooltip.Root>
					<Tooltip.Trigger>
						<Button
							variant="ghost"
							size="icon"
							aria-label="Unarchive task"
							onclick={(e) => {
								e.stopPropagation();
								onTaskStatusChange?.(task.id, TasksStatusOptions.todo);
							}}
						>
							<svg
								class="h-5 w-5 text-blue-600 dark:text-blue-400"
								fill="none"
								stroke="currentColor"
								viewBox="0 0 24 24"
							>
								<path
									stroke-linecap="round"
									stroke-linejoin="round"
									stroke-width="2"
									d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6"
								></path>
							</svg>
						</Button>
					</Tooltip.Trigger>
					<Tooltip.Content>{m.task_unarchive()}</Tooltip.Content>
				</Tooltip.Root>
			</Tooltip.Provider>
		</div>
	{/if}
</div>

<style>
	/* 44px touch target without changing the visual box (FEAT-2 one-tap). */
	.hitbox::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 44px;
		height: 44px;
		transform: translate(-50%, -50%);
	}

	@keyframes status-pop {
		0% {
			transform: scale(0.8);
		}
		45% {
			transform: scale(1.25);
		}
		100% {
			transform: scale(1);
		}
	}

	.status-pop {
		animation: status-pop 430ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}
</style>

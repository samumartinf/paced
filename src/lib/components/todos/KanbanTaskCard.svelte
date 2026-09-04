<script lang="ts">
	import { TasksStatusOptions, type TasksRecord as Task } from '$lib/types';
	import {
		Tag,
		Layers,
		TriangleAlert,
		SignalLow,
		SignalMedium,
		SignalHigh,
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
	import TaskDescription from './TaskDescription.svelte';

	let {
		task,
		onTaskClick,
		onTaskUpdate,
		onTaskDelete,
		projects = [],
		isDragging = false,
		onTaskStatusChange,
		onDragSetup,
		onDragCleanup,
		showArchived = false
	}: {
		task: Task;
		onTaskClick?: (task: Task) => void;
		onTaskUpdate?: (taskId: string, updatedTask: Task) => void;
		onTaskDelete?: (taskId: string) => void;
		projects?: any[];
		isDragging?: boolean;
		onTaskStatusChange?: (taskId: string, newStatus: Task['status']) => void;
		onDragSetup?: (element: HTMLElement) => void;
		onDragCleanup?: () => void;
		showArchived?: boolean;
	} = $props();

	let cardElement: HTMLElement;

	// Setup drag when element is available
	$effect(() => {
		if (cardElement && onDragSetup) {
			onDragSetup(cardElement);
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

	function handleStatusChange() {
		if (task.status === 'todo') {
			onTaskStatusChange?.(task.id, TasksStatusOptions['in-progress']);
		} else if (task.status === 'in-progress') {
			onTaskStatusChange?.(task.id, TasksStatusOptions.done);
		} else if (task.status === 'done') {
			onTaskStatusChange?.(task.id, TasksStatusOptions.todo);
		}
	}

	function changeTaskStatus(newStatus: Task['status']) {
		onTaskStatusChange?.(task.id, newStatus);
	}

	const dueInfo: DueInfo | undefined = $derived(formatDueDate(task.dueDate, task));
</script>

<div
	bind:this={cardElement}
	data-task-id={task.id}
	role="button"
	tabindex="0"
	onclick={handleClick}
	onkeydown={(e) => {
		if (e.key === 'Enter' || e.key === ' ') {
			handleClick();
		}
	}}
	class="group relative cursor-pointer rounded-lg border border-border bg-card p-3 transition-all hover:scale-105 hover:shadow-md {isDragging
		? 'scale-95 opacity-50'
		: ''}"
>
	<!-- Unarchive Button (always visible, top-right) -->
	{#if showArchived && task.status === 'archived'}
		<div class="absolute right-2 top-2 z-10">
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

	<!-- Header Row: Priority + Task Title -->
	<div class="mb-3 flex items-center gap-3">
		<!-- Priority Signal -->
		<div class="flex items-center">
			{#if task.priority}
				{@const PriorityIcon = getPriorityIcon(task.priority)}
				<PriorityIcon size={20} class={getPriorityColor(task.priority)} />
			{/if}
		</div>

		<!-- Task Title -->
		<h3
			class="flex-1 font-medium leading-snug text-card-foreground {task.status === 'done'
				? 'line-through opacity-60'
				: ''}"
		>
			{task.title}
		</h3>
	</div>

	<!-- Task Description -->
	{#if task.description}
		<div class="mb-3 line-clamp-2 text-xs text-muted-foreground">
			<TaskDescription description={task.description} editable={false} />
		</div>
	{/if}

	<!-- Bottom Row: Project, Labels, Due Date -->
	<div class="flex items-center justify-between">
		<!-- Left side: Project and Labels -->
		<div class="flex flex-shrink-0 items-center gap-2">
			<!-- Reminder indicator -->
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

			<!-- Project -->
			{#if task.projectId}
				{@const project = projects.find((p) => p.id === task.projectId)}
				{#if project}
					<Tooltip.Provider>
						<Tooltip.Root>
							<Tooltip.Trigger>
								<div class="flex items-center gap-1">
									<Layers size={14} class={getTextColorClass(project.color)} />
									<span class="max-w-24 truncate text-muted-foreground">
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
		</div>

		<!-- Right side: Due Date -->
		<div class="flex flex-shrink-0 items-center gap-2">
			{#if task.dueDate}
				{#if dueInfo.isOverdue}
					<Calendar size={12} class="text-destructive" />
				{:else}
					<Calendar size={12} class="text-muted-foreground" />
				{/if}
				<div
					class="text-xs font-medium {dueInfo.isOverdue
						? 'text-destructive'
						: 'text-muted-foreground'} whitespace-nowrap"
				>
					{dueInfo.text}
				</div>
			{/if}

			{#if showArchived && task.status === 'archived'}
				<!-- removed old inline button -->
			{/if}
		</div>
	</div>
</div>

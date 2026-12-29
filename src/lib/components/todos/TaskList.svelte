<script lang="ts">
	import type { TasksRecord as Task } from '$lib/types';
	import TaskListItem from './TaskListItem.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { CircleDot, CircleDashed, CircleCheckBig, Plus, Archive } from '@lucide/svelte';
	import { PointerDragHandler, getElementAtPoint, findDropTarget } from '$lib/utils/touch-drag';
	import { slide, fade } from 'svelte/transition';
	import { flip } from 'svelte/animate';
	import { DUR } from '$lib/utils/motion';
	import { logger } from '$lib/utils/logger';
	import { quartOut } from 'svelte/easing';
	import * as m from '$lib/paraglide/messages';
	import { TasksStatusOptions } from '$lib/types';
	import { modalsActions } from '$lib/stores/modals.svelte';
	import { priorityRank, rotationOrder } from '$lib/utils/today';
	import { isRotateTasksEnabled } from '$lib/utils/rotate-preference';
	import { getUser } from '$lib/stores/auth-pocketbase.svelte';
	import { toLocalDateKey } from '$lib/utils/habit-progress';

	let {
		tasks,
		projects = [],
		onTaskClick,
		onTaskMove,
		onTaskUpdate,
		onTaskDelete,
		onArchiveDoneTasks,
		hasActiveFilters = false,
		isLoading = false,
		draggedTask = $bindable(),
		showArchived = false
	}: {
		tasks: Task[];
		projects?: any[];
		onTaskClick?: (task: Task) => void;
		onTaskMove: (taskId: string, newStatus: Task['status']) => void;
		onTaskUpdate?: (taskId: string, updatedTask: Task) => void;
		onTaskDelete?: (taskId: string) => void;
		onArchiveDoneTasks?: () => Promise<{ archivedCount: number }>;
		hasActiveFilters?: boolean;
		isLoading?: boolean;
		draggedTask?: Task | null;
		showArchived?: boolean;
	} = $props();

	// draggedTask is now bindable from parent
	let draggedElement = $state<HTMLElement | null>(null);
	let dragGhost = $state<HTMLElement | null>(null);
	let dragHandlers = new Map<string, PointerDragHandler>();

	// Accordion state for each section
	let expandedSections = $state({
		todo: true,
		'in-progress': true,
		done: false, // Collapse done section by default to save space
		archived: true // Show archived section by default when viewing archived tasks
	});

	// Priority tiers first (urgent > high > medium > low); inside a tier the
	// rotation carousel when Settings → Today turns it on, otherwise the order
	// the caller gave (docs/design/today-view.md §4).
	const sortTasksByPriority = (taskList: Task[]) => {
		const rotate = isRotateTasksEnabled();
		const userId = getUser()?.id ?? '';
		const dayKey = toLocalDateKey(new Date());
		const ranks = [...new Set(taskList.map((t) => priorityRank(t.priority)))].sort((a, b) => b - a);
		const out: Task[] = [];
		for (const rank of ranks) {
			const group = taskList.filter((t) => priorityRank(t.priority) === rank);
			out.push(...(rotate ? rotationOrder(group, userId, dayKey) : group));
		}
		return out;
	};

	// Group tasks by status and sort by priority
	const tasksByStatus = $derived(() => {
		const groups = {
			todo: sortTasksByPriority(tasks.filter((task) => task.status === 'todo')),
			'in-progress': sortTasksByPriority(tasks.filter((task) => task.status === 'in-progress')),
			done: sortTasksByPriority(tasks.filter((task) => task.status === 'done')),
			archived: sortTasksByPriority(tasks.filter((task) => task.status === 'archived'))
		};
		return groups;
	});

	function getAllStatusConfig() {
		return [
			{
				key: 'todo' as const,
				title: m.todos_status_todo(),
				count: () => tasksByStatus().todo.length,
				color: 'text-zinc-600 dark:text-zinc-400',
				bgColor: 'bg-zinc-100 dark:bg-zinc-800',
				icon: CircleDashed
			},
			{
				key: 'in-progress' as const,
				title: m.todos_status_in_progress(),
				count: () => tasksByStatus()['in-progress'].length,
				color: 'text-orange-500',
				bgColor: 'bg-orange-100 dark:bg-orange-900/30',
				icon: CircleDot
			},
			{
				key: 'done' as const,
				title: m.todos_status_done(),
				count: () => tasksByStatus().done.length,
				color: 'text-blue-500',
				bgColor: 'bg-blue-100 dark:bg-blue-900/30',
				icon: CircleCheckBig
			},
			{
				key: 'archived' as const,
				title: m.todos_status_archived(),
				count: () => tasksByStatus().archived.length,
				color: 'text-gray-400',
				bgColor: 'bg-gray-50 dark:bg-gray-900',
				icon: Archive
			}
		];
	}

	let allStatusConfig = $derived(getAllStatusConfig());

	// Filter status config based on showArchived prop
	const statusConfig = $derived(
		showArchived
			? allStatusConfig.filter((status) => status.key === 'archived')
			: allStatusConfig.filter((status) => status.key !== 'archived')
	);

	function createDragGhost(element: HTMLElement): HTMLElement {
		const ghost = element.cloneNode(true) as HTMLElement;
		ghost.style.position = 'fixed';
		ghost.style.pointerEvents = 'none';
		ghost.style.zIndex = '9999';
		ghost.style.transform = 'rotate(2deg) scale(1.05) translateY(-10px)';
		ghost.style.opacity = '0.9';
		ghost.style.boxShadow = '0 25px 50px -12px rgba(0, 0, 0, 0.5)';
		ghost.style.transition = 'none';
		ghost.style.width = `${element.offsetWidth}px`;
		ghost.style.backgroundColor = 'rgb(var(--card))';
		ghost.style.border = '2px solid rgb(var(--primary))';
		document.body.appendChild(ghost);
		return ghost;
	}

	function updateGhostPosition(ghost: HTMLElement, clientX: number, clientY: number) {
		const rect = ghost.getBoundingClientRect();
		ghost.style.left = `${clientX - rect.width / 2}px`;
		ghost.style.top = `${clientY - rect.height / 2}px`;
	}

	function removeDragGhost() {
		if (dragGhost) {
			try {
				if (dragGhost.parentNode) {
					dragGhost.parentNode.removeChild(dragGhost);
				}
			} catch (error) {
				console.warn('Error removing drag ghost:', error);
			} finally {
				dragGhost = null;
			}
		}
	}

	function handleDragStart(task: Task, element: HTMLElement) {
		removeDragGhost();

		draggedTask = task;
		draggedElement = element;
		element.style.opacity = '0.3';
		element.style.transform = 'scale(0.95)';
		dragGhost = createDragGhost(element);
	}

	function handleDragMove(clientX: number, clientY: number) {
		if (dragGhost) {
			updateGhostPosition(dragGhost, clientX, clientY);
		}
	}

	function handleDragEnd(clientX: number, clientY: number) {
		try {
			if (draggedTask) {
				const elementUnder = getElementAtPoint(clientX, clientY);
				const dropZone = findDropTarget(elementUnder, '[data-drop-status]');

				if (dropZone) {
					const newStatus = dropZone.getAttribute('data-drop-status') as Task['status'];
					if (newStatus && newStatus !== draggedTask.status) {
						onTaskMove(draggedTask.id, newStatus);
					}
				}
			}
		} catch (error) {
			console.warn('Error in drag end:', error);
		} finally {
			if (draggedElement) {
				draggedElement.style.opacity = '';
				draggedElement.style.transform = '';
				draggedElement = null;
			}
			removeDragGhost();
			draggedTask = null;
		}
	}

	function setupDrag(element: HTMLElement, task: Task) {
		cleanupDrag(task.id);

		const handler = new PointerDragHandler(element, {
			threshold: 15,
			delay: 300,
			onDragStart: () => handleDragStart(task, element),
			onDragMove: (clientX, clientY) => handleDragMove(clientX, clientY),
			onDragEnd: (clientX, clientY) => handleDragEnd(clientX, clientY)
		});

		dragHandlers.set(task.id, handler);
	}

	function cleanupDrag(taskId: string) {
		const handler = dragHandlers.get(taskId);
		if (handler) {
			handler.destroy();
			dragHandlers.delete(taskId);
		}
	}

	function toggleSection(sectionKey: keyof typeof expandedSections) {
		expandedSections[sectionKey] = !expandedSections[sectionKey];
	}

	// Cleanup on unmount and ensure no ghost elements are left behind
	$effect(() => {
		const handleVisibilityChange = () => {
			if (document.hidden) {
				if (draggedElement) {
					draggedElement.style.opacity = '';
					draggedElement.style.transform = '';
					draggedElement = null;
				}
				removeDragGhost();
				draggedTask = null;
			}
		};

		document.addEventListener('visibilitychange', handleVisibilityChange);

		return () => {
			dragHandlers.forEach((handler) => handler.destroy());
			dragHandlers.clear();

			removeDragGhost();

			if (draggedElement) {
				draggedElement.style.opacity = '';
				draggedElement.style.transform = '';
			}
			draggedElement = null;
			draggedTask = null;

			document.removeEventListener('visibilitychange', handleVisibilityChange);
		};
	});
</script>

<div class="flex h-full w-full flex-col">
	<!-- Content -->
	<div
		class="touch-scroll scrollbar-hide min-h-0 w-full flex-1 overflow-y-auto overflow-x-hidden pb-[calc(6.5rem+env(safe-area-inset-bottom))]"
	>
		{#if tasks.length > 0 || (hasActiveFilters && tasks.length === 0) || showArchived}
			{#each statusConfig as status (status.key)}
				<!-- Accordion Container with drop zone styling -->
				<div
					role="button"
					tabindex="0"
					class="mb-2 rounded-lg border-2 border-dashed transition-colors duration-200 sm:mb-4 {draggedTask &&
					draggedTask.status !== status.key
						? 'border-blue-400 bg-blue-100 shadow-lg shadow-blue-500/20 dark:border-blue-500 dark:bg-blue-900/60'
						: 'border-transparent'}"
					data-drop-status={status.key}
				>
					<!-- Status Group Header (Collapsible) -->
					<div
						role="button"
						tabindex="0"
						class="sticky top-0 z-10 rounded-lg bg-zinc-100 backdrop-blur-sm transition-all duration-200 dark:bg-zinc-800"
					>
						<button
							aria-label={status.title}
							onclick={() => toggleSection(status.key)}
							class="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800/50"
						>
							<!-- Expand/Collapse Icon -->
							<svg
								class="h-4 w-4 text-gray-500 transition-transform dark:text-gray-400 {expandedSections[
									status.key
								]
									? 'rotate-90'
									: ''}"
								fill="none"
								stroke="currentColor"
								viewBox="0 0 24 24"
							>
								<path
									stroke-linecap="round"
									stroke-linejoin="round"
									stroke-width="2"
									d="M9 5l7 7-7 7"
								></path>
							</svg>

							<!-- Status Indicator -->
							<div class="h-2 w-2 rounded-full {status.color.replace('text-', 'bg-')}"></div>

							<!-- Status Title and Count -->
							<div class="flex items-center gap-3 text-gray-900 dark:text-gray-100">
								<status.icon size={20} class={status.color} />
								<span class="text-lg font-semibold">{status.title}</span>
								<span
									class="text-xs text-gray-500 dark:text-gray-400 {status.bgColor} rounded-full px-2 py-1 font-medium"
								>
									{status.count()}
								</span>
							</div>

							<!-- Spacer -->
							<div class="flex-1"></div>

							<!-- Archive Button for Done section -->
							{#if status.key === 'done' && tasksByStatus().done.length > 0 && onArchiveDoneTasks}
								<Button
									variant="ghost"
									size="sm"
									class="mr-2 h-8 px-3 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
									onclick={async () => {
										try {
											const result = await onArchiveDoneTasks();
											if (result.archivedCount > 0) {
												logger.debug(`Archived ${result.archivedCount} tasks`);
											}
										} catch (error) {
											console.error('Failed to archive tasks:', error);
										}
									}}
								>
									<Archive class="mr-1 h-4 w-4" />
									Archive
								</Button>
							{/if}

							<!-- Drop Zone Indicator (appears during drag) -->
							{#if draggedTask && draggedTask.status !== status.key}
								<div
									class="rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white shadow-lg dark:bg-blue-500"
								>
									Drop zone
								</div>
							{/if}
						</button>
					</div>

					<!-- Task Items (Collapsible) -->
					{#if expandedSections[status.key]}
						<div
							class="w-full pb-2 pl-3 pr-2 transition-all duration-200"
							transition:slide={{ duration: 300, easing: quartOut }}
						>
							<!-- Left border indicator -->
							<div class="border-l-2 border-zinc-200 border-opacity-20 dark:border-zinc-700">
								{#if isLoading}
									<!-- Skeleton loading state -->
									{#each Array(3) as _, i (i)}
										<div class="px-2 py-2">
											<div class="flex items-center gap-4">
												<Skeleton class="h-5 w-5 rounded-full" />
												<Skeleton class="h-5 w-5" />
												<div class="flex-1 space-y-2">
													<Skeleton class="h-4 w-3/4" />
													<Skeleton class="h-3 w-1/2" />
												</div>
												<div class="flex gap-2">
													<Skeleton class="h-4 w-4" />
													<Skeleton class="h-4 w-4" />
												</div>
												<Skeleton class="h-4 w-12" />
												<Skeleton class="h-4 w-4" />
											</div>
										</div>
									{/each}
								{:else}
									{#each tasksByStatus()[status.key] as task (task.id)}
										<div animate:flip={{ duration: DUR.base }} out:fade={{ duration: DUR.fast }}>
											<TaskListItem
												{task}
												{projects}
												{showArchived}
												isDragging={draggedTask?.id === task.id}
												onTaskClick={() => onTaskClick?.(task)}
												onTaskStatusChange={onTaskMove}
												{onTaskUpdate}
												{onTaskDelete}
												onDragSetup={(element) => setupDrag(element, task)}
												onDragCleanup={() => cleanupDrag(task.id)}
											/>
										</div>
									{/each}

									<!-- Empty state for each section -->
									{#if tasksByStatus()[status.key].length === 0}
										<div
											class="flex flex-col items-center justify-center py-8 text-center opacity-50"
										>
											<status.icon size={24} class={status.color} />
											<p class="mt-2 text-xs text-muted-foreground">
												No tasks. Drag tasks here or create new ones
											</p>
										</div>
									{/if}
								{/if}
							</div>
						</div>
					{/if}
				</div>
			{/each}
		{/if}

		<!-- Empty State (only show when no tasks exist AND no filters are active AND not loading) -->
		{#if !isLoading && tasks.length === 0 && !hasActiveFilters && !showArchived}
			<div class="flex h-full min-h-96 flex-col items-center justify-center px-4 text-center">
				<div
					class="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gray-100 dark:bg-zinc-800"
				>
					<svg class="h-8 w-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
						></path>
					</svg>
				</div>
				<h3 class="mb-2 text-lg font-semibold text-gray-900 dark:text-gray-100">No tasks yet</h3>
				<p class="mb-6 max-w-sm text-gray-500 dark:text-gray-400">
					{m.petty_pretty_mouse_chop()}
				</p>
				<div class="">
					<Button onclick={() => modalsActions.openCreateTask()} class="h-10 px-6">
						<Plus class="mr-2 h-4 w-4" />
						{m.drab_keen_pony_believe()}
					</Button>
				</div>
			</div>
		{/if}
	</div>
</div>

<script lang="ts">
	import type { TasksRecord as Task } from '$lib/types';
	import TaskListItem from './TaskListItem.svelte';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { Archive } from '@lucide/svelte';
	import { PointerDragHandler, getElementAtPoint, findDropTarget } from '$lib/utils/touch-drag';
	import * as m from '$lib/paraglide/messages';

	let {
		tasks,
		projects = [],
		onTaskClick,
		onTaskMove,
		onTaskUpdate,
		onTaskDelete,
		hasActiveFilters = false,
		isLoading = false,
		draggedTask = $bindable()
	}: {
		tasks: Task[];
		projects?: any[];
		onTaskClick?: (task: Task) => void;
		onTaskMove: (taskId: string, newStatus: Task['status']) => void;
		onTaskUpdate?: (taskId: string, updatedTask: Task) => void;
		onTaskDelete?: (taskId: string) => void;
		hasActiveFilters?: boolean;
		isLoading?: boolean;
		draggedTask?: Task | null;
	} = $props();

	let dragHandlers = new Map<string, PointerDragHandler>();
	let draggedElement = $state<HTMLElement | null>(null);
	let dragGhost = $state<HTMLElement | null>(null);

	// Group tasks by time period
	const groupedTasks = $derived.by(() => {
		const now = new Date();
		const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
		const weekStart = new Date(todayStart);
		weekStart.setDate(todayStart.getDate() - todayStart.getDay()); // Start of week (Sunday)

		const groups = {
			today: [] as Task[],
			thisWeek: [] as Task[],
			earlier: [] as Task[]
		};

		// Sort tasks by updated date (most recent first)
		const sortedTasks = [...tasks].sort((a, b) => {
			const dateA = new Date(a.updatedAt).getTime();
			const dateB = new Date(b.updatedAt).getTime();
			return dateB - dateA;
		});

		// Group tasks into time periods
		sortedTasks.forEach((task) => {
			const taskDate = new Date(task.updatedAt);

			if (taskDate >= todayStart) {
				groups.today.push(task);
			} else if (taskDate >= weekStart) {
				groups.thisWeek.push(task);
			} else {
				groups.earlier.push(task);
			}
		});

		return groups;
	});

	// Time period configurations
	const timePeriodConfig = $derived([
		{
			key: 'today' as const,
			title: 'Today',
			tasks: () => groupedTasks.today,
			color: 'text-blue-600 dark:text-blue-400',
			bgColor: 'bg-blue-100 dark:bg-blue-900/30'
		},
		{
			key: 'thisWeek' as const,
			title: 'This Week',
			tasks: () => groupedTasks.thisWeek,
			color: 'text-purple-600 dark:text-purple-400',
			bgColor: 'bg-purple-100 dark:bg-purple-900/30'
		},
		{
			key: 'earlier' as const,
			title: 'Earlier',
			tasks: () => groupedTasks.earlier,
			color: 'text-gray-600 dark:text-gray-400',
			bgColor: 'bg-gray-100 dark:bg-gray-800'
		}
	]);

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

	// Cleanup on unmount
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
	<div class="touch-scroll scrollbar-hide min-h-0 w-full flex-1 overflow-y-auto overflow-x-hidden">
		{#if tasks.length > 0 || (hasActiveFilters && tasks.length === 0)}
			{#each timePeriodConfig as period (period.key)}
				{@const periodTasks = period.tasks()}
				{#if periodTasks.length > 0}
					<!-- Time Period Section -->
					<div class="mb-6">
						<!-- Period Header -->
						<div class="sticky top-0 z-10 mb-3 backdrop-blur-sm">
							<div class="flex items-center gap-3 px-4 py-2">
								<div class="h-2 w-2 rounded-full {period.color.replace('text-', 'bg-')}"></div>
								<h2 class="text-lg font-semibold {period.color}">
									{period.title}
								</h2>
								<span
									class="text-xs {period.color} {period.bgColor} rounded-full px-2 py-1 font-medium"
								>
									{periodTasks.length}
								</span>
							</div>
							<div class="h-px bg-gradient-to-r from-transparent via-border to-transparent"></div>
						</div>

						<!-- Tasks List -->
						<div class="space-y-1 px-2">
							{#if isLoading}
								<!-- Skeleton loading state -->
								{#each Array(2) as _, i (i)}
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
								{#each periodTasks as task (task.id)}
									<TaskListItem
										{task}
										{projects}
										showArchived={true}
										isDragging={draggedTask?.id === task.id}
										onTaskClick={() => onTaskClick?.(task)}
										onTaskStatusChange={onTaskMove}
										{onTaskUpdate}
										{onTaskDelete}
										onDragSetup={(element) => setupDrag(element, task)}
										onDragCleanup={() => cleanupDrag(task.id)}
									/>
								{/each}
							{/if}
						</div>
					</div>
				{/if}
			{/each}
		{/if}

		<!-- Empty State -->
		{#if !isLoading && tasks.length === 0 && !hasActiveFilters}
			<div class="flex h-full min-h-96 flex-col items-center justify-center px-4 text-center">
				<div
					class="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gray-100 dark:bg-zinc-800"
				>
					<Archive class="h-8 w-8 text-gray-400" />
				</div>
				<h3 class="mb-2 text-lg font-semibold text-gray-900 dark:text-gray-100">
					No archived tasks
				</h3>
				<p class="max-w-sm text-gray-500 dark:text-gray-400">
					Tasks that you archive will appear here, organized by when they were last updated.
				</p>
			</div>
		{/if}

		<!-- Filtered Empty State -->
		{#if !isLoading && tasks.length === 0 && hasActiveFilters}
			<div class="flex h-full min-h-96 flex-col items-center justify-center px-4 text-center">
				<div
					class="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gray-100 dark:bg-zinc-800"
				>
					<Archive class="h-8 w-8 text-gray-400" />
				</div>
				<h3 class="mb-2 text-lg font-semibold text-gray-900 dark:text-gray-100">
					No matching archived tasks
				</h3>
				<p class="max-w-sm text-gray-500 dark:text-gray-400">
					Try adjusting your filters to see more archived tasks.
				</p>
			</div>
		{/if}
	</div>
</div>

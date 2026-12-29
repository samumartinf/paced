<script lang="ts">
	import type { TasksRecord as Task } from '$lib/types';
	import TaskListItem from './TaskListItem.svelte';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { Calendar, CalendarClock, CalendarDays } from '@lucide/svelte';
	import { PointerDragHandler, getElementAtPoint, findDropTarget } from '$lib/utils/touch-drag';
	import * as m from '$lib/paraglide/messages';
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

	// Group tasks by due date period
	const groupedTasks = $derived.by(() => {
		const now = new Date();
		const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
		const todayEnd = new Date(todayStart);
		todayEnd.setDate(todayEnd.getDate() + 1);

		const weekEnd = new Date(todayStart);
		weekEnd.setDate(weekEnd.getDate() + 7);

		const groups = {
			today: [] as Task[],
			thisWeek: [] as Task[],
			sometime: [] as Task[]
		};

		// Filter to only non-archived tasks
		const activeTasks = tasks.filter((task) => task.status !== 'archived');

		// Group tasks into time periods
		activeTasks.forEach((task) => {
			if (!task.dueDate) {
				groups.sometime.push(task);
				return;
			}

			const dueDate = new Date(task.dueDate);

			if (dueDate < todayEnd) {
				groups.today.push(task);
			} else if (dueDate < weekEnd) {
				groups.thisWeek.push(task);
			} else {
				groups.sometime.push(task);
			}
		});

		// Sort tasks within each group by priority tier; rotation carousel inside
		// a tier when Settings → Today turns it on (today-view.md §4).
		const rotate = isRotateTasksEnabled();
		const userId = getUser()?.id ?? '';
		const dayKey = toLocalDateKey(now);
		const orderTier = (list: Task[]) => {
			const ranks = [...new Set(list.map((t) => priorityRank(t.priority)))].sort((a, b) => b - a);
			const out: Task[] = [];
			for (const rank of ranks) {
				const group = list.filter((t) => priorityRank(t.priority) === rank);
				out.push(...(rotate ? rotationOrder(group, userId, dayKey) : group));
			}
			return out;
		};
		groups.today = orderTier(groups.today);
		groups.thisWeek = orderTier(groups.thisWeek);
		groups.sometime = orderTier(groups.sometime);

		return groups;
	});

	// Time period configurations
	const timePeriodConfig = $derived([
		{
			key: 'today' as const,
			title: m.timeline_today(),
			tasks: () => groupedTasks.today,
			color: 'text-red-600 dark:text-red-400',
			bgColor: 'bg-red-100 dark:bg-red-900/30',
			icon: CalendarClock
		},
		{
			key: 'thisWeek' as const,
			title: m.timeline_this_week(),
			tasks: () => groupedTasks.thisWeek,
			color: 'text-orange-600 dark:text-orange-400',
			bgColor: 'bg-orange-100 dark:bg-orange-900/30',
			icon: CalendarDays
		},
		{
			key: 'sometime' as const,
			title: m.timeline_sometime(),
			tasks: () => groupedTasks.sometime,
			color: 'text-blue-600 dark:text-blue-400',
			bgColor: 'bg-blue-100 dark:bg-blue-900/30',
			icon: Calendar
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
	<div
		class="touch-scroll scrollbar-hide min-h-0 w-full flex-1 overflow-y-auto overflow-x-hidden pb-[calc(6.5rem+env(safe-area-inset-bottom))]"
	>
		{#if tasks.length > 0 || (hasActiveFilters && tasks.length === 0)}
			{#each timePeriodConfig as period (period.key)}
				{@const periodTasks = period.tasks()}
				{#if periodTasks.length > 0}
					<!-- Time Period Section -->
					<div class="mb-6">
						<!-- Period Header -->
						<div class="sticky top-0 z-10 mb-3 backdrop-blur-sm">
							<div class="flex items-center gap-3 px-4 py-2">
								<period.icon class="h-5 w-5 {period.color}" />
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
										showArchived={false}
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
					<Calendar class="h-8 w-8 text-gray-400" />
				</div>
				<h3 class="mb-2 text-lg font-semibold text-gray-900 dark:text-gray-100">No tasks yet</h3>
				<p class="max-w-sm text-gray-500 dark:text-gray-400">
					Create your first task and set a due date to get started with time-based organization.
				</p>
			</div>
		{/if}

		<!-- Filtered Empty State -->
		{#if !isLoading && tasks.length === 0 && hasActiveFilters}
			<div class="flex h-full min-h-96 flex-col items-center justify-center px-4 text-center">
				<div
					class="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gray-100 dark:bg-zinc-800"
				>
					<Calendar class="h-8 w-8 text-gray-400" />
				</div>
				<h3 class="mb-2 text-lg font-semibold text-gray-900 dark:text-gray-100">
					No matching tasks
				</h3>
				<p class="max-w-sm text-gray-500 dark:text-gray-400">
					Try adjusting your filters to see more tasks.
				</p>
			</div>
		{/if}
	</div>
</div>

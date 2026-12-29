<script lang="ts">
	import type { TasksRecord as Task } from '$lib/types';
	import { priorityRank, rotationOrder } from '$lib/utils/today';
	import { isRotateTasksEnabled } from '$lib/utils/rotate-preference';
	import { getUser } from '$lib/stores/auth-pocketbase.svelte';
	import { toLocalDateKey } from '$lib/utils/habit-progress';
	import KanbanTaskCard from './KanbanTaskCard.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { CircleDot, CircleDashed, CircleCheckBig, Plus, Archive } from '@lucide/svelte';
	import { PointerDragHandler, getElementAtPoint, findDropTarget } from '$lib/utils/touch-drag';
	import { flip } from 'svelte/animate';
	import { fly } from 'svelte/transition';
	import { DUR, motion } from '$lib/utils/motion';
	import * as m from '$lib/paraglide/messages';
	import { toast } from 'svelte-sonner';
	import { modalsActions } from '$lib/stores/modals.svelte';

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

	// Board scroller: on phones it is a horizontal snap carousel, so a touch
	// drag has to auto-scroll it when the finger nears either edge.
	let boardEl = $state<HTMLDivElement | null>(null);
	let autoScrollRaf: number | null = null;
	let dragPointerX = 0;
	let dragPointerY = 0;
	let dragTargetStatus = $state<Task['status'] | null>(null);

	function stopAutoScroll() {
		if (autoScrollRaf !== null) cancelAnimationFrame(autoScrollRaf);
		autoScrollRaf = null;
	}

	function startAutoScroll() {
		stopAutoScroll();
		const step = () => {
			const el = boardEl;
			if (!el || !draggedTask) {
				stopAutoScroll();
				return;
			}
			if (el.scrollWidth > el.clientWidth + 1) {
				const rect = el.getBoundingClientRect();
				const edge = Math.max(56, Math.min(110, rect.width * 0.16));
				const maxSpeed = 12;
				let speed = 0;
				if (dragPointerX < rect.left + edge) {
					speed = -maxSpeed * Math.min(1, (rect.left + edge - dragPointerX) / edge);
				} else if (dragPointerX > rect.right - edge) {
					speed = maxSpeed * Math.min(1, (dragPointerX - (rect.right - edge)) / edge);
				}
				if (speed !== 0) el.scrollLeft += speed;
			}
			if (dragPointerX !== 0) dragTargetStatus = pickColumnStatus(dragPointerX, dragPointerY);
			autoScrollRaf = requestAnimationFrame(step);
		};
		autoScrollRaf = requestAnimationFrame(step);
	}

	function getAllColumns() {
		return [
			{
				id: 'todo',
				title: m.todos_status_todo(),
				status: 'todo' as Task['status'],
				icon: CircleDashed,
				iconColor: 'text-zinc-500 dark:text-zinc-400',
				borderColor: 'border-zinc-200 dark:border-zinc-700',
				bgColor: 'bg-zinc-50 dark:bg-zinc-800/50'
			},
			{
				id: 'in-progress',
				title: m.todos_status_in_progress(),
				status: 'in-progress' as Task['status'],
				icon: CircleDot,
				iconColor: 'text-orange-500',
				borderColor: 'border-orange-200 dark:border-orange-800',
				bgColor: 'bg-orange-50 dark:bg-orange-900/20'
			},
			{
				id: 'done',
				title: m.todos_status_done(),
				status: 'done' as Task['status'],
				icon: CircleCheckBig,
				iconColor: 'text-blue-500',
				borderColor: 'border-blue-200 dark:border-blue-800',
				bgColor: 'bg-blue-50 dark:bg-blue-900/20'
			},
			{
				id: 'archived',
				title: m.todos_status_archived(),
				status: 'archived' as Task['status'],
				icon: Archive,
				iconColor: 'text-gray-400',
				borderColor: 'border-gray-200 dark:border-gray-700',
				bgColor: 'bg-gray-50 dark:bg-gray-900/50'
			}
		];
	}

	let allColumns = $derived(getAllColumns());

	// Filter columns based on showArchived prop
	const columns = $derived(
		showArchived
			? allColumns.filter((col) => col.status === 'archived')
			: allColumns.filter((col) => col.status !== 'archived')
	);

	// Priority tiers first; inside a tier the rotation carousel when
	// Settings → Today turns it on (today-view.md §4).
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

	const columnTasks = $derived.by(() => {
		const tasksByStatus: Record<string, Task[]> = {};

		columns.forEach((column) => {
			const filteredTasks = tasks.filter((task) => task.status === column.status);
			tasksByStatus[column.status] = sortTasksByPriority(filteredTasks);
		});

		return tasksByStatus;
	});

	function createDragGhost(element: HTMLElement): HTMLElement {
		const ghost = element.cloneNode(true) as HTMLElement;
		ghost.style.position = 'fixed';
		ghost.style.pointerEvents = 'none';
		ghost.style.zIndex = '9999';
		ghost.style.transform = 'rotate(5deg) scale(1.05)';
		ghost.style.opacity = '0.9';
		ghost.style.boxShadow = '0 25px 50px -12px rgba(0, 0, 0, 0.5)';
		ghost.style.transition = 'none';
		ghost.style.width = `${element.offsetWidth}px`;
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

		// Free the carousel from snap while dragging so the board can follow the finger.
		if (boardEl && boardEl.scrollWidth > boardEl.clientWidth + 1) {
			boardEl.style.scrollSnapType = 'none';
		}
		dragPointerX = 0;
		dragPointerY = 0;
		dragTargetStatus = null;
		startAutoScroll();
	}

	// Column under the pointer; falls back to the nearest column horizontally so a
	// drop in the carousel's side padding still lands somewhere sensible.
	function pickColumnStatus(clientX: number, clientY: number): Task['status'] | null {
		const under = findDropTarget(getElementAtPoint(clientX, clientY), '[data-column-status]');
		const underStatus = under?.getAttribute('data-column-status');
		if (underStatus) return underStatus as Task['status'];

		const cols = boardEl
			? (Array.from(boardEl.querySelectorAll('[data-column-status]')) as HTMLElement[])
			: [];
		let best: HTMLElement | null = null;
		let bestDist = Infinity;
		for (const col of cols) {
			const rect = col.getBoundingClientRect();
			const dist =
				clientX < rect.left ? rect.left - clientX : clientX > rect.right ? clientX - rect.right : 0;
			if (dist < bestDist) {
				bestDist = dist;
				best = col;
			}
		}
		const bestStatus = best?.getAttribute('data-column-status');
		return bestStatus ? (bestStatus as Task['status']) : null;
	}

	function handleDragMove(clientX: number, clientY: number) {
		dragPointerX = clientX;
		dragPointerY = clientY;
		dragTargetStatus = pickColumnStatus(clientX, clientY);
		if (dragGhost) {
			updateGhostPosition(dragGhost, clientX, clientY);
		}
	}

	function handleDragEnd(clientX: number, clientY: number) {
		try {
			if (draggedTask) {
				const newStatus = pickColumnStatus(clientX, clientY);
				if (newStatus && newStatus !== draggedTask.status) {
					onTaskMove(draggedTask.id, newStatus);
				}
			}
		} catch (error) {
			console.warn('Error in drag end:', error);
		} finally {
			stopAutoScroll();
			dragTargetStatus = null;
			if (boardEl) boardEl.style.scrollSnapType = '';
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

<div class="flex h-full flex-col bg-background">
	<!-- Kanban Columns -->
	<div class="min-h-0 flex-1 overflow-hidden">
		<div
			class="mx-auto h-full max-w-7xl px-0 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-4 sm:px-6 sm:pt-6 lg:px-8"
		>
			<div
				bind:this={boardEl}
				class="scrollbar-hide flex h-full snap-x snap-mandatory justify-start gap-3 overflow-x-auto overscroll-x-contain px-[7.5vw] pb-2 sm:snap-none sm:justify-center sm:gap-6 sm:overflow-x-visible sm:px-0 sm:pb-0"
				style="max-width: 100%;"
			>
				{#each columns as column (column.id)}
					<div
						class="flex min-h-0 w-[85vw] max-w-sm shrink-0 snap-center flex-col sm:w-auto sm:min-w-0 sm:flex-1 sm:shrink"
						data-column-status={column.status}
					>
						<!-- Column Header -->
						<div class="mb-4 flex items-center justify-between px-1">
							<div class="flex items-center gap-3">
								<column.icon size={20} class={column.iconColor} />
								<h2 class="font-semibold text-gray-900 dark:text-gray-100">{column.title}</h2>
								<Badge
									variant="secondary"
									class="bg-gray-100 text-xs text-gray-600 dark:bg-gray-800 dark:text-gray-400"
								>
									{columnTasks[column.status]?.length || 0}
								</Badge>
							</div>

							<div class="flex items-center gap-2">
								<!-- Archive Button for Done column -->
								{#if column.status === 'done' && columnTasks[column.status]?.length > 0 && onArchiveDoneTasks}
									<Button
										variant="ghost"
										size="sm"
										class="h-8 px-3 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
										onclick={async () => {
											try {
												const result = await onArchiveDoneTasks();
												if (result.archivedCount > 0) {
													toast.success(`Archived ${result.archivedCount} tasks`);
												}
											} catch (error) {
												console.error('Failed to archive tasks:', error);
											}
										}}
									>
										<Archive class="mr-1 h-4 w-4" />
										{m.kanban_archive()}
									</Button>
								{/if}

								<!-- Add Task Button -->
								<Button
									variant="ghost"
									size="sm"
									class="h-8 w-8 p-0 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
									onclick={() => modalsActions.openCreateTask()}
								>
									<Plus class="h-4 w-4" />
								</Button>
							</div>
						</div>

						<!-- Column Content with proper scrolling -->
						<div class="relative min-h-0 flex-1">
							<div
								role="presentation"
								class="scrollbar-hide h-full overflow-y-auto rounded-lg border-2 p-3 transition-all duration-200 {draggedTask
									? dragTargetStatus === column.status && draggedTask.status !== column.status
										? 'border-dashed border-blue-400 bg-blue-50 dark:border-blue-600 dark:bg-blue-900/20'
										: 'border-dashed border-border/60'
									: 'border-transparent'}"
							>
								<div class="space-y-3">
									{#if isLoading}
										<!-- Skeleton loading state -->
										{#each Array(2) as _, i (i)}
											<div class="rounded-lg border border-border bg-card p-3">
												<!-- Header Row: Priority + Title -->
												<div class="mb-3 flex items-center gap-3">
													<Skeleton class="h-5 w-5" />
													<Skeleton class="h-4 w-3/4" />
												</div>

												<!-- Description -->
												<Skeleton class="mb-3 h-3 w-full" />

												<!-- Bottom Row: Icons and Date -->
												<div class="flex items-center justify-between">
													<div class="flex items-center gap-2">
														<Skeleton class="h-3 w-3" />
														<Skeleton class="h-3 w-3" />
													</div>
													<Skeleton class="h-3 w-8" />
												</div>
											</div>
										{/each}
									{:else}
										{#each columnTasks[column.status] || [] as task (task.id)}
											<div animate:flip={{ duration: DUR.base }}>
												<div in:fly={motion({ y: 10, duration: DUR.base })}>
													<KanbanTaskCard
														{task}
														{projects}
														{showArchived}
														{onTaskClick}
														{onTaskUpdate}
														{onTaskDelete}
														isDragging={draggedTask?.id === task.id}
														onTaskStatusChange={onTaskMove}
														onDragSetup={(element) => setupDrag(element, task)}
														onDragCleanup={() => cleanupDrag(task.id)}
													/>
												</div>
											</div>
										{/each}
									{/if}

									{#if !isLoading && !columnTasks[column.status]?.length}
										<div class="flex flex-col items-center justify-center py-12 text-center">
											<div
												class="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800"
											>
												<column.icon class="h-6 w-6 text-gray-400" />
											</div>
											<p class="mb-1 text-sm text-gray-500 dark:text-gray-400">
												{m.kanban_no_tasks()}
											</p>
											<p class="text-xs text-gray-400 dark:text-gray-500">
												{m.kanban_drag_hint_desktop()}
											</p>
										</div>
									{/if}
								</div>

								<!-- Drop zone hint when dragging -->
								{#if draggedTask && dragTargetStatus === column.status && draggedTask.status !== column.status}
									<div
										class="pointer-events-none absolute inset-0 flex items-center justify-center rounded-lg bg-blue-50/50 dark:bg-blue-900/50"
									>
										<div
											class="rounded-md bg-blue-500 px-3 py-1 text-sm font-medium text-white shadow-lg"
										>
											{m.kanban_drop_to_move({ title: column.title })}
										</div>
									</div>
								{/if}
							</div>
						</div>
					</div>
				{/each}
			</div>
		</div>
	</div>
</div>

<script lang="ts">
  import type { TasksRecord as Task } from '$lib/types';
  import KanbanTaskCard from './KanbanTaskCard.svelte';
  import { Button } from '$lib/components/ui/button';
  import { Badge } from '$lib/components/ui/badge';
  import { Skeleton } from '$lib/components/ui/skeleton';
  import { CircleDot, CircleDashed, CircleCheckBig, Plus, Archive } from '@lucide/svelte';
  import { PointerDragHandler, getElementAtPoint, findDropTarget } from '$lib/utils/touch-drag';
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
  const columns = $derived(showArchived
    ? allColumns.filter(col => col.status === 'archived')
    : allColumns.filter(col => col.status !== 'archived')
  );

  // Priority order for sorting (descending: urgent > high > medium > low)
  const priorityOrder = { urgent: 3, high: 2, medium: 1, low: 0 };

  // Helper function to sort tasks by priority (descending)
  const sortTasksByPriority = (taskList: Task[]) => {
    return [...taskList].sort((a, b) => {
      const priorityA = priorityOrder[a.priority as keyof typeof priorityOrder] ?? 0;
      const priorityB = priorityOrder[b.priority as keyof typeof priorityOrder] ?? 0;
      return priorityB - priorityA; // Descending order
    });
  };

  const columnTasks = $derived.by(() => {
    const tasksByStatus: Record<string, Task[]> = {};

    columns.forEach(column => {
      const filteredTasks = tasks.filter(task => task.status === column.status);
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
        const columnElement = findDropTarget(elementUnder, '[data-column-status]');

        if (columnElement) {
          const newStatus = columnElement.getAttribute('data-column-status') as Task['status'];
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
      dragHandlers.forEach(handler => handler.destroy());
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

<div class="h-full flex flex-col bg-background">
  <!-- Kanban Columns -->
  <div class="flex-1 min-h-0 overflow-hidden">
    <div class="h-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div
        class="flex gap-6 h-full justify-center"
        style="max-width: 100%;"
      >
        {#each columns as column (column.id)}
          <div
            class="flex-1 flex flex-col min-h-0 min-w-0 max-w-sm"
            data-column-status={column.status}
          >
              <!-- Column Header -->
              <div class="flex items-center justify-between mb-4 px-1">
                <div class="flex items-center gap-3">
                  <column.icon size={20} class={column.iconColor} />
                  <h2 class="font-semibold text-gray-900 dark:text-gray-100">{column.title}</h2>
                  <Badge variant="secondary" class="text-xs bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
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
                      <Archive class="w-4 h-4 mr-1" />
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
                    <Plus class="w-4 h-4" />
                  </Button>
                </div>
              </div>

              <!-- Column Content with proper scrolling -->
              <div class="flex-1 min-h-0 relative">
                <div
                  role="presentation"
                  class="border-2 border-dashed rounded-lg p-3 h-full overflow-y-auto scrollbar-hide transition-all duration-200 {column.borderColor} {draggedTask && draggedTask.status !== column.status ? 'border-blue-400 bg-blue-50 dark:border-blue-600 dark:bg-blue-900/20 border-solid' : ''}"
                >
                  <div class="space-y-3">
                    {#if isLoading}
                      <!-- Skeleton loading state -->
                      {#each Array(2) as _, i (i)}
                        <div class="bg-card border border-border rounded-lg p-3">
                          <!-- Header Row: Priority + Title -->
                          <div class="flex items-center gap-3 mb-3">
                            <Skeleton class="w-5 h-5" />
                            <Skeleton class="h-4 w-3/4" />
                          </div>

                          <!-- Description -->
                          <Skeleton class="h-3 w-full mb-3" />

                          <!-- Bottom Row: Icons and Date -->
                          <div class="flex items-center justify-between">
                            <div class="flex items-center gap-2">
                              <Skeleton class="w-3 h-3" />
                              <Skeleton class="w-3 h-3" />
                            </div>
                            <Skeleton class="w-8 h-3" />
                          </div>
                        </div>
                      {/each}
                    {:else}
                      {#each columnTasks[column.status] || [] as task (task.id)}
                        <KanbanTaskCard
                          {task}
                          {projects}
                          {showArchived}
                          {onTaskClick}
                          onTaskUpdate={onTaskUpdate}
                          onTaskDelete={onTaskDelete}
                          isDragging={draggedTask?.id === task.id}
                          onTaskStatusChange={onTaskMove}
                          onDragSetup={(element) => setupDrag(element, task)}
                          onDragCleanup={() => cleanupDrag(task.id)}
                        />
                      {/each}
                    {/if}

                    {#if !isLoading && !columnTasks[column.status]?.length}
                      <div class="flex flex-col items-center justify-center py-12 text-center">
                        <div class="w-12 h-12 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mb-3">
                          <column.icon class="w-6 h-6 text-gray-400" />
                        </div>
                        <p class="text-sm text-gray-500 dark:text-gray-400 mb-1">{m.kanban_no_tasks()}</p>
                        <p class="text-xs text-gray-400 dark:text-gray-500">
                          {m.kanban_drag_hint_desktop()}
                        </p>
                      </div>
                    {/if}
                  </div>

                  <!-- Drop zone hint when dragging -->
                  {#if draggedTask && draggedTask.status !== column.status}
                    <div class="absolute inset-0 flex items-center justify-center pointer-events-none bg-blue-50/50 dark:bg-blue-900/50 rounded-lg">
                      <div class="bg-blue-500 text-white px-3 py-1 rounded-md text-sm font-medium shadow-lg">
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
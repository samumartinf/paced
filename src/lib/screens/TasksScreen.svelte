<script lang="ts">
	import type { TasksRecord as Task, ProjectsRecord as Project } from '$lib/types';
	import {
		getTasks,
		getProjects,
		getIsInitialLoading,
		tasksActions
	} from '$lib/stores/tasks.svelte';
	import TaskList from '$lib/components/todos/TaskList.svelte';
	import KanbanBoard from '$lib/components/todos/KanbanBoard.svelte';
	import DueDateTaskList from '$lib/components/todos/DueDateTaskList.svelte';
	import CreateTaskModal from '$lib/components/todos/CreateTaskModal.svelte';
	import CreateProjectModal from '$lib/components/todos/CreateProjectModal.svelte';
	import ShareProjectSheet from '$lib/components/todos/ShareProjectSheet.svelte';
	import {
		getShowCreateTask,
		getShowCreateProject,
		getShowEditTask,
		getEditingProject,
		getEditingTask,
		getSharingProject,
		getDefaultProjectId,
		getDefaultPriority,
		modalsActions
	} from '$lib/stores/modals.svelte';

	import { dockActions } from '$lib/stores/dock.svelte';
	import TodosHeader from '$lib/components/todos/TodosHeader.svelte';
	import * as m from '$lib/paraglide/messages';

	/** True while this pane is the visible one — the dock and modals follow it. */
	let { active = true }: { active?: boolean } = $props();

	// Filter persistence keys
	const FILTER_STORAGE_KEY = 'todos-filters';

	// Helper functions for localStorage
	function saveFiltersToStorage() {
		if (typeof window !== 'undefined') {
			const filterState = {
				selectedProjectId,
				selectedPriority,
				searchQuery,
				currentView
			};
			localStorage.setItem(FILTER_STORAGE_KEY, JSON.stringify(filterState));
		}
	}

	function loadFiltersFromStorage() {
		if (typeof window !== 'undefined') {
			try {
				const stored = localStorage.getItem(FILTER_STORAGE_KEY);
				if (stored) {
					const filterState = JSON.parse(stored);
					selectedProjectId = filterState.selectedProjectId || undefined;
					selectedPriority = filterState.selectedPriority || undefined;
					searchQuery = filterState.searchQuery || '';
					currentView = filterState.currentView || 'duedate';
				}
			} catch (error) {
				console.warn('Failed to load filters from localStorage:', error);
			}
		}
	}

	let currentView = $state<'list' | 'kanban' | 'duedate'>('duedate');
	let selectedProjectId = $state<string | undefined>(undefined);
	let selectedPriority = $state<Task['priority'] | undefined>(undefined);
	let draggedTask = $state<Task | null>(null);
	$inspect(draggedTask);
	let searchQuery = $state('');

	// Get reactive state from store
	let allTasks = $derived(getTasks());
	let currentProjects = $derived(getProjects());
	let isLoading = $derived(getIsInitialLoading()); // Use initial loading for skeletons
	let doneTasks = $derived(allTasks.filter((t) => t.status === 'done'));

	// The dock carries the page's actions: plus (create task, wide screens use
	// the header button instead) and archive (timeline view with done tasks).
	$effect(() => {
		if (!active) return;
		dockActions.setPlus({
			action: () => modalsActions.openCreateTask(selectedProjectId, selectedPriority),
			label: m.todos_header_add_task(),
			hideOnWide: true
		});
		return () => dockActions.setPlus(null);
	});

	$effect(() => {
		if (!active) return;
		dockActions.setArchiveVisible(currentView === 'duedate' && doneTasks.length > 0);
		return () => dockActions.setArchiveVisible(false);
	});

	// Filter tasks based on selected filters and search
	let currentTasks = $derived.by(() => {
		let filtered = allTasks;

		// Apply search filter
		if (searchQuery.trim()) {
			const query = searchQuery.toLowerCase().trim();
			filtered = filtered.filter((task) => {
				const project = currentProjects.find((project) => project.id === task.projectId);
				const titleMatch = task.title.toLowerCase().includes(query);
				const descriptionMatch = task.description?.toLowerCase().includes(query) || false;
				const projectMatch = project?.name.toLowerCase().includes(query) || false;

				return titleMatch || descriptionMatch || projectMatch;
			});
		}

		// Apply project filter
		if (selectedProjectId) {
			filtered = filtered.filter((task) => task.projectId === selectedProjectId);
		}

		// Apply priority filter
		if (selectedPriority) {
			filtered = filtered.filter((task) => task.priority === selectedPriority);
		}

		return filtered;
	});

	// Check if any filters are currently active
	let hasActiveFilters = $derived(
		selectedProjectId !== undefined || selectedPriority !== undefined || searchQuery.trim() !== ''
	);

	// Load data and filters on mount
	$effect(() => {
		tasksActions.fetchAll().catch((err) => {
			console.error('fetchAll error:', err);
		});
	});

	// Load filters from localStorage on mount
	$effect(() => {
		loadFiltersFromStorage();
	});

	// Save filters to localStorage whenever they change
	$effect(() => {
		saveFiltersToStorage();
	});

	async function handleCreateTask(taskData: Task) {
		try {
			await tasksActions.createTask(taskData);
			modalsActions.closeCreateTask();
		} catch (err) {
			// Error handling is done in the store with toast messages
			console.error('Failed to create task:', err);
		}
	}

	async function handleTaskMove(taskId: string, newStatus: Task['status']) {
		try {
			await tasksActions.moveTask(taskId, newStatus);
		} catch (err) {
			// Error handling is done in the store with toast messages
			console.error('Failed to move task:', err);
		}
	}

	async function handleTaskUpdate(_taskId: string, updatedTask: Task) {
		try {
			await tasksActions.updateTask(updatedTask);
		} catch (err) {
			// Error handling is done in the store with toast messages
			console.error('Failed to update task:', err);
		}
	}

	async function handleTaskDelete(taskId: string) {
		try {
			await tasksActions.deleteTask(taskId);
		} catch (err) {
			// Error handling is done in the store with toast messages
			console.error('Failed to delete task:', err);
		}
	}

	async function handleArchiveDoneTasks() {
		try {
			return await tasksActions.archiveDoneTasks();
		} catch (err) {
			// Error handling is done in the store with toast messages
			console.error('Failed to archive done tasks:', err);
			throw err;
		}
	}

	function handleSearch(query: string) {
		searchQuery = query;
	}

	function handleSearchClear() {
		searchQuery = '';
	}

	function handleClearAllFilters() {
		selectedProjectId = undefined;
		selectedPriority = undefined;
		searchQuery = '';
	}

	function handleEditProject(project: Project) {
		modalsActions.openEditProject(project);
	}

	function handleShareProject(project: Project) {
		modalsActions.openShareProject(project);
	}

	function handleTaskClick(task: Task) {
		modalsActions.openEditTask(task);
	}

	async function handleEditTaskUpdate(_taskId: string, updatedTask: Task) {
		try {
			await tasksActions.updateTask(updatedTask);
			modalsActions.closeEditTask();
		} catch (err) {
			// Error handling is done in the store with toast messages
			console.error('Failed to update task:', err);
		}
	}
</script>

<div class="flex h-full flex-col bg-background">
	<!-- Header -->
	<TodosHeader
		tasks={currentTasks}
		projects={currentProjects}
		bind:searchQuery
		bind:currentView
		bind:selectedProjectId
		bind:selectedPriority
		bind:draggedTask
		isArchived={false}
		onSearch={handleSearch}
		onSearchClear={handleSearchClear}
		onClearAllFilters={handleClearAllFilters}
		onEditProject={handleEditProject}
		onShareProject={handleShareProject}
		onDeleteTask={handleTaskDelete}
	/>

	<!-- Main Content Area -->
	<div class="flex-1 overflow-hidden">
		{#if currentView === 'kanban'}
			<!-- Kanban board gets full width -->
			<KanbanBoard
				tasks={currentTasks}
				projects={currentProjects}
				onTaskClick={handleTaskClick}
				onTaskMove={handleTaskMove}
				onTaskUpdate={handleTaskUpdate}
				onTaskDelete={handleTaskDelete}
				onArchiveDoneTasks={handleArchiveDoneTasks}
				{hasActiveFilters}
				{isLoading}
				bind:draggedTask
				showArchived={false}
			/>
		{:else if currentView === 'duedate'}
			<!-- Due date view gets centered container -->
			<div class="container mx-auto h-full max-w-7xl px-4 sm:px-8">
				<DueDateTaskList
					tasks={currentTasks}
					projects={currentProjects}
					onTaskClick={handleTaskClick}
					onTaskMove={handleTaskMove}
					onTaskUpdate={handleTaskUpdate}
					onTaskDelete={handleTaskDelete}
					{hasActiveFilters}
					{isLoading}
					bind:draggedTask
				/>
			</div>
		{:else}
			<!-- Task list gets centered container -->
			<div class="container mx-auto h-full max-w-7xl px-4 sm:px-8">
				<TaskList
					tasks={currentTasks}
					projects={currentProjects}
					onTaskClick={handleTaskClick}
					onTaskMove={handleTaskMove}
					onTaskUpdate={handleTaskUpdate}
					onTaskDelete={handleTaskDelete}
					onArchiveDoneTasks={handleArchiveDoneTasks}
					{hasActiveFilters}
					{isLoading}
					bind:draggedTask
					showArchived={false}
				/>
			</div>
		{/if}
	</div>
</div>

<!-- Modals -->
{#if active}
	<!-- Create Task Modal -->
	<CreateTaskModal
		open={getShowCreateTask()}
		onClose={() => modalsActions.closeCreateTask()}
		onCreateTask={handleCreateTask}
		onDeleteTask={handleTaskDelete}
		projects={currentProjects}
		defaultProjectId={getDefaultProjectId()}
		defaultPriority={getDefaultPriority()}
	/>

	<!-- Edit Task Modal -->
	<CreateTaskModal
		open={getShowEditTask()}
		onClose={() => modalsActions.closeEditTask()}
		task={getEditingTask()}
		onUpdateTask={handleEditTaskUpdate}
		onDeleteTask={handleTaskDelete}
		projects={currentProjects}
	/>

	<!-- Create Project Modal -->
	<CreateProjectModal
		open={getShowCreateProject()}
		project={getEditingProject()}
		onClose={() => modalsActions.closeCreateProject()}
	/>

	<!-- Share Project Sheet -->
	<ShareProjectSheet
		open={!!getSharingProject()}
		project={getSharingProject()}
		onClose={() => modalsActions.closeShareProject()}
	/>
{/if}

<script lang="ts">
	import type { TasksRecord as Task, ProjectsRecord as  Project } from '$lib/types';
	import {
		getTasks,
		getProjects,
		getIsInitialLoading,
		getError,
		tasksActions
	} from '$lib/stores/tasks.svelte';
	import {
		modalsActions,
		getShowCreateTask,
		getShowEditTask,
		getShowCreateProject,
		getEditingProject,
		getEditingTask,
		getDefaultProjectId,
		getDefaultPriority
	} from '$lib/stores/modals.svelte';
	import ArchivedTaskList from '$lib/components/todos/ArchivedTaskList.svelte';
	import KanbanBoard from '$lib/components/todos/KanbanBoard.svelte';
	import CreateTaskModal from '$lib/components/todos/CreateTaskModal.svelte';
	import CreateProjectModal from '$lib/components/todos/CreateProjectModal.svelte';

	import TodosHeader from '$lib/components/todos/TodosHeader.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Plus } from '@lucide/svelte';
	import { fly } from 'svelte/transition';

	let currentView = $state<'list' | 'kanban'>('list');
	let selectedProjectId = $state<string | undefined>(undefined);
	let selectedPriority = $state<Task['priority'] | undefined>(undefined);
	let draggedTask = $state<Task | null>(null);
	let searchQuery = $state('');

	// Reactive state from modals store
	let showCreateTask = $derived(getShowCreateTask());
	let showEditTask = $derived(getShowEditTask());
	let showCreateProject = $derived(getShowCreateProject());
	let editingProject = $derived(getEditingProject());
	let editingTask = $derived(getEditingTask());
	let defaultProjectId = $derived(getDefaultProjectId());
	let defaultPriority = $derived(getDefaultPriority());

	// Get reactive state from store
	let allTasks = $derived(getTasks());
	let currentProjects = $derived(getProjects());
	let isLoading = $derived(getIsInitialLoading()); // Use initial loading for skeletons
	let error = $derived(getError());

	// Filter tasks based on selected filters and search
	let currentTasks = $derived.by(() => {
		let filtered = allTasks;

		// Apply search filter
		if (searchQuery.trim()) {
			const query = searchQuery.toLowerCase().trim();
			filtered = filtered.filter((task) => {
				const project = currentProjects.find(project => project.id === task.projectId);
				const titleMatch = task.title.toLowerCase().includes(query);
				const descriptionMatch = task.description?.toLowerCase().includes(query) || false;
				const projectMatch = project?.name.toLowerCase().includes(query) || false;
				
				return titleMatch || descriptionMatch || projectMatch ;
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
	let hasActiveFilters = $derived(selectedProjectId !== undefined || selectedPriority !== undefined || searchQuery.trim() !== '');

	// Load archived data on mount
	$effect(() => {
		tasksActions.fetchArchived()
			.then(() => {
				// Setup real-time subscriptions after successful data fetch
				return tasksActions.setupRealTime();
			})
			.catch((err) => {
				// Error is already handled in the store
				console.error('fetchArchived error:', err);
			});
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

	async function handleTaskUpdate(taskId: string, updatedTask: Task) {
		try {
			await tasksActions.updateTask(updatedTask);
			modalsActions.closeEditTask();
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

	function handleTaskClick(task: Task) {
		modalsActions.openEditTask(task);
	}
</script>

<svelte:head>
	<title>Archived Tasks & Projects | Paced</title>
	<meta name="description" content="View and manage your archived tasks and projects. Access completed work, restore items, and maintain a clean workspace with our archived task management system." />
	<meta name="keywords" content="archived tasks, completed projects, task history, project archive, completed work, task restoration, workspace organization" />
	
	<!-- Open Graph -->
	<meta property="og:title" content="Archived Tasks & Projects | Paced" />
	<meta property="og:description" content="View and manage your archived tasks and projects. Access completed work and maintain a clean workspace." />
	<meta property="og:type" content="website" />
	
	<!-- Twitter -->
	<meta name="twitter:card" content="summary" />
	<meta name="twitter:title" content="Archived Tasks & Projects | Paced" />
	<meta name="twitter:description" content="View and manage your archived tasks and projects." />
</svelte:head>

<div class="flex flex-col h-full bg-background">
	<!-- Header -->
	<TodosHeader
		tasks={currentTasks}
		projects={currentProjects}
		bind:searchQuery
		bind:currentView
		bind:selectedProjectId
		bind:selectedPriority
		bind:draggedTask
		isArchived={true}
		onSearch={handleSearch}
		onSearchClear={handleSearchClear}
		onClearAllFilters={handleClearAllFilters}
		onEditProject={handleEditProject}
		onDeleteTask={handleTaskDelete}
	/>

	<!-- Main Content Area -->
	<div class="flex-1 min-h-0 overflow-hidden">
		{#if currentView === 'kanban'}
			<!-- Kanban board gets full width -->
			<KanbanBoard
				tasks={currentTasks}
				projects={currentProjects}
				onTaskClick={handleTaskClick}
				onTaskMove={handleTaskMove}
				onTaskUpdate={handleTaskUpdate}
				onTaskDelete={handleTaskDelete}
				hasActiveFilters={hasActiveFilters}
				{isLoading}
				bind:draggedTask
				showArchived={true}
			/>
		{:else}
			<!-- Archived task list gets centered container -->
			<div class="container mx-auto max-w-7xl h-full px-4 sm:px-8">
				<ArchivedTaskList
					tasks={currentTasks}
					projects={currentProjects}
					onTaskClick={handleTaskClick}
					onTaskMove={handleTaskMove}
					onTaskUpdate={handleTaskUpdate}
					onTaskDelete={handleTaskDelete}
					hasActiveFilters={hasActiveFilters}
					{isLoading}
					bind:draggedTask
				/>
			</div>
		{/if}
	</div>
</div>

<!-- Floating Action Button - Only on smaller screens -->
<div class="fixed bottom-6 right-6 z-50 lg:hidden" in:fly={{ y: 20, duration: 300, delay: 300 }}>
	<Button
		onclick={() => modalsActions.openCreateTask(selectedProjectId, selectedPriority)}
		size="icon"
		class="group h-12 w-12 sm:h-14 sm:w-14 rounded-full shadow-lg transition-all duration-300 ease-in-out hover:scale-110 hover:bg-primary/90 hover:shadow-xl active:scale-95"
	>
		<Plus size={24} class="transition-transform duration-300 ease-in-out group-hover:rotate-90" />
	</Button>
</div>

<!-- Modals -->
<!-- Create Task Modal -->
<CreateTaskModal
	open={showCreateTask}
	onClose={() => modalsActions.closeCreateTask()}
	onCreateTask={handleCreateTask}
	onUpdateTask={handleTaskUpdate}
	onDeleteTask={handleTaskDelete}
	projects={currentProjects}
	defaultProjectId={defaultProjectId}
	defaultPriority={defaultPriority}
/>

<!-- Edit Task Modal -->
<CreateTaskModal
	open={showEditTask}
	onClose={() => modalsActions.closeEditTask()}
	task={editingTask}
	onCreateTask={handleCreateTask}
	onUpdateTask={handleTaskUpdate}
	onDeleteTask={handleTaskDelete}
	projects={currentProjects}
/>

<CreateProjectModal
	open={showCreateProject}
	project={editingProject}
	onClose={() => modalsActions.closeCreateProject()}
/> 
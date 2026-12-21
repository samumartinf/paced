<script lang="ts">
	import type { TasksRecord as Task, ProjectsRecord as Project } from '$lib/types';
	import TaskFilters from '$lib/components/todos/TaskFilters.svelte';
	import KanbanListSelector from '$lib/components/todos/KanbanListSelector.svelte';
	import TrashZone from '$lib/components/todos/TrashZone.svelte';
	import TaskSearch from '$lib/components/todos/TaskSearch.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Archive, ArrowLeft, ListChecks, Plus } from '@lucide/svelte';
	import { goto } from '$app/navigation';
	import * as Tooltip from '$lib/components/ui/tooltip/index.js';
	import * as m from '$lib/paraglide/messages';
	import { modalsActions } from '$lib/stores/modals.svelte';

	interface Props {
		tasks: Task[];
		projects: Project[];
		searchQuery: string;
		currentView: 'list' | 'kanban' | 'duedate';
		selectedProjectId?: string;
		selectedPriority?: Task['priority'];
		draggedTask: Task | null;
		isArchived?: boolean;
	}

	let {
		tasks,
		projects,
		searchQuery = $bindable(),
		currentView = $bindable(),
		selectedProjectId = $bindable(),
		selectedPriority = $bindable(),
		draggedTask = $bindable(),
		isArchived = false,
		onSearch,
		onSearchClear,
		onClearAllFilters,
		onDeleteTask,
		onEditProject,
		onShareProject
	}: Props & {
		onSearch: (query: string) => void;
		onSearchClear: () => void;
		onClearAllFilters: () => void;
		onDeleteTask: (taskId: string) => void;
		onEditProject?: (project: Project) => void;
		onShareProject?: (project: Project) => void;
	} = $props();

	function goBackToActive() {
		goto('/app/todos');
	}

	function goToArchived() {
		goto('/app/todos/archived');
	}
</script>

<div class="flex-shrink-0">
	<div class="container mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-8">
		<!-- Left side: Title and count -->
		<div class="flex items-center gap-3">
			{#if isArchived}
				<Button variant="ghost" size="sm" onclick={goBackToActive} class="">
					<ArrowLeft class=" h-4 w-4" />
					<p class="hidden md:block">{m.todos_header_back()}</p>
				</Button>
			{/if}
			<div class="flex items-center gap-1 sm:gap-2">
				{#if !isArchived}
					<ListChecks class="h-5 w-5 text-foreground sm:hidden" />
					<h1 class="hidden text-xl font-semibold text-foreground sm:block">
						{isArchived ? '' : m.todos_header_tasks()}
					</h1>
					<span class="rounded-md px-1 text-xs text-muted-foreground sm:px-2 sm:text-sm">
						{tasks.length}
					</span>
				{/if}
				{#if !isArchived}
					<Button
						variant="ghost"
						size="sm"
						onclick={goToArchived}
						class="text-muted-foreground hover:text-foreground"
					>
						<Archive class="h-4 w-4" />
					</Button>
				{/if}
			</div>
		</div>

		<!-- Center: View selector and filters -->
		<div class="flex items-center gap-1 md:gap-2">
			<KanbanListSelector bind:currentView />
			<TaskFilters
				bind:selectedProjectId
				bind:selectedPriority
				{projects}
				onCreateProject={() => modalsActions.openCreateProject()}
				{onEditProject}
				{onShareProject}
				{onClearAllFilters}
			/>
		</div>

		<!-- Right side: Search, archive link, and trash zone -->
		<div class="flex items-center gap-1 sm:gap-2">
			<TrashZone {onDeleteTask} {draggedTask} />
			<TaskSearch bind:searchQuery {onSearch} onClear={onSearchClear} />
		</div>
		<!-- Add Task Button - Only visible on larger screens -->
		<div class="hidden items-center lg:flex">
			<Tooltip.Provider>
				<Tooltip.Root>
					<Tooltip.Trigger>
						<Button
							onclick={() => modalsActions.openCreateTask(selectedProjectId, selectedPriority)}
							class="flex items-center gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
						>
							<Plus class="h-4 w-4" />
							<span class="hidden xl:block">{m.todos_header_add_task()}</span>
						</Button>
					</Tooltip.Trigger>
					<Tooltip.Content class="border-none xl:hidden">
						<p>{m.todos_header_add_task()}</p>
					</Tooltip.Content>
				</Tooltip.Root>
			</Tooltip.Provider>
		</div>
	</div>
</div>

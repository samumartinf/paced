<script lang="ts">
	import {
		type TasksRecord as Task,
		type ProjectsRecord as Project,
		TasksPriorityOptions,
		HabitsColorOptions
	} from '$lib/types';
	import * as Popover from '$lib/components/ui/popover/index.js';
	import {
		Check,
		X,
		ChevronsUp,
		ChevronUp,
		Equal,
		ChevronDown,
		Layers,
		AlertTriangle,
		Pencil,
		Users
	} from '@lucide/svelte';
	import { cn } from '$lib/utils.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import * as Tooltip from '$lib/components/ui/tooltip/index.js';
	import { getTextColorClass, getHabitColorFromString } from '$lib/utils/utils';
	import * as m from '$lib/paraglide/messages';
	import { getUser } from '$lib/stores/auth-pocketbase.svelte';

	let {
		selectedProjectId = $bindable(),
		selectedPriority = $bindable(),
		projects,
		onFilterChange = () => {},
		onClearAllFilters = () => {},
		onCreateProject,
		onEditProject,
		onShareProject
	}: {
		selectedProjectId?: string;
		selectedPriority?: Task['priority'];
		projects: Project[];
		onFilterChange?: () => void;
		onClearAllFilters?: () => void;
		onCreateProject?: () => void;
		onEditProject?: (project: Project) => void;
		onShareProject?: (project: Project) => void;
	} = $props();

	let projectOpen = $state(false);
	let priorityOpen = $state(false);

	let activeFilter: boolean = $derived.by(() => {
		if (selectedProject || selectedPriority) {
			return true;
		}
		return false;
	});

	function getPriorities(): Array<{ value: Task['priority']; label: string }> {
		return [
			{ value: TasksPriorityOptions.urgent, label: m.todos_priority_urgent() },
			{ value: TasksPriorityOptions.high, label: m.todos_priority_high() },
			{ value: TasksPriorityOptions.medium, label: m.todos_priority_medium() },
			{ value: TasksPriorityOptions.low, label: m.todos_priority_low() }
		];
	}

	let priorities = $derived(getPriorities());

	function handleProjectSelect(projectId: string | undefined) {
		selectedProjectId = projectId;
		projectOpen = false;
		onFilterChange();
	}

	function handlePrioritySelect(priority: Task['priority'] | undefined) {
		selectedPriority = priority;
		priorityOpen = false;
		onFilterChange();
	}

	function handleClearFilters() {
		selectedProjectId = undefined;
		selectedPriority = undefined;
		onClearAllFilters();
	}

	// Priority icons (JIRA-style arrows)
	function getPriorityIcon(priority: Task['priority']) {
		switch (priority) {
			case 'urgent':
				return ChevronsUp;
			case 'high':
				return ChevronUp;
			case 'medium':
				return Equal;
			case 'low':
				return ChevronDown;
			default:
				return Equal;
		}
	}

	function getPriorityColor(priority: Task['priority']) {
		switch (priority) {
			case 'urgent':
				return 'text-red-400';
			case 'high':
				return 'text-orange-400';
			case 'medium':
				return 'text-yellow-400';
			case 'low':
				return '';
			default:
				return 'text-gray-400';
		}
	}

	let selectedProject = $derived(projects.find((p) => p.id === selectedProjectId));
	const size = 24;
</script>

<div class="flex gap-1 sm:gap-2">
	<!-- Project Filter -->
	<div class="flex flex-1 items-center">
		<Popover.Root bind:open={projectOpen}>
			<Popover.Trigger
				class="flex items-center gap-2 rounded-md bg-zinc-100 px-3 py-1.5 transition-colors hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-100"
			>
				{#if selectedProject}
					<Layers {size} class="text-{selectedProject.color}-500" />
					<span class="hidden max-w-24 truncate text-muted-foreground sm:block"
						>{selectedProject.name}</span
					>
				{:else}
					<Layers {size} class="text-gray-400" />
					<span class="hidden max-w-24 truncate text-muted-foreground sm:block"
						>{m.todos_filter_project()}</span
					>
				{/if}
			</Popover.Trigger>
			<Popover.Content class="flex max-h-[400px] w-56 flex-col border-none p-2" sideOffset={5}>
				<!-- All Projects (Fixed) -->
				<button
					onclick={() => handleProjectSelect(undefined)}
					class={cn(
						'flex w-full items-center justify-between rounded-sm px-2 py-1.5 text-sm hover:bg-accent hover:text-accent-foreground',
						!selectedProjectId && 'bg-accent'
					)}
				>
					<span>{m.todos_filter_all_projects()}</span>
					{#if !selectedProjectId}
						<Check class="h-4 w-4" />
					{/if}
				</button>

				<!-- Scrollable Projects List -->
				<div class="scrollbar-hide my-1 max-h-[150px] space-y-1 overflow-y-auto">
					{#each projects as project}
						<div class="group flex items-center justify-between">
							<button
								onclick={() => handleProjectSelect(project.id)}
								class={cn(
									'flex min-w-0 flex-1 items-center justify-between rounded-sm px-2 py-1.5 text-sm hover:bg-accent hover:text-accent-foreground',
									selectedProjectId === project.id && 'bg-accent'
								)}
							>
								<div class="flex items-center gap-2">
									<Layers
										size={14}
										class={getTextColorClass(
											project.color
												? getHabitColorFromString(project.color)
												: HabitsColorOptions.blue
										)}
									/>
									<span class="max-w-24 truncate">
										{project.name}
									</span>
									{#if project.userId !== getUser()?.id}
										<span
											class="whitespace-nowrap rounded bg-muted px-0.5 text-[10px] leading-3 text-muted-foreground"
											>{m.project_modal_shared_badge()}</span
										>
									{/if}
								</div>
								{#if selectedProjectId === project.id}
									<Check class="h-3.5 w-3.5 shrink-0" />
								{/if}
							</button>
							{#if onEditProject}
								<button
									onclick={(e) => {
										e.stopPropagation();
										projectOpen = false;
										onEditProject(project);
									}}
									class="rounded p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
								>
									<Pencil class="h-3.5 w-3.5" />
								</button>
							{/if}
							{#if onShareProject && project.userId === getUser()?.id}
								<button
									aria-label={m.sharing_open()}
									onclick={(e) => {
										e.stopPropagation();
										projectOpen = false;
										onShareProject(project);
									}}
									class="rounded p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
								>
									<Users class="h-3.5 w-3.5" />
								</button>
							{/if}
						</div>
					{/each}
				</div>

				<!-- Create New Project (Fixed) -->
				{#if onCreateProject}
					<div class="border-t border-border"></div>
					<button
						onclick={() => {
							projectOpen = false;
							onCreateProject?.();
						}}
						class="mt-1 flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-primary hover:bg-accent hover:text-accent-foreground"
					>
						<Layers class="h-4 w-4" />
						{m.todos_filter_create_project()}
					</button>
				{/if}
			</Popover.Content>
		</Popover.Root>
	</div>

	<!-- Priority Filter -->
	<div class="flex items-center">
		<Popover.Root bind:open={priorityOpen}>
			<Popover.Trigger
				class="flex items-center gap-2 rounded-md bg-zinc-100 px-3 py-1.5 transition-colors hover:bg-zinc-200 dark:bg-zinc-800 dark:text-slate-100"
			>
				{#if selectedPriority}
					<AlertTriangle {size} class={getPriorityColor(selectedPriority)} />
					<span class="hidden max-w-24 truncate text-muted-foreground sm:block"
						>{selectedPriority}</span
					>
				{:else}
					<AlertTriangle {size} class="text-gray-400" />
					<span class="hidden max-w-24 truncate text-muted-foreground sm:block"
						>{m.todos_filter_priority()}</span
					>
				{/if}
			</Popover.Trigger>
			<Popover.Content class="w-48 border-none p-2" sideOffset={5}>
				<div class="space-y-1">
					<button
						onclick={() => handlePrioritySelect(undefined)}
						class={cn(
							'flex w-full items-center justify-between rounded-sm px-2 py-1.5 text-sm hover:bg-accent hover:text-accent-foreground',
							!selectedPriority && 'bg-accent'
						)}
					>
						<span>{m.todos_filter_all_priorities()}</span>
						{#if !selectedPriority}
							<Check class="h-4 w-4" />
						{/if}
					</button>
					{#each priorities as priority}
						<button
							onclick={() => handlePrioritySelect(priority.value)}
							class={cn(
								'flex w-full items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent hover:text-accent-foreground',
								selectedPriority === priority.value && 'bg-accent'
							)}
						>
							<div class="flex items-center gap-2">
								<div class={getPriorityColor(priority.value)}>
									{#if priority.value}
										{@const Icon = getPriorityIcon(priority.value)}
										<Icon class="h-4 w-4 {getPriorityColor(priority.value)}" />
									{/if}
								</div>
								<span>{priority.label}</span>
							</div>
							{#if selectedPriority === priority.value}
								<Check class="h-4 w-4" />
							{/if}
						</button>
					{/each}
				</div>
			</Popover.Content>
		</Popover.Root>
	</div>

	<!-- Clear Filters Button -->
	<div class="items-center">
		<Tooltip.Provider>
			<Tooltip.Root>
				<Tooltip.Trigger>
					<Button
						variant="ghost"
						class="h-9 w-7 hover:bg-red-500/20 {activeFilter ? 'bg-blue-500/20' : ''} "
						onclick={handleClearFilters}
					>
						<X class="h-2 w-2" />
					</Button>
				</Tooltip.Trigger>
				<Tooltip.Content class="border-none">
					<p>{m.todos_filter_clear_filters()}</p>
				</Tooltip.Content>
			</Tooltip.Root>
		</Tooltip.Provider>
	</div>
</div>

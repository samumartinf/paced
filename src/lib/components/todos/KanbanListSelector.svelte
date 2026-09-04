<script lang="ts">
	import { List, Kanban, CalendarDays, Check } from '@lucide/svelte';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import * as m from '$lib/paraglide/messages';

	let {
		currentView = $bindable('list')
	}: {
		currentView: 'list' | 'kanban' | 'duedate';
	} = $props();

	const size = 24;
	let open = $state(false);

	// View configuration
	const views = [
		{
			value: 'duedate' as const,
			label: m.timeline_name_selector(),
			icon: CalendarDays,
			ariaLabel: 'Due date view'
		},
		{
			value: 'list' as const,
			label: m.list_name_selector(),
			icon: List,
			ariaLabel: 'List view'
		},
		{
			value: 'kanban' as const,
			label: m.kanban_name_selector(),
			icon: Kanban,
			ariaLabel: 'Kanban view'
		},
	];

	// Get current view config
	const currentViewConfig = $derived(views.find((v) => v.value === currentView) || views[0]);

	function handleViewSelect(value: 'list' | 'kanban' | 'duedate') {
		currentView = value;
		open = false;
	}
</script>

<!-- View Selector Dropdown (all screen sizes) -->
<div class="flex items-center">
	<DropdownMenu.Root bind:open>
		<DropdownMenu.Trigger>
			<button
				class="flex h-9 items-center gap-2 rounded-md bg-zinc-100 px-3 py-1.5 transition-colors hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
			>
				<svelte:component this={currentViewConfig.icon} {size} class="text-gray-400" />
				<span class="hidden max-w-24 truncate text-muted-foreground sm:block"
					>{currentViewConfig.label}</span
				>
			</button>
		</DropdownMenu.Trigger>
		<DropdownMenu.Content align="end" class="w-40 border-none p-2" sideOffset={5}>
			<div class="space-y-1">
				{#each views as view}
					<button
						onclick={() => handleViewSelect(view.value)}
						class="flex w-full items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent hover:text-accent-foreground cursor-pointer {currentView ===
						view.value
							? 'bg-accent'
							: ''}"
					>
						<div class="flex items-center gap-2">
							<svelte:component this={view.icon} size={16} />
							<span>{view.label}</span>
						</div>
						{#if currentView === view.value}
							<Check size={16} />
						{/if}
					</button>
				{/each}
			</div>
		</DropdownMenu.Content>
	</DropdownMenu.Root>
</div>

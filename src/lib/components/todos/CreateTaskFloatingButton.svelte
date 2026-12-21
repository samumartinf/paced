<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Plus } from '@lucide/svelte';
	import { fly } from 'svelte/transition';
	import { modalsActions } from '$lib/stores/modals.svelte';
	import { isAndroid } from '$lib/stores/tauri.svelte';

	let { selectedProjectId, selectedPriority } = $props();
</script>

<!-- Floating Action Button - Only on smaller screens -->
{#if !isAndroid()}
	<div
		class="fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom))] right-6 z-50 lg:hidden"
		in:fly={{ y: 20, duration: 300, delay: 300 }}
	>
		<Button
			onclick={() => modalsActions.openCreateTask(selectedProjectId, selectedPriority)}
			size="icon"
			class="group h-12 w-12 rounded-full shadow-lg transition-all duration-300 ease-in-out hover:scale-110 hover:bg-primary/90 hover:shadow-xl active:scale-95 sm:h-14 sm:w-14"
		>
			<Plus size={24} class="transition-transform duration-300 ease-in-out group-hover:rotate-90" />
		</Button>
	</div>
{/if}

{#if isAndroid()}
	<div
		class="fixed bottom-[calc(4rem+env(safe-area-inset-bottom))] right-6 z-50 lg:hidden"
		in:fly={{ y: 20, duration: 300, delay: 300 }}
	>
		<Button
			onclick={() => modalsActions.openCreateTask(selectedProjectId, selectedPriority)}
			size="icon"
			class="group h-12 w-12 rounded-full shadow-lg transition-all duration-300 ease-in-out hover:scale-110 hover:bg-primary/90 hover:shadow-xl active:scale-95 sm:h-14 sm:w-14"
		>
			<Plus size={24} class="transition-transform duration-300 ease-in-out group-hover:rotate-90" />
		</Button>
	</div>
{/if}

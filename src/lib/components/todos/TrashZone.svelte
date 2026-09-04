<script lang="ts">
	import { Trash2 } from '@lucide/svelte';
	import { onMount } from 'svelte';
	import { findDropTarget } from '$lib/utils/touch-drag';
	import type { TasksRecord as Task } from '$lib/types';

	interface Props {
		onDeleteTask: (taskId: string) => void;
		draggedTask?: Task | null;
		isVisible?: boolean;
	}

	let { onDeleteTask, draggedTask = null, isVisible = false }: Props = $props();

	let trashZone: HTMLElement;
	let isHighlighted = $state(false);

	// Global state to track dragged task ID
	let globalDraggedTaskId = $state<string | null>(null);

	// Show trash zone when there's a dragged task
	const isActive = $derived(!!draggedTask);

	// Update global state when draggedTask changes
	$effect(() => {
		if (draggedTask) {
			globalDraggedTaskId = draggedTask.id;
		}
	});

	onMount(() => {
		// Handle pointer move for mouse/pen drag detection
		function handlePointerMove(event: PointerEvent) {
			if (event.pointerType === 'touch') return; // Touch handled separately
			if (!globalDraggedTaskId) return;

			const elementBelow = document.elementFromPoint(event.clientX, event.clientY);

			if (findDropTarget(elementBelow, '[data-trash-zone]')) {
				isHighlighted = true;
			} else {
				isHighlighted = false;
			}
		}

		function handlePointerUp(event: PointerEvent) {
			if (event.pointerType === 'touch') return;
			if (!globalDraggedTaskId) return;

			const elementBelow = document.elementFromPoint(event.clientX, event.clientY);

			if (findDropTarget(elementBelow, '[data-trash-zone]')) {
				onDeleteTask(globalDraggedTaskId);
			}

			isHighlighted = false;
			globalDraggedTaskId = null;
		}

		// Handle touch events for mobile
		function handleTouchMove(event: TouchEvent) {
			if (!globalDraggedTaskId) return;

			const touch = event.touches[0];
			const elementBelow = document.elementFromPoint(touch.clientX, touch.clientY);

			if (findDropTarget(elementBelow, '[data-trash-zone]')) {
				isHighlighted = true;
			} else {
				isHighlighted = false;
			}
		}

		function handleTouchEnd(event: TouchEvent) {
			if (!globalDraggedTaskId) return;

			const touch = event.changedTouches[0];
			const elementBelow = document.elementFromPoint(touch.clientX, touch.clientY);

			if (findDropTarget(elementBelow, '[data-trash-zone]')) {
				onDeleteTask(globalDraggedTaskId);
			}

			isHighlighted = false;
			globalDraggedTaskId = null;
		}

		// Pointer events for mouse/pen
		document.addEventListener('pointermove', handlePointerMove);
		document.addEventListener('pointerup', handlePointerUp);

		// Touch events for touch
		document.addEventListener('touchmove', handleTouchMove, { passive: true });
		document.addEventListener('touchend', handleTouchEnd, { passive: true });

		return () => {
			document.removeEventListener('pointermove', handlePointerMove);
			document.removeEventListener('pointerup', handlePointerUp);
			document.removeEventListener('touchmove', handleTouchMove);
			document.removeEventListener('touchend', handleTouchEnd);
		};
	});
</script>

<!-- Trash Zone - always reserves space, animates appearance -->
<div
	bind:this={trashZone}
	data-trash-zone
	class="flex h-6 w-6 md:w-8 md:h-8 items-center justify-center rounded-md border-2 border-dashed transition-all duration-300 ease-out
		{isActive || isVisible
			? isHighlighted
				? 'border-red-500 bg-red-500/20 scale-110 shadow-lg shadow-red-500/25 opacity-100 translate-y-0'
				: 'border-red-400/60 bg-red-400/10 hover:border-red-500 hover:bg-red-500/20 opacity-100 scale-100 translate-y-0'
			: 'border-transparent bg-transparent opacity-0 scale-75 pointer-events-none translate-y-1'
		}
		touch-target"
	role="button"
	tabindex="{isActive || isVisible ? 0 : -1}"
	aria-label="Drag tasks here to delete"
	style="transform-origin: center;"
>
	<Trash2
		class="h-4 w-4 transition-all duration-300
			{isActive || isVisible
				? isHighlighted ? 'text-red-600' : 'text-red-500'
				: 'text-transparent'
			}"
	/>
</div>

<!-- Visual feedback overlay when highlighted -->
{#if isHighlighted}
	<div
		class="fixed inset-0 z-40 pointer-events-none bg-red-500/5 backdrop-blur-[1px]"
	>
	</div>
{/if}

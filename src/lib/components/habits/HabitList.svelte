<script lang="ts">
	import HabitCard from './HabitCard.svelte';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import type {
		HabitsRecord as Habit,
		HabitCompletionsRecord as HabitCompletion
	} from '$lib/types';
	import { createEventDispatcher, untrack } from 'svelte';
	import { cubicOut } from 'svelte/easing';
	import { flip } from 'svelte/animate';
	import { fly } from 'svelte/transition';
	import { DUR, motion } from '$lib/utils/motion';
	import { PointerDragHandler, getElementAtPoint, findDropTarget } from '$lib/utils/touch-drag';
	import { habitsActions } from '$lib/stores/habits.svelte';
	import * as m from '$lib/paraglide/messages';

	const props = $props<{
		habits: Habit[];
		completions: Record<string, HabitCompletion[]>;
		isLoading?: boolean;
		onopenCompletionsModal?: (
			event: CustomEvent<{ habit: Habit; completions: HabitCompletion[] }>
		) => void;
	}>();

	// Drag and drop state
	let draggedHabit = $state<Habit | null>(null);
	let draggedElement = $state<HTMLElement | null>(null);
	let dragGhost = $state<HTMLElement | null>(null);
	let dragHandlers = new Map<string, PointerDragHandler>();
	let dropIndicatorIndex = $state<number | null>(null);

	// Handle the event from HabitCard
	function handleOpenCompletionsModal(
		event: CustomEvent<{ habit: Habit; completions: HabitCompletion[] }>
	) {
		props.onopenCompletionsModal?.(event);
	}

	function createDragGhost(element: HTMLElement): HTMLElement {
		const ghost = element.cloneNode(true) as HTMLElement;
		ghost.style.position = 'fixed';
		ghost.style.pointerEvents = 'none';
		ghost.style.zIndex = '9999';
		ghost.style.transform = 'rotate(2deg) scale(1.05)';
		ghost.style.opacity = '0.9';
		ghost.style.boxShadow = '0 25px 50px -12px rgba(0, 0, 0, 0.5)';
		ghost.style.transition = 'none';
		ghost.style.width = `${element.offsetWidth}px`;
		ghost.style.backgroundColor = 'var(--card)';
		ghost.style.borderRadius = '1rem';
		ghost.style.border = '2px solid var(--primary)';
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

	function handleDragEnd() {
		if (draggedElement) {
			draggedElement.style.opacity = '';
			draggedElement.style.transform = '';
			draggedElement = null;
		}
		removeDragGhost();
		draggedHabit = null;
		dropIndicatorIndex = null;
	}

	// Unified drag setup — element is the drag handle, card is found via [data-habit-id]
	function setupDrag(handleElement: HTMLElement) {
		const card = findDropTarget(handleElement, '[data-habit-id]') as HTMLElement | null;
		if (!card) return;

		const habitId = card.dataset.habitId;
		if (!habitId) return;

		const habit = props.habits.find((h: Habit) => h.id === habitId);
		if (!habit) return;

		cleanupDrag(habitId);

		dragHandlers.set(
			habitId,
			new PointerDragHandler(handleElement, {
				threshold: 15,
				delay: 300,
				onDragStart: () => {
					removeDragGhost();
					draggedHabit = habit;
					draggedElement = card;
					card.style.opacity = '0.3';
					card.style.transform = 'scale(0.95)';
					dragGhost = createDragGhost(card);
				},
				onDragMove: (clientX: number, clientY: number) => {
					if (dragGhost) {
						updateGhostPosition(dragGhost, clientX, clientY);
					}

					const targetElement = getElementAtPoint(clientX, clientY);
					const dropTarget = findDropTarget(targetElement, '[data-habit-id]');

					if (dropTarget && dropTarget !== card) {
						const targetHabitId = (dropTarget as HTMLElement).dataset.habitId;
						const targetIndex = props.habits.findIndex((h: Habit) => h.id === targetHabitId);
						if (targetIndex !== -1) {
							dropIndicatorIndex = targetIndex;
						}
					}
				},
				onDragEnd: () => {
					if (draggedHabit && dropIndicatorIndex !== null) {
						const draggedIndex = props.habits.findIndex((h: Habit) => h.id === draggedHabit!.id);
						if (draggedIndex !== -1 && draggedIndex !== dropIndicatorIndex) {
							reorderHabits(draggedIndex, dropIndicatorIndex);
						}
					}
					handleDragEnd();
				}
			})
		);
	}

	function cleanupDrag(habitId?: string) {
		if (habitId) {
			const handler = dragHandlers.get(habitId);
			if (handler) {
				handler.destroy();
				dragHandlers.delete(habitId);
			}
		} else {
			dragHandlers.forEach((handler) => handler.destroy());
			dragHandlers.clear();
		}
	}

	// Cleanup on unmount
	$effect(() => {
		const handleVisibilityChange = () => {
			if (document.hidden) {
				handleDragEnd();
			}
		};

		document.addEventListener('visibilitychange', handleVisibilityChange);

		return () => {
			cleanupDrag();
			removeDragGhost();

			if (draggedElement) {
				draggedElement.style.opacity = '';
				draggedElement.style.transform = '';
			}
			draggedElement = null;
			draggedHabit = null;

			document.removeEventListener('visibilitychange', handleVisibilityChange);
		};
	});

	// Reorder habits and update orderIndex
	async function reorderHabits(fromIndex: number, toIndex: number) {
		const reordered = [...props.habits];
		const [movedHabit] = reordered.splice(fromIndex, 1);
		reordered.splice(toIndex, 0, movedHabit);

		// Update orderIndex for all affected habits
		const updates = reordered.map((habit, index) => ({
			...habit,
			orderIndex: index
		}));

		// Batch update order indices
		await habitsActions.updateHabitOrders(updates);
	}

	// Hold the skeleton for a beat once it is on screen so it reads as a state
	// rather than a flash before the cards arrive.
	const SKELETON_MIN_MS = 320;
	let showSkeleton = $state(props.isLoading);
	let skeletonSince = props.isLoading ? performance.now() : 0;
	let skeletonTimer: ReturnType<typeof setTimeout> | undefined;

	$effect(() => {
		if (props.isLoading) {
			untrack(() => {
				if (!showSkeleton) {
					showSkeleton = true;
					skeletonSince = performance.now();
				}
			});
			return;
		}
		const remaining = Math.max(0, SKELETON_MIN_MS - (performance.now() - skeletonSince));
		clearTimeout(skeletonTimer);
		if (remaining === 0) {
			untrack(() => (showSkeleton = false));
		} else {
			skeletonTimer = setTimeout(() => (showSkeleton = false), remaining);
		}
		return () => clearTimeout(skeletonTimer);
	});
</script>

<div class="h-full overflow-hidden">
	<div
		class="scrollbar-hide mx-auto h-full max-w-4xl overflow-y-scroll px-1 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-2 sm:px-4"
	>
		{#if showSkeleton}
			<!-- Skeleton loading state -->
			<div class="space-y-4">
				{#each Array(3) as _, i (i)}
					<div class="rounded-lg border border-border/50 bg-card p-6">
						<!-- Header Row: Icon + Title + Streak -->
						<div class="mb-4 flex items-center justify-between">
							<div class="flex items-center gap-3">
								<Skeleton class="h-10 w-10 rounded-lg" />
								<div class="space-y-2">
									<Skeleton class="h-5 w-32" />
									<Skeleton class="h-3 w-24" />
								</div>
							</div>
							<div class="flex items-center gap-2">
								<Skeleton class="h-6 w-6" />
								<Skeleton class="h-4 w-8" />
							</div>
						</div>

						<!-- Progress Arc Skeleton -->
						<div class="mb-4 flex justify-center">
							<Skeleton class="h-16 w-32 rounded-full" />
						</div>

						<!-- Action Buttons -->
						<div class="flex items-center justify-center gap-2">
							<Skeleton class="h-8 w-20 rounded-md" />
							<Skeleton class="h-8 w-20 rounded-md" />
						</div>
					</div>
				{/each}
			</div>
		{:else if props.habits.length === 0}
			<div class="rounded-lg border border-border/50 bg-card p-8 text-center">
				<p class="mb-4 text-muted-foreground">{m.habits_no_habits_found()}</p>
			</div>
		{:else}
			<div class="space-y-4">
				{#each props.habits as habit, index (habit.id)}
					<div
						animate:flip={{ duration: DUR.base }}
						class={dropIndicatorIndex === index ? 'border-t-2 border-primary pt-2' : ''}
					>
						<div
							in:fly={motion({
								x: 22,
								duration: DUR.slow,
								delay: Math.min(index, 6) * 45,
								easing: cubicOut
							})}
						>
							<HabitCard
								{habit}
								completions={props.completions[habit.id] ?? []}
								isDragging={draggedHabit?.id === habit.id}
								onDragSetup={setupDrag}
								onDragCleanup={cleanupDrag}
								onopenCompletionsModal={handleOpenCompletionsModal}
							/>
						</div>
					</div>
				{/each}
			</div>
		{/if}
	</div>
</div>

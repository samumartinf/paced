<script lang="ts">
	import { Star, Heart } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import { createEventDispatcher } from 'svelte';
	import {
		APP_STORE_REVIEW_URL,
		FEEDBACK_EMAIL,
		markRatingCompleted,
		markRatingShown
	} from '$lib/utils/rate-app-nudge.svelte';

	const dispatch = createEventDispatcher();

	let {
		isOpen = $bindable(false),
		onclose
	}: {
		isOpen?: boolean;
		onclose?: () => void;
	} = $props();

	let hoveredStar = $state(0);
	let selectedRating = $state(0);

	function close() {
		onclose?.();
		dispatch('close');
	}

	function handleStarClick(rating: number) {
		selectedRating = rating;
		markRatingCompleted();

		if (rating === 5) {
			// 5 stars → App Store review
			window.open(APP_STORE_REVIEW_URL, '_blank');
		} else {
			// 1-4 stars → personal feedback email
			const subject = encodeURIComponent('Paced Feedback ⭐');
			window.location.href = `mailto:${FEEDBACK_EMAIL}?subject=${subject}`;
		}

		// Close after a brief moment so they see the selection
		setTimeout(() => {
			close();
		}, 600);
	}

	function handleDismiss() {
		markRatingShown();
		close();
	}

	function getStarFill(i: number) {
		if (selectedRating) {
			return i <= selectedRating ? 'currentColor' : 'none';
		}
		return i <= hoveredStar ? 'currentColor' : 'none';
	}
</script>

{#if isOpen}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm"
	>
		<div class="w-full max-w-sm overflow-hidden rounded-2xl border bg-card shadow-xl">
			<!-- Photo header -->
			<div
				class="relative h-40 bg-gradient-to-b from-purple-100 to-blue-50 dark:from-purple-950/50 dark:to-blue-950/30"
			>
				<img
					src="/images/me-and-doggy.jpeg"
					alt="Samu and his dog"
					class="absolute bottom-0 left-1/2 h-28 w-28 -translate-x-1/2 rounded-full border-4 border-background object-cover shadow-md"
				/>
			</div>

			<!-- Content -->
			<div class="px-6 pb-6 pt-16 text-center">
				<h2 class="mb-2 flex items-center justify-center gap-2 text-xl font-bold">
					Help me improve Paced
					<Heart class="h-5 w-5 fill-red-400 text-red-400" />
				</h2>
				<p class="mx-auto mb-6 max-w-xs text-sm text-muted-foreground">
					I'm Samu, an indie developer building Paced for people like you. Your feedback shapes what
					I build next.
				</p>

				<!-- Stars -->
				<div class="mb-3 flex justify-center gap-1.5">
					{#each [1, 2, 3, 4, 5] as i}
						<button
							class="transition-transform hover:scale-110 {selectedRating
								? 'cursor-default'
								: 'cursor-pointer'}"
							onmouseenter={() => {
								if (!selectedRating) hoveredStar = i;
							}}
							onmouseleave={() => {
								if (!selectedRating) hoveredStar = 0;
							}}
							onclick={() => {
								if (!selectedRating) handleStarClick(i);
							}}
							aria-label="{i} star{i > 1 ? 's' : ''}"
						>
							<Star
								class="h-9 w-9 transition-colors"
								fill={getStarFill(i)}
								color={i <= hoveredStar || i <= selectedRating ? '#f59e0b' : '#d1d5db'}
							/>
						</button>
					{/each}
				</div>
				<p class="mb-5 text-xs text-muted-foreground">
					{selectedRating
						? selectedRating === 5
							? 'Thank you! Opening App Store…'
							: 'Thank you! Opening email…'
						: 'Tap a star to rate your experience'}
				</p>

				<Button
					variant="ghost"
					size="sm"
					onclick={handleDismiss}
					class="text-xs text-muted-foreground hover:text-foreground"
				>
					Maybe later
				</Button>
			</div>
		</div>
	</div>
{/if}

<script lang="ts">
	import { impactFeedback } from '@tauri-apps/plugin-haptics';
	import { Plus, Minus } from '@lucide/svelte';
	import * as Tooltip from '$lib/components/ui/tooltip';
	import { fly } from 'svelte/transition';

	let {
		effortCount = 0,
		onAddEffort,
		onRemoveEffort,
		size = 'md'
	}: {
		effortCount: number;
		onAddEffort: () => void;
		onRemoveEffort?: () => void;
		size?: 'sm' | 'md' | 'lg';
	} = $props();

	let lastTapTime = $state(0);
	let tapTimeout: ReturnType<typeof setTimeout> | undefined = $state();
	let previousCount = $state(effortCount);
	let animationKey = $state(0);
	let isIncreasing = $state(false);
	const DOUBLE_TAP_THRESHOLD = 300; // ms

	// Track count changes for animation
	$effect(() => {
		if (effortCount !== previousCount) {
			isIncreasing = effortCount > previousCount;
			previousCount = effortCount;
			animationKey = Math.random();
		}
	});

	// Size configurations
	const sizeConfig = $derived.by(() => {
		switch (size) {
			case 'sm':
				return {
					containerClass: 'h-6 w-6 text-xs',
					iconSize: 12
				};
			case 'lg':
				return {
					containerClass: 'h-10 w-10 text-base',
					iconSize: 20
				};
			default: // 'md'
				return {
					containerClass: 'h-8 w-8 text-sm',
					iconSize: 16
				};
		}
	});

	// Display logic similar to HabitCompletionArc
	const displayContent = $derived.by(() => {
		if (effortCount === 0) return 'plus';
		return effortCount;
	});

	// Color progression based on effort count (similar to task sizes)
	const effortColor = $derived.by(() => {
		if (effortCount === 0) return 'text-muted-foreground';
		if (effortCount <= 2) return 'text-emerald-500'; // XS color
		if (effortCount <= 4) return 'text-lime-500'; // S color
		if (effortCount <= 7) return 'text-yellow-500'; // M color
		if (effortCount <= 10) return 'text-orange-500'; // L color
		return 'text-red-500'; // XL color for high effort
	});

	// Background color with opacity
	const effortBgColor = $derived.by(() => {
		if (effortCount === 0) return 'bg-muted/50 hover:bg-primary/10 hover:text-primary';
		if (effortCount <= 2) return 'bg-emerald-500/10 hover:bg-emerald-500/20';
		if (effortCount <= 4) return 'bg-lime-500/10 hover:bg-lime-500/20';
		if (effortCount <= 7) return 'bg-yellow-500/10 hover:bg-yellow-500/20';
		if (effortCount <= 10) return 'bg-orange-500/10 hover:bg-orange-500/20';
		return 'bg-red-500/10 hover:bg-red-500/20';
	});

	function handleClick(e: MouseEvent) {
		e.stopPropagation();

		const currentTime = Date.now();
		const timeSinceLastTap = currentTime - lastTapTime;

		if (timeSinceLastTap < DOUBLE_TAP_THRESHOLD && effortCount > 0 && onRemoveEffort) {
			// Double tap detected - clear any pending single tap and remove effort
			if (tapTimeout !== undefined) {
				clearTimeout(tapTimeout);
				tapTimeout = undefined;
			}

			if ('__TAURI_INTERNALS__' in window || '__TAURI__' in window) {
				impactFeedback('light');
			}
			onRemoveEffort();
		} else {
			// Potential single tap - delay execution to check for double tap
			if (tapTimeout !== undefined) {
				clearTimeout(tapTimeout);
			}

			tapTimeout = setTimeout(() => {
				// Single tap confirmed - add effort token
				if ('__TAURI_INTERNALS__' in window || '__TAURI__' in window) {
					impactFeedback('medium');
				}
				onAddEffort();
				tapTimeout = undefined;
			}, DOUBLE_TAP_THRESHOLD);
		}

		lastTapTime = currentTime;
	}
</script>

<Tooltip.Provider>
	<Tooltip.Root>
		<Tooltip.Trigger>
			<button
				type="button"
				onclick={handleClick}
				class="relative flex overflow-hidden {sizeConfig.containerClass} cursor-pointer select-none items-center justify-center rounded-full transition-all duration-200 {effortBgColor} {effortColor}"
				aria-label={effortCount > 0 ? `${effortCount} effort tokens` : 'Add effort token'}
			>
				{#if displayContent === 'plus'}
					<Plus size={sizeConfig.iconSize} />
				{:else}
					{#key animationKey}
						<span
							class="absolute inset-0 flex items-center justify-center font-semibold tabular-nums leading-none"
							in:fly={{ y: isIncreasing ? 10 : -10, duration: 200, delay: 50 }}
							out:fly={{ y: isIncreasing ? -10 : 10, duration: 200 }}
						>
							{displayContent}
						</span>
					{/key}
				{/if}
			</button>
		</Tooltip.Trigger>
		<Tooltip.Content class="border-none">
			{#if effortCount > 0}
				<p>Effort: {effortCount} • Tap to add • Double-tap to remove</p>
			{:else}
				<p>Tap to add effort token</p>
			{/if}
		</Tooltip.Content>
	</Tooltip.Root>
</Tooltip.Provider>

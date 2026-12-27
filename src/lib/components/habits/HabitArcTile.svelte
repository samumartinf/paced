<script lang="ts">
	import { onColorTextRgb } from '$lib/utils/habit-colors';
	import { Check } from '@lucide/svelte';
	import HabitIcon from './HabitIcon.svelte';
	import { habitsActions } from '$lib/stores/habits.svelte';
	import { getColorRGB } from '$lib/utils/utils';
	import { vibrate } from '$lib/utils/motion';
	import { countCompletionsOnDate, toLocalDateKey, withAlpha } from '$lib/utils/habit-progress';
	import type {
		HabitsRecord as Habit,
		HabitCompletionsRecord as HabitCompletion
	} from '$lib/types';

	type TileSize = 'sm' | 'md' | 'lg';

	let {
		habit,
		completions = [],
		size = 'md',
		showLabel = false,
		onLongPress
	}: {
		habit: Habit;
		completions?: HabitCompletion[];
		size?: TileSize;
		showLabel?: boolean;
		/** Hold the tile for ~0.5 s (touch) or right-click: used by the tile grid to open the edit sheet. */
		onLongPress?: () => void;
	} = $props();

	const PX: Record<TileSize, number> = { sm: 40, md: 48, lg: 56 };
	const ICON: Record<TileSize, 'sm' | 'md' | 'lg'> = { sm: 'sm', md: 'md', lg: 'lg' };
	const BADGE: Record<TileSize, number> = { sm: 14, md: 16, lg: 18 };

	// SVG geometry, shared by all sizes (viewBox is 48 × 48)
	const RADIUS = 20;
	const STROKE = 4.5;
	const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
	const SEGMENT_GAP = 6;

	let px = $derived(PX[size]);
	let badge = $derived(BADGE[size]);
	let todayKey = $derived(toLocalDateKey(new Date()));
	let goal = $derived(Math.max(1, habit.dailyCompletionGoal || 1));
	let color = $derived(getColorRGB(habit.color));

	// Optimistic count while the write is in flight; falls back to the prop
	let optimistic = $state<number | null>(null);
	let count = $derived(optimistic ?? countCompletionsOnDate(completions, todayKey));

	let done = $derived(count >= goal);
	let isUpdating = $state(false);
	let celebrating = $state(false);
	let celebrateTimer: ReturnType<typeof setTimeout> | undefined;

	// Hold-to-edit: a 500 ms press (or right-click) fires `onLongPress` instead of toggling.
	const LONG_PRESS_MS = 500;
	let pressTimer: ReturnType<typeof setTimeout> | undefined;
	let longPressed = false;

	function startPress(event: PointerEvent) {
		// Primary button / touch only (right-click is handled by contextmenu)
		if (!onLongPress || event.button > 0) return;
		longPressed = false;
		clearTimeout(pressTimer);
		pressTimer = setTimeout(() => {
			longPressed = true;
			vibrate(18);
			onLongPress();
		}, LONG_PRESS_MS);
	}

	function cancelPress() {
		clearTimeout(pressTimer);
		pressTimer = undefined;
	}

	function handleContextMenu(event: MouseEvent) {
		if (!onLongPress) return;
		event.preventDefault();
		if (longPressed) return;
		onLongPress();
	}

	// One arc segment per unit of the daily goal: goal 4 → four segments
	let segments = $derived.by(() => {
		const gap = goal > 1 ? SEGMENT_GAP : 0;
		const len = goal > 1 ? CIRCUMFERENCE / goal - gap : CIRCUMFERENCE;
		return Array.from({ length: goal }, (_, i) => ({
			offset: i * (CIRCUMFERENCE / goal),
			len,
			filled: count > i
		}));
	});

	function celebrate() {
		celebrating = false;
		clearTimeout(celebrateTimer);
		requestAnimationFrame(() => {
			celebrating = true;
			celebrateTimer = setTimeout(() => (celebrating = false), 780);
		});
	}

	async function handleToggle() {
		if (longPressed) {
			longPressed = false;
			return;
		}
		if (isUpdating) return;
		isUpdating = true;

		const wasDone = done;
		if (!wasDone) {
			celebrate();
			vibrate(12);
			// One tap logs one completion; a multi-goal habit fills up one segment at a time.
			optimistic = Math.min(goal, count + 1);
		} else {
			optimistic = 0;
		}

		try {
			if (!wasDone) {
				await habitsActions.handleCompletion(habit.id, new Date());
			} else {
				await habitsActions.deleteDailyCompletions(habit.id, new Date());
			}
		} catch (err) {
			console.error('Failed to toggle habit:', err);
		} finally {
			optimistic = null;
			isUpdating = false;
		}
	}
</script>

<button
	type="button"
	onclick={handleToggle}
	onpointerdown={startPress}
	onpointerup={cancelPress}
	onpointerleave={cancelPress}
	onpointercancel={cancelPress}
	oncontextmenu={handleContextMenu}
	title={`${habit.name} · ${count}/${goal}`}
	aria-label={`${habit.name}, ${count} of ${goal}`}
	aria-pressed={done}
	class="group flex shrink-0 cursor-pointer select-none flex-col items-center gap-1 rounded-xl bg-transparent p-0.5 text-foreground transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95 {celebrating
		? 'habit-pop'
		: ''}"
>
	<span
		class="relative inline-flex items-center justify-center rounded-full transition-colors duration-300 {done
			? ''
			: 'bg-muted/40'}"
		style="width: {px}px; height: {px}px;{done
			? ` background-color: ${withAlpha(color, 0.14)};`
			: ''}"
	>
		<svg
			width={px}
			height={px}
			viewBox="0 0 48 48"
			class="absolute inset-0 -rotate-90"
			aria-hidden="true"
		>
			<circle
				cx="24"
				cy="24"
				r={RADIUS}
				fill="none"
				stroke-width={STROKE}
				class="stroke-zinc-200 dark:stroke-zinc-700"
			/>
			{#each segments as segment, index (index)}
				{#if segment.filled}
					<circle
						cx="24"
						cy="24"
						r={RADIUS}
						fill="none"
						stroke={color}
						stroke-width={STROKE}
						stroke-linecap="round"
						stroke-dasharray="{segment.len} {CIRCUMFERENCE - segment.len}"
						stroke-dashoffset={-segment.offset}
						class="arc-segment"
					/>
				{/if}
			{/each}
		</svg>

		<HabitIcon icon={habit.icon || 'activity'} size={ICON[size]} />

		{#if done}
			<span
				class="absolute -bottom-0.5 -right-0.5 flex items-center justify-center rounded-full shadow-sm {onColorTextRgb(
					color
				)}"
				style="width: {badge}px; height: {badge}px; background-color: {color}"
			>
				<Check size={badge - 5} strokeWidth={3.2} />
			</span>
		{/if}
	</span>

	{#if showLabel}
		<span
			class="max-w-[76px] truncate text-[11px] font-medium leading-tight {done
				? 'text-foreground'
				: 'text-muted-foreground'}"
		>
			{habit.name}
		</span>
	{/if}
</button>

<style>
	@keyframes habit-pop {
		0% {
			transform: scale(1);
		}
		35% {
			transform: scale(1.18);
		}
		65% {
			transform: scale(0.97);
		}
		100% {
			transform: scale(1.05);
		}
	}

	:global(.habit-pop) {
		animation: habit-pop 470ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
	}

	:global(.arc-segment) {
		transition: stroke-dasharray 0.3s cubic-bezier(0.22, 1, 0.36, 1);
	}
</style>

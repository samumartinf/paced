<script lang="ts">
	import type {
		HabitCompletionsRecord as HabitCompletion,
		HabitsRecord as Habit
	} from '$lib/types';
	import { HabitsColorOptions } from '$lib/types';

	import { getColor, getColorRGB } from '$lib/utils/utils';
	import {
		countCompletionsOnDate,
		isDueOn,
		isQuotaHabit,
		unitTintAlpha,
		withAlpha
	} from '$lib/utils/habit-progress';
	import { onMount } from 'svelte';

	const props: {
		habit: Habit;
		completions: HabitCompletion[];
		size?: 'small' | 'medium' | 'large';
		/** Tapped a day (or the grid around them) — opens the completion calendar. */
		onSelectDate?: (date?: Date) => void;
	} = $props();

	const habit = $derived(props.habit);
	const completions = $derived(props.completions);

	const size = $derived(props.size ?? 'medium');

	// Constants
	const DAYS_OF_WEEK = ['Mon', 'Thu', 'Sun'];
	const MONTHS = [
		'Jan',
		'Feb',
		'Mar',
		'Apr',
		'May',
		'Jun',
		'Jul',
		'Aug',
		'Sep',
		'Oct',
		'Nov',
		'Dec'
	];
	const CELL_SIZES = {
		small: 'w-[12px] h-[12px]',
		medium: 'w-4 h-4',
		large: 'w-5 h-5'
	} as const;

	// Types
	type DayData = {
		id: string;
		date: Date;
		dateString: string;
		count: number;
		isToday: boolean;
		/** Before the habit existed (or its start date): not part of the grid. */
		isBeforeStart: boolean;
	};

	type WeekData = {
		id: string;
		days: DayData[];
		month?: string;
	};

	// State
	let windowWidth = $state(typeof window !== 'undefined' ? window.innerWidth : 1024);

	let numWeeks = $state(26); // Default medium size
	let weeks = $state<WeekData[]>([]);

	// Update window width on resize
	if (typeof window !== 'undefined') {
		const handleResize = () => (windowWidth = window.innerWidth);
		window.addEventListener('resize', handleResize);

		// Clean up event listener when component is destroyed
		$effect(() => {
			return () => {
				window.removeEventListener('resize', handleResize);
			};
		});
	}

	// Calculate number of weeks based on screen size
	let containerRef: HTMLDivElement | null = $state(null);
	let containerWidth = $state(0);

	onMount(() => {
		containerRef = document.querySelector('#habit-tracker-container') as HTMLDivElement;
	});

	// Update container width when it changes
	$effect(() => {
		if (!containerRef) return;

		const observer = new ResizeObserver((entries) => {
			for (const entry of entries) {
				containerWidth = entry.contentRect.width;
			}
		});

		observer.observe(containerRef);

		return () => observer.disconnect();
	});

	// Calculate number of weeks based on container width
	$effect(() => {
		// Formula: (containerWidth - padding) / (cellWidth + gap)
		// Adjust these values based on your layout:
		const cellWidth = 16; // w-4 = 16px
		const gap = 2; // gap-0.5 = 2px
		const padding = 20; // px-8 = 32px

		const maxWeeks = 64; // Maximum number of weeks to show
		const calculatedWeeks = Math.floor((containerWidth - padding) / (cellWidth + gap));

		numWeeks = Math.min(Math.max(calculatedWeeks, 10), maxWeeks) - 1;
	});

	// Helper functions
	function getCompletionCountForDate(dateString: string): number {
		if (!completions || !Array.isArray(completions)) return 0;
		return countCompletionsOnDate(completions, dateString);
	}

	function getColorClasses(color: HabitsColorOptions, count: number, isToday: boolean): string {
		const intensityMap: Record<number, string> = {
			0: 'bg-zinc-200 hover:bg-zinc-300 dark:bg-zinc-700 dark:hover:bg-zinc-600',
			1: getColor(color)
		};

		const countCapped = Math.min(count, 1);
		const bgClass = intensityMap[countCapped];

		if (isToday) {
			return `${bgClass} border border-white/40`;
		}

		return bgClass;
	}

	function formatDate(date: Date): string {
		return date.toLocaleDateString('en-US', {
			weekday: 'long',
			year: 'numeric',
			month: 'long',
			day: 'numeric'
		});
	}

	function getCellSize(): string {
		return CELL_SIZES[size as keyof typeof CELL_SIZES];
	}

	// Days before the habit existed (the earlier of its start date and the day
	// it was created) are not drawn — an empty cell there is not a miss.
	const startKey = $derived.by(() => {
		const keys = [habit.startDate, habit.createdAt]
			.filter(Boolean)
			.map((raw) => String(raw).slice(0, 10))
			.filter((key) => /^\d{4}-\d{2}-\d{2}$/.test(key));
		if (keys.length === 0) return '';
		return keys.sort()[0];
	});

	// Calculate dates
	const today = new Date();
	const todayString = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

	// Generate weeks data
	function generateWeeksData(): WeekData[] {
		const result: WeekData[] = [];

		// Start on Monday of the week containing startDate
		const startDate = new Date(today);
		startDate.setDate(today.getDate() - (numWeeks - 1) * 7);

		const startDay = startDate.getDay(); // 0 = Sunday, 1 = Monday, etc.
		const mondayOffset = startDay === 0 ? -6 : 1 - startDay;
		const monday = new Date(startDate);
		monday.setDate(monday.getDate() + mondayOffset);

		// Generate weeks
		let currentDate = new Date(monday);
		for (let weekIndex = 0; weekIndex < numWeeks; weekIndex++) {
			const week: WeekData = {
				id: `week-${weekIndex}`,
				days: []
			};

			// Get month for first day of the week (for labels)
			const firstDayOfWeek = new Date(currentDate);
			const monthIndex = firstDayOfWeek.getMonth();
			if (firstDayOfWeek.getDate() <= 7) {
				week.month = MONTHS[monthIndex];
			}

			// Generate 7 days for this week
			for (let dayOfWeek = 0; dayOfWeek < 7; dayOfWeek++) {
				const currentDateString = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(currentDate.getDate()).padStart(2, '0')}`;
				const isToday = currentDateString === todayString;

				week.days.push({
					id: `day-${weekIndex}-${dayOfWeek}`,
					date: new Date(currentDate),
					dateString: currentDateString,
					count: getCompletionCountForDate(currentDateString),
					isToday,
					isBeforeStart: startKey !== '' && currentDateString < startKey
				});

				// Move to next day
				currentDate.setDate(currentDate.getDate() + 1);
			}

			result.push(week);
		}

		return result;
	}

	// Update weeks data when completions change
	$effect(() => {
		if (completions) {
			weeks = generateWeeksData();
		}
	});
</script>

<div class="w-full" id="habit-tracker-container">
	<div class="relative flex overflow-hidden text-xs md:text-sm">
		<!-- Day labels column -->
		<div class="flex shrink-0 flex-col justify-between py-2 pr-2">
			{#each DAYS_OF_WEEK as day}
				<div class="mt-2 h-[10px] text-[9px]">{day}</div>
			{/each}
		</div>

		<!-- Grid -->
		<div class="w-full flex-1 overflow-hidden">
			<!-- Month labels -->
			<div class="mb-1 flex">
				{#each weeks as week}
					{#if week.month}
						<div class="relative mr-[30px] w-[10px] shrink-0 text-[9px]">
							{week.month}
						</div>
					{:else}
						<div class="mr-[3px] w-[10px] shrink-0"></div>
					{/if}
				{/each}
			</div>

			<!-- Days grid -->
			<div class="flex overflow-hidden">
				<div class="grid grid-rows-7 gap-[3px]">
					{#each [0, 1, 2, 3, 4, 5, 6] as dayIndex}
						<div class="grid auto-cols-fr grid-flow-col gap-[3px]">
							{#each weeks as week}
								{#if week.days[dayIndex]}
									{@const dayData = week.days[dayIndex]}
									{@const dayGoal = Math.max(1, habit.dailyCompletionGoal || 1)}
									{@const scheduled =
										dayData.count > 0 || isDueOn(habit, dayData.dateString) || isQuotaHabit(habit)}
									{#if dayData.isBeforeStart}
										<div class="{getCellSize()} shrink-0 rounded-xs" aria-hidden="true"></div>
									{:else}
										<div
											class="{getCellSize()} shrink-0 cursor-pointer rounded-xs transition-colors hover:ring-1 hover:ring-foreground/30 {scheduled
												? getColorClasses(habit.color, dayData.count, dayData.isToday)
												: 'border border-dashed border-border/70 bg-transparent'}"
											style={dayData.count > 0 && dayData.count < dayGoal
												? `background-color: ${withAlpha(getColorRGB(habit.color), unitTintAlpha(dayData.count, dayGoal))}`
												: ''}
											title="{formatDate(dayData.date)}: {dayData.count} completions"
										>
											<button
												type="button"
												class="h-full w-full"
												aria-label="View details for {formatDate(week.days[dayIndex].date)}"
												onclick={(event) => {
													event.stopPropagation();
													props.onSelectDate?.(week.days[dayIndex].date);
												}}
											></button>
										</div>
									{/if}
								{/if}
							{/each}
						</div>
					{/each}
				</div>
			</div>
		</div>
	</div>
</div>

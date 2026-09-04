<script lang="ts">
	import type {
		TasksRecord as Task,
		ProjectsRecord as Project,
		HabitsRecord as Habit,
		HabitCompletionsRecord as HabitCompletion
	} from '$lib/types';
	import { HabitsColorOptions } from '$lib/types';
	import { asIso } from '$lib/types/helpers';
	import { getTasks, getProjects, tasksActions } from '$lib/stores/tasks.svelte';
	import { getHabits, getCompletions, habitsActions } from '$lib/stores/habits.svelte';
	import { getTextColorClass, getColorWithBrightness, getColor } from '$lib/utils/utils';
	import { Layers, TrendingUp, Calendar, Target, Zap, CheckCircle2 } from '@lucide/svelte';
	import { onMount } from 'svelte';
	import * as m from '$lib/paraglide/messages';

	// Props
	let {
		initialTimeRange = 26 // Default to last 26 weeks (about 6 months) like HabitTracker
	}: {
		initialTimeRange?: number;
	} = $props();

	// Responsive state (adapted from HabitTracker)
	let windowWidth = $state(typeof window !== 'undefined' ? window.innerWidth : 1024);
	let timeRange = $state(initialTimeRange);
	let containerRef: HTMLDivElement | null = $state(null);
	let containerWidth = $state(0);

	// Initialize data on mount
	onMount(async () => {
		try {
			// Fetch both tasks/projects and habits/completions in parallel
			await Promise.all([tasksActions.fetchAll(), habitsActions.fetchAll()]);
		} catch (err) {
			console.error('Failed to fetch project progress data:', err);
		}

		// Set up container ref for responsive calculations
		containerRef = document.querySelector('#project-progress-container') as HTMLDivElement;
	});

	// Update window width on resize (adapted from HabitTracker)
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

	// Update container width when it changes (adapted from HabitTracker)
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

	// Calculate number of weeks based on container width (adapted from HabitTracker)
	$effect(() => {
		// Formula: (containerWidth - padding) / (cellWidth + gap)
		const cellWidth = 12; // h-3 w-3 = 12px
		const gap = 4; // gap-1 = 4px
		const padding = 40; // Account for day labels and padding

		const maxWeeks = 52; // Maximum number of weeks to show
		const calculatedWeeks = Math.floor((containerWidth - padding) / (cellWidth + gap));

		// Ensure we have at least 8 weeks and at most maxWeeks
		timeRange = Math.min(Math.max(calculatedWeeks, 8), maxWeeks);
	});

	// Data
	const tasks = $derived(getTasks());
	const projects = $derived(getProjects());
	const habits = $derived(getHabits());
	const habitCompletions = $derived(getCompletions());

	// Types
	type DailyActivity = {
		date: Date;
		dateString: string;
		effortTokens: number; // From tasks
		habitCompletions: number; // From habits
		totalActivity: number; // Combined score
		isToday: boolean;
	};

	type ProjectActivityData = {
		project: Project;
		projectHabits: Habit[]; // Habits linked to this project
		dailyActivities: Record<string, DailyActivity>; // dateString -> activity data
		totalEffortTokens: number;
		totalHabitCompletions: number;
		totalActivity: number;
		activeDays: number;
		currentStreak: number;
		maxStreak: number;
	};

	// Calculate date range - use weeks like HabitTracker
	const today = new Date();
	const todayString = today.toISOString().split('T')[0];

	// Calculate start date reactively based on timeRange
	const startDate = $derived(() => {
		const start = new Date(today);
		start.setDate(today.getDate() - (timeRange - 1) * 7); // Go back timeRange weeks from today
		return start;
	});

	// Helper functions
	function getDateString(date: Date): string {
		return date.toISOString().split('T')[0];
	}

	function generateDateRange(start: Date, end: Date): string[] {
		const dates: string[] = [];
		const current = new Date(start);

		while (current <= end) {
			dates.push(getDateString(current));
			current.setDate(current.getDate() + 1);
		}

		return dates;
	}

	function aggregateProjectActivities(): ProjectActivityData[] {
		const dateRange = generateDateRange(startDate(), today);

		const projectActivities = projects
			.map((project) => {
				const projectTasks = tasks.filter((task) => task.projectId === project.id);
				const projectHabits = habits.filter((habit) => habit.projectId === project.id);
				const dailyActivities: Record<string, DailyActivity> = {};
				let totalEffortTokens = 0;
				let totalHabitCompletions = 0;

				// Initialize all dates with empty activity
				dateRange.forEach((dateString) => {
					dailyActivities[dateString] = {
						date: new Date(dateString),
						dateString,
						effortTokens: 0,
						habitCompletions: 0,
						totalActivity: 0,
						isToday: dateString === todayString
					};
				});

				// Aggregate effort tokens from tasks
				projectTasks.forEach((task) => {
					if (task.effortCount && task.effortCount > 0) {
						// For now, we'll assume all effort was added on the task's updated date
						// TODO: In a real implementation, you'd want to track effort additions per day
						if (task.updatedAt) {
							const taskDate = getDateString(new Date(task.updatedAt));
							if (dailyActivities[taskDate]) {
								dailyActivities[taskDate].effortTokens += task.effortCount;
								totalEffortTokens += task.effortCount;
							}
						}
					}
				});

				// Aggregate habit completions
				projectHabits.forEach((habit) => {
					const completions = habitCompletions[habit.id] || [];
					completions.forEach((completion) => {
						if (completion.localDate) {
							const completionDate = new Date(completion.localDate);
							const completionDateString = getDateString(completionDate);
							if (dailyActivities[completionDateString]) {
								dailyActivities[completionDateString].habitCompletions +=
									completion.completionCount || 1;
								totalHabitCompletions += completion.completionCount || 1;
							}
						}
					});
				});

				// Calculate total activity scores and update records
				Object.keys(dailyActivities).forEach((dateString) => {
					const activity = dailyActivities[dateString];
					// Weight effort tokens and habit completions equally
					activity.totalActivity = activity.effortTokens + activity.habitCompletions;
				});

				// Calculate streaks and active days
				const activeDays = Object.values(dailyActivities).filter(
					(activity) => activity.totalActivity > 0
				).length;
				const totalActivity = totalEffortTokens + totalHabitCompletions;
				const { currentStreak, maxStreak } = calculateActivityStreaks(dailyActivities, dateRange);

				return {
					project,
					projectHabits,
					dailyActivities,
					totalEffortTokens,
					totalHabitCompletions,
					totalActivity,
					activeDays,
					currentStreak,
					maxStreak
				};
			})
			.filter((data) => data.totalActivity > 0); // Only show projects with activity

		// Also add unlinked habits as a separate "General Habits" project if any exist
		const unlinkedHabits = habits.filter((habit) => !habit.projectId);
		if (unlinkedHabits.length > 0) {
			const dailyActivities: Record<string, DailyActivity> = {};
			let totalHabitCompletions = 0;

			// Initialize all dates with empty activity
			dateRange.forEach((dateString) => {
				dailyActivities[dateString] = {
					date: new Date(dateString),
					dateString,
					effortTokens: 0,
					habitCompletions: 0,
					totalActivity: 0,
					isToday: dateString === todayString
				};
			});

			// Aggregate unlinked habit completions
			unlinkedHabits.forEach((habit) => {
				const completions = habitCompletions[habit.id] || [];
				completions.forEach((completion) => {
					if (completion.localDate) {
						const completionDate = new Date(completion.localDate);
						const completionDateString = getDateString(completionDate);
						if (dailyActivities[completionDateString]) {
							dailyActivities[completionDateString].habitCompletions +=
								completion.completionCount || 1;
							totalHabitCompletions += completion.completionCount || 1;
						}
					}
				});
			});

			// Calculate total activity scores
			Object.keys(dailyActivities).forEach((dateString) => {
				const activity = dailyActivities[dateString];
				activity.totalActivity = activity.habitCompletions;
			});

			// Calculate streaks and active days
			const activeDays = Object.values(dailyActivities).filter(
				(activity) => activity.totalActivity > 0
			).length;
			const { currentStreak, maxStreak } = calculateActivityStreaks(dailyActivities, dateRange);

			if (totalHabitCompletions > 0) {
				projectActivities.push({
					project: {
						id: 'general-habits',
						name: 'General Habits',
						description: 'Habits not linked to specific projects',
						color: 'blue',
						userId: '',
						createdAt: asIso(''),
						updatedAt: asIso('')
					},
					projectHabits: unlinkedHabits,
					dailyActivities,
					totalEffortTokens: 0,
					totalHabitCompletions,
					totalActivity: totalHabitCompletions,
					activeDays,
					currentStreak,
					maxStreak
				});
			}
		}

		return projectActivities;
	}

	function calculateActivityStreaks(
		dailyActivities: Record<string, DailyActivity>,
		dateRange: string[]
	): { currentStreak: number; maxStreak: number } {
		let currentStreak = 0;
		let maxStreak = 0;
		let tempStreak = 0;

		// Calculate current streak (from today backwards)
		for (let i = dateRange.length - 1; i >= 0; i--) {
			const date = dateRange[i];
			if (dailyActivities[date] && dailyActivities[date].totalActivity > 0) {
				currentStreak++;
			} else {
				break;
			}
		}

		// Calculate max streak
		dateRange.forEach((date) => {
			if (dailyActivities[date] && dailyActivities[date].totalActivity > 0) {
				tempStreak++;
				maxStreak = Math.max(maxStreak, tempStreak);
			} else {
				tempStreak = 0;
			}
		});

		return { currentStreak, maxStreak };
	}

	function getActivityColorClass(totalActivity: number, projectColor: HabitsColorOptions): string {
		if (totalActivity === 0) {
			return 'bg-zinc-200 hover:bg-zinc-300 dark:bg-zinc-700 dark:hover:bg-zinc-600';
		}

		// Debug logging to see what's happening
		console.log('Activity Color Debug:', {
			totalActivity,
			projectColor,
			colorType: typeof projectColor
		});

		// Use explicit Tailwind classes that we know exist
		const colorIntensityMap: Record<HabitsColorOptions, Record<number, string>> = {
			[HabitsColorOptions.green]: {
				1: 'bg-green-200',
				2: 'bg-green-300',
				3: 'bg-green-400',
				4: 'bg-green-500',
				5: 'bg-green-600'
			},
			[HabitsColorOptions.blue]: {
				1: 'bg-blue-200',
				2: 'bg-blue-300',
				3: 'bg-blue-400',
				4: 'bg-blue-500',
				5: 'bg-blue-600'
			},
			[HabitsColorOptions.purple]: {
				1: 'bg-purple-200',
				2: 'bg-purple-300',
				3: 'bg-purple-400',
				4: 'bg-purple-500',
				5: 'bg-purple-600'
			},
			[HabitsColorOptions.red]: {
				1: 'bg-red-200',
				2: 'bg-red-300',
				3: 'bg-red-400',
				4: 'bg-red-500',
				5: 'bg-red-600'
			},
			[HabitsColorOptions.orange]: {
				1: 'bg-orange-200',
				2: 'bg-orange-300',
				3: 'bg-orange-400',
				4: 'bg-orange-500',
				5: 'bg-orange-600'
			},
			[HabitsColorOptions.yellow]: {
				1: 'bg-yellow-200',
				2: 'bg-yellow-300',
				3: 'bg-yellow-400',
				4: 'bg-yellow-500',
				5: 'bg-yellow-600'
			},
			[HabitsColorOptions.teal]: {
				1: 'bg-teal-200',
				2: 'bg-teal-300',
				3: 'bg-teal-400',
				4: 'bg-teal-500',
				5: 'bg-teal-600'
			},
			[HabitsColorOptions.pink]: {
				1: 'bg-pink-200',
				2: 'bg-pink-300',
				3: 'bg-pink-400',
				4: 'bg-pink-500',
				5: 'bg-pink-600'
			},
			[HabitsColorOptions.indigo]: {
				1: 'bg-indigo-200',
				2: 'bg-indigo-300',
				3: 'bg-indigo-400',
				4: 'bg-indigo-500',
				5: 'bg-indigo-600'
			},
			[HabitsColorOptions.cyan]: {
				1: 'bg-cyan-200',
				2: 'bg-cyan-300',
				3: 'bg-cyan-400',
				4: 'bg-cyan-500',
				5: 'bg-cyan-600'
			},
			[HabitsColorOptions.amber]: {
				1: 'bg-amber-200',
				2: 'bg-amber-300',
				3: 'bg-amber-400',
				4: 'bg-amber-500',
				5: 'bg-amber-600'
			},
			[HabitsColorOptions.lime]: {
				1: 'bg-lime-200',
				2: 'bg-lime-300',
				3: 'bg-lime-400',
				4: 'bg-lime-500',
				5: 'bg-lime-600'
			},
			[HabitsColorOptions.emerald]: {
				1: 'bg-emerald-200',
				2: 'bg-emerald-300',
				3: 'bg-emerald-400',
				4: 'bg-emerald-500',
				5: 'bg-emerald-600'
			},
			[HabitsColorOptions.sky]: {
				1: 'bg-sky-200',
				2: 'bg-sky-300',
				3: 'bg-sky-400',
				4: 'bg-sky-500',
				5: 'bg-sky-600'
			},
			[HabitsColorOptions.violet]: {
				1: 'bg-violet-200',
				2: 'bg-violet-300',
				3: 'bg-violet-400',
				4: 'bg-violet-500',
				5: 'bg-violet-600'
			},
			[HabitsColorOptions.fuchsia]: {
				1: 'bg-fuchsia-200',
				2: 'bg-fuchsia-300',
				3: 'bg-fuchsia-400',
				4: 'bg-fuchsia-500',
				5: 'bg-fuchsia-600'
			},
			[HabitsColorOptions.rose]: {
				1: 'bg-rose-200',
				2: 'bg-rose-300',
				3: 'bg-rose-400',
				4: 'bg-rose-500',
				5: 'bg-rose-600'
			},
			[HabitsColorOptions.slate]: {
				1: 'bg-slate-200',
				2: 'bg-slate-300',
				3: 'bg-slate-400',
				4: 'bg-slate-500',
				5: 'bg-slate-600'
			},
			[HabitsColorOptions.gray]: {
				1: 'bg-gray-200',
				2: 'bg-gray-300',
				3: 'bg-gray-400',
				4: 'bg-gray-500',
				5: 'bg-gray-600'
			},
			[HabitsColorOptions.stone]: {
				1: 'bg-stone-200',
				2: 'bg-stone-300',
				3: 'bg-stone-400',
				4: 'bg-stone-500',
				5: 'bg-stone-600'
			},
			[HabitsColorOptions.neutral]: {
				1: 'bg-neutral-200',
				2: 'bg-neutral-300',
				3: 'bg-neutral-400',
				4: 'bg-neutral-500',
				5: 'bg-neutral-600'
			}
		};

		const activityLevel = Math.min(totalActivity, 5);
		const colorMap = colorIntensityMap[projectColor];

		if (!colorMap) {
			console.warn('No color map found for:', projectColor);
			return 'bg-gray-400 hover:opacity-80';
		}

		const colorClass = colorMap[activityLevel] || colorMap[1];
		console.log('Final color class:', colorClass);

		return colorClass + ' hover:opacity-80';
	}

	function generateWeeklyGrid(dailyActivities: Record<string, DailyActivity>): DailyActivity[][] {
		const result: DailyActivity[][] = [];

		// Start from Monday of the first week, ending on the current week
		// Calculate the Monday of the current week
		const todayDay = today.getDay(); // 0 = Sunday, 1 = Monday, etc.
		const mondayOffset = todayDay === 0 ? -6 : 1 - todayDay;
		const thisMonday = new Date(today);
		thisMonday.setDate(today.getDate() + mondayOffset);

		// Go back timeRange-1 weeks from this week
		const startMonday = new Date(thisMonday);
		startMonday.setDate(thisMonday.getDate() - (timeRange - 1) * 7);

		// Generate exactly timeRange weeks starting from startMonday
		let currentDate = new Date(startMonday);
		for (let weekIndex = 0; weekIndex < timeRange; weekIndex++) {
			const week: DailyActivity[] = [];

			// Generate 7 days for this week
			for (let dayOfWeek = 0; dayOfWeek < 7; dayOfWeek++) {
				const currentDateString = getDateString(currentDate);
				const activity = dailyActivities[currentDateString];

				week.push(
					activity || {
						date: new Date(currentDate),
						dateString: currentDateString,
						effortTokens: 0,
						habitCompletions: 0,
						totalActivity: 0,
						isToday: currentDateString === todayString
					}
				);

				// Move to next day
				currentDate.setDate(currentDate.getDate() + 1);
			}

			result.push(week);
		}

		return result;
	}

	// Computed data
	const projectActivityData = $derived(aggregateProjectActivities());
	const totalActivityAllProjects = $derived(
		projectActivityData.reduce((sum, data) => sum + data.totalActivity, 0)
	);
	const totalEffortTokensAllProjects = $derived(
		projectActivityData.reduce((sum, data) => sum + data.totalEffortTokens, 0)
	);
	const totalHabitCompletionsAllProjects = $derived(
		projectActivityData.reduce((sum, data) => sum + data.totalHabitCompletions, 0)
	);
	const mostActiveProject = $derived(
		projectActivityData.length > 0
			? projectActivityData.reduce((prev, current) =>
					current.totalActivity > prev.totalActivity ? current : prev
				)
			: null
	);
</script>

<div class="h-full overflow-y-auto">
	<div class="space-y-4 p-4">
		<!-- Header -->
		<div class="text-center">
			<h1 class="text-xl font-bold text-foreground">Project Progress</h1>
			<p class="mb-3 text-sm text-muted-foreground">Daily activity across your projects</p>
			<div class="flex justify-center gap-6 text-sm">
				<div class="flex items-center gap-1">
					<Zap class="h-4 w-4 text-yellow-500" />
					<span class="font-medium">{totalEffortTokensAllProjects}</span>
					<span class="text-muted-foreground">effort</span>
				</div>
				<div class="flex items-center gap-1">
					<CheckCircle2 class="h-4 w-4 text-green-500" />
					<span class="font-medium">{totalHabitCompletionsAllProjects}</span>
					<span class="text-muted-foreground">habits</span>
				</div>
			</div>
		</div>

		<!-- Project Grids -->
		{#if projectActivityData.length === 0}
			<div class="flex flex-col items-center justify-center py-16 text-center">
				<Target class="mb-4 h-12 w-12 text-muted-foreground" />
				<h3 class="mb-2 text-lg font-medium text-foreground">No project activity data yet</h3>
				<p class="text-muted-foreground">
					Start adding effort tokens to your tasks and completing habits linked to projects to see
					your progress here!
				</p>
			</div>
		{:else}
			{#each projectActivityData as { project, projectHabits, dailyActivities, totalEffortTokens, totalHabitCompletions, totalActivity, activeDays, currentStreak, maxStreak }}
				{@const weeks = generateWeeklyGrid(dailyActivities)}
				<div class="rounded-lg border border-border bg-card p-4">
					<!-- Project Header -->
					<div class="mb-4 flex items-center justify-between">
						<div class="flex items-center gap-3">
							<Layers class="h-5 w-5 {getTextColorClass(project.color as HabitsColorOptions)}" />
							<div>
								<h3 class="font-medium text-foreground">{project.name}</h3>
								{#if projectHabits.length > 0}
									<div class="text-xs text-muted-foreground">
										{projectHabits.map((h) => h.name).join(', ')}
									</div>
								{/if}
							</div>
						</div>
						<div class="flex items-center gap-4 text-sm">
							<div class="text-center">
								<div class="font-medium">{totalActivity}</div>
								<div class="text-xs text-muted-foreground">total</div>
							</div>
							<div class="text-center">
								<div class="font-medium">{currentStreak}🔥</div>
								<div class="text-xs text-muted-foreground">streak</div>
							</div>
						</div>
					</div>

					<!-- Activity Grid -->
					<div class="w-full" id="project-progress-container">
						<div class="relative flex overflow-hidden text-xs">
							<!-- Day labels column -->
							<div class="flex shrink-0 flex-col justify-between py-2 pr-2">
								{#each ['Mon', 'Wed', 'Fri'] as day}
									<div class="mt-2 h-[10px] text-[9px] text-muted-foreground">{day}</div>
								{/each}
							</div>

							<!-- Grid -->
							<div class="w-full flex-1 overflow-hidden">
								<!-- Month labels -->
								<div class="mb-1 flex">
									{#each weeks as week}
										{#if week.length > 0}
											{@const firstDay = week[0]}
											{@const isFirstWeekOfMonth = firstDay && firstDay.date.getDate() <= 7}
											{#if isFirstWeekOfMonth}
												<div
													class="relative mr-[3px] w-[10px] shrink-0 text-[9px] text-muted-foreground"
												>
													{firstDay.date.toLocaleDateString('en-US', { month: 'short' })}
												</div>
											{:else}
												<div class="mr-[3px] w-[10px] shrink-0"></div>
											{/if}
										{/if}
									{/each}
								</div>

								<!-- Days grid -->
								<div class="flex overflow-hidden">
									<div class="grid grid-rows-7 gap-[3px]">
										{#each [0, 1, 2, 3, 4, 5, 6] as dayIndex}
											<div class="grid auto-cols-fr grid-flow-col gap-[3px]">
												{#each weeks as week}
													{#if week[dayIndex]}
														{@const day = week[dayIndex]}
														<div
															class="h-[10px] w-[10px] shrink-0 rounded-[2px] transition-colors {getActivityColorClass(
																day.totalActivity,
																project.color as HabitsColorOptions
															)} {day.isToday ? 'border border-white/40' : ''}"
															title="{day.date.toLocaleDateString()}: {day.effortTokens} effort + {day.habitCompletions} habits = {day.totalActivity} total"
														></div>
													{/if}
												{/each}
											</div>
										{/each}
									</div>
								</div>
							</div>
						</div>
					</div>
				</div>
			{/each}
		{/if}
	</div>
</div>

<script lang="ts">
	import { goto } from '$app/navigation';
	import { browser } from '$app/environment';
	import { Button } from '$lib/components/ui/button';
	import { Card, CardContent } from '$lib/components/ui/card';
	import Logo from '$lib/components/Logo.svelte';
	import HabitIcon from '$lib/components/habits/HabitIcon.svelte';
	import {
		ArrowRight,
		ArrowLeft,
		ArrowDown,
		List,
		Layers,
		Calendar,
		CircleDashed,
		CircleDot,
		CircleCheckBig,
		Check,
		Pencil,
		BicepsFlexed,
		ListChecks,
		Sparkles,
		CheckCircle,
		AlertTriangle,
		X
	} from '@lucide/svelte';
	import { fly } from 'svelte/transition';
	import { getUser } from '$lib/stores/auth-pocketbase.svelte';
	import { pb } from '$lib/pocketbase';
	import { seedOnboardingData } from '$lib/utils/seed-data';
	import SettingsDataTransfer from '$lib/components/settings/SettingsDataTransfer.svelte';
	import type { ImportOutcome } from '$lib/utils/data-transfer';
	import { getPriorityIcon, getPriorityColor } from '$lib/utils/utils';
	import { showOfflineToast } from '$lib/utils/offline-utils';
	import { logger } from '$lib/utils/logger';
	import * as m from '$lib/paraglide/messages';

	const ONBOARDING_COMPLETE_KEY = 'paced_onboarding_complete';

	const TOTAL_STEPS = 5;
	let currentStep = $state(0);
	let isCompleting = $state(false);
	// An import on the welcome step replaces the sample data (FEAT-1).
	let importedData = $state(false);

	const user = $derived(getUser());

	function setOnboardingCompleteLocally(userId: string) {
		if (browser) {
			try {
				localStorage.setItem(ONBOARDING_COMPLETE_KEY, userId);
				localStorage.setItem(`onboarding_timestamp_${userId}`, Date.now().toString());
			} catch (error) {
				console.error('Failed to store onboarding completion locally:', error);
			}
		}
	}

	async function syncOnboardingToServer(userId: string) {
		try {
			if (!importedData) await seedOnboardingData(userId);
			await pb.collection('users').update(userId, { onboardingComplete: true });
			logger.debug('Onboarding synced to server successfully');
		} catch (error) {
			console.error('Failed to sync onboarding to server:', error);
			showOfflineToast('Onboarding saved offline', 'info', {
				description: 'Your progress will sync when you reconnect.',
				duration: 3000
			});
		}
	}

	function completeOnboarding() {
		if (isCompleting || !user) return;
		isCompleting = true;

		setOnboardingCompleteLocally(user.id);

		goto('/app/todos', { replaceState: true });

		syncOnboardingToServer(user.id);
	}

	function nextStep() {
		if (currentStep < TOTAL_STEPS - 1) {
			currentStep++;
		}
	}

	function prevStep() {
		if (currentStep > 0) {
			currentStep--;
		}
	}

	// Mock data for task list preview
	const mockTasks = [
		{
			title: m.seed_task_explore_board(),
			status: 'todo' as const,
			priority: 'medium' as const,
			hasProject: true,
			hasDueDate: true,
			dueText: m.task_due_tomorrow()
		},
		{
			title: m.seed_task_create_first(),
			status: 'todo' as const,
			priority: 'low' as const,
			hasProject: false,
			hasDueDate: false,
			dueText: ''
		},
		{
			title: m.seed_task_check_habits(),
			status: 'in-progress' as const,
			priority: 'medium' as const,
			hasProject: true,
			hasDueDate: false,
			dueText: ''
		},
		{
			title: m.seed_task_set_due_date(),
			status: 'done' as const,
			priority: 'low' as const,
			hasProject: false,
			hasDueDate: true,
			dueText: m.task_due_today()
		}
	];
</script>

<svelte:head>
	<title>Welcome to Paced</title>
</svelte:head>

<div
	class="relative flex h-full items-center justify-center overflow-y-auto bg-gradient-to-br from-background to-muted/20 p-4 sm:pb-4 sm:pt-4"
>
	<div class="flex h-full max-h-full w-full max-w-lg flex-col">
		<!-- Skip button -->
		<div class="flex-shrik-0 mb-8 flex h-8 justify-end">
			<Button
				variant="ghost"
				size="sm"
				onclick={completeOnboarding}
				disabled={isCompleting}
				class="z-50 text-muted-foreground"
			>
				{m.onboarding_skip()}
			</Button>
		</div>
		<!-- Step content -->
		<div class="flex min-h-0 flex-1 flex-col overflow-y-auto">
			{#key currentStep}
				<div in:fly={{ x: 50, duration: 300, delay: 150 }} out:fly|local={{ x: -50, duration: 0 }}>
					{#if currentStep === 0}
						<!-- Welcome -->
						<Card class="border-none shadow-lg">
							<CardContent class="pb-8 pt-2">
								<div class="flex flex-col items-center space-y-6 text-center">
									<Logo size="2xl" class="drop-shadow-lg" />
									<div class="space-y-3">
										<h1 class="text-3xl font-bold tracking-tight">
											{m.onboarding_welcome_title()}
										</h1>
										<p class="mx-auto max-w-sm text-lg text-muted-foreground">
											{m.onboarding_welcome_description()}
										</p>
									</div>
									<div class="flex items-center gap-2 pt-2 text-sm text-muted-foreground/60">
										<Sparkles class="h-4 w-4" />
										<span>{m.onboarding_step_of({ current: 1, total: TOTAL_STEPS })}</span>
									</div>
								</div>
							</CardContent>
						</Card>
						<div class="mt-4">
							<SettingsDataTransfer
								variant="onboarding"
								onImported={(outcome: ImportOutcome) => {
									importedData =
										outcome.added.projects + outcome.added.habits + outcome.added.tasks > 0;
								}}
							/>
						</div>
					{:else if currentStep === 1}
						<!-- One tap -->
						<Card class="border-none shadow-lg">
							<CardContent class="pb-6 pt-6">
								<div class="flex flex-col items-center space-y-4 text-center">
									<div class="space-y-2">
										<h2 class="text-2xl font-bold tracking-tight">
											{m.onboarding_one_tap_title()}
										</h2>
										<p class="mx-auto max-w-sm text-sm text-muted-foreground">
											{m.onboarding_one_tap_description()}
										</p>
									</div>

									<!-- Sketch: the box gets ticked, the row drops to Done today -->
									<div class="w-full max-w-sm space-y-2">
										<div
											class="flex w-full items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5 text-left"
										>
											<span
												class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-primary/60 text-primary"
											>
												<Check class="h-4 w-4 opacity-40" />
											</span>
											<span
												class="min-w-0 flex-1 truncate text-sm font-medium text-card-foreground"
											>
												{m.seed_task_create_first()}
											</span>
											<span
												class="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
											>
												{m.today_section_due_today()}
											</span>
										</div>
										<div class="flex justify-center py-0.5">
											<ArrowDown class="h-4 w-4 text-muted-foreground" />
										</div>
										<div
											class="flex w-full items-center gap-3 rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-left"
										>
											<span
												class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
											>
												<Check class="h-4 w-4" />
											</span>
											<span
												class="min-w-0 flex-1 truncate text-sm font-medium text-muted-foreground line-through"
											>
												{m.seed_task_create_first()}
											</span>
											<span class="shrink-0 text-[10px] font-medium text-muted-foreground">
												{m.today_section_done()}
											</span>
										</div>
									</div>

									<div class="text-sm text-muted-foreground/60">
										{m.onboarding_step_of({ current: 2, total: TOTAL_STEPS })}
									</div>
								</div>
							</CardContent>
						</Card>
					{:else if currentStep === 2}
						<!-- Tasks & Projects -->
						<Card class="border-none shadow-lg">
							<CardContent class="pb-6 pt-6">
								<div class="flex flex-col items-center space-y-4 text-center">
									<div class="space-y-2">
										<h2 class="text-2xl font-bold tracking-tight">
											{m.onboarding_tasks_title()}
										</h2>
										<p class="mx-auto max-w-sm text-sm text-muted-foreground">
											{m.onboarding_tasks_description()}
										</p>
									</div>

									<!-- View selector - matches KanbanListSelector.svelte -->
									<div class="flex items-center gap-1">
										<button
											class="flex h-9 items-center gap-2 rounded-md bg-zinc-100 px-3 py-1.5 dark:bg-zinc-800 dark:text-zinc-100"
										>
											<List size={16} class="text-gray-400" />
											<span class="text-sm text-muted-foreground">{m.list_name_selector()}</span>
										</button>
									</div>

									<!-- Filter bar - matches TaskFilters.svelte -->
									<div class="flex gap-1 sm:gap-2">
										<!-- Project filter -->
										<div class="flex items-center">
											<div
												class="flex items-center gap-2 rounded-md bg-zinc-100 px-3 py-1.5 transition-colors dark:bg-zinc-800 dark:text-zinc-100"
											>
												<Layers size={16} class="text-blue-500" />
												<span class="text-sm text-muted-foreground">{m.seed_project_name()}</span>
											</div>
										</div>
										<!-- Priority filter -->
										<div class="flex items-center">
											<div
												class="flex items-center gap-2 rounded-md bg-zinc-100 px-3 py-1.5 transition-colors dark:bg-zinc-800 dark:text-zinc-100"
											>
												<AlertTriangle size={16} class="text-gray-400" />
												<span class="text-sm text-muted-foreground"
													>{m.todos_filter_priority()}</span
												>
											</div>
										</div>
										<!-- Clear filters button -->
										<div class="flex items-center">
											<div
												class="flex h-9 w-7 items-center justify-center rounded-md hover:bg-red-500/20"
											>
												<X class="h-3 w-3 text-muted-foreground" />
											</div>
										</div>
									</div>

									<!-- Task list - matches TaskListItem.svelte structure -->
									<div class="w-full rounded-lg border border-border bg-card text-left">
										{#each mockTasks as task}
											<div
												class="group flex w-full items-center gap-3 px-2 py-2 transition-all duration-200 hover:bg-muted/50 sm:gap-4
												{task !== mockTasks[mockTasks.length - 1] ? 'border-b border-border/50' : ''}"
											>
												<!-- Status icon -->
												<div class="flex h-5 w-5 flex-shrink-0 items-center justify-center">
													{#if task.status === 'done'}
														<CircleCheckBig class="h-5 w-5 text-primary" />
													{:else if task.status === 'in-progress'}
														<CircleDot class="h-5 w-5 text-orange-500" />
													{:else}
														<CircleDashed class="h-5 w-5 text-muted-foreground" />
													{/if}
												</div>

												<!-- Priority signal -->
												<div class="flex w-5 flex-shrink-0 items-center">
													{#if task.priority}
														{@const PriorityIcon = getPriorityIcon(task.priority)}
														<PriorityIcon size={18} class={getPriorityColor(task.priority)} />
													{/if}
												</div>

												<!-- Task title -->
												<div class="min-w-0 flex-1">
													<h3
														class="truncate text-sm font-medium leading-relaxed text-card-foreground
														{task.status === 'done' ? 'line-through opacity-60' : ''}"
													>
														{task.title}
													</h3>
												</div>

												<!-- Project badge -->
												{#if task.hasProject}
													<div class="flex items-center gap-1">
														<Layers size={14} class="text-blue-500" />
													</div>
												{/if}

												<!-- Due date -->
												{#if task.hasDueDate}
													<div class="flex flex-shrink-0 items-center gap-1.5">
														<Calendar size={14} class="text-muted-foreground" />
														<span
															class="whitespace-nowrap text-xs font-medium text-muted-foreground"
														>
															{task.dueText}
														</span>
													</div>
												{/if}
											</div>
										{/each}
									</div>

									<div class="text-sm text-muted-foreground/60">
										{m.onboarding_step_of({ current: 3, total: TOTAL_STEPS })}
									</div>
								</div>
							</CardContent>
						</Card>
					{:else if currentStep === 3}
						<!-- Habits -->
						<Card class="border-none shadow-lg">
							<CardContent class="pb-6 pt-6">
								<div class="flex flex-col items-center space-y-4 text-center">
									<div class="space-y-2">
										<h2 class="text-2xl font-bold tracking-tight">
											{m.onboarding_habits_title()}
										</h2>
										<p class="mx-auto max-w-sm text-sm text-muted-foreground">
											{m.onboarding_habits_description()}
										</p>
									</div>

									<!-- Nav tabs - matches NavBar.svelte -->
									<div
										class="flex items-center gap-1 rounded-lg border border-zinc-200 px-2 py-1.5 dark:border-zinc-700"
									>
										<div
											class="flex items-center px-2 py-1.5 text-sm font-medium text-zinc-500 dark:text-zinc-400"
										>
											<ListChecks class="mr-2 h-4 w-4" />
											{m.nav_tasks()}
										</div>
										<div class="flex items-center px-2 py-1.5 text-sm font-medium text-primary">
											<BicepsFlexed class="mr-2 h-4 w-4" />
											{m.nav_habits()}
										</div>
									</div>

									<!-- Habit cards - matches HabitCard.svelte structure -->
									<div class="w-full space-y-3">
										<!-- Habit 1: Exercise - completed today -->
										<div
											class="mx-auto w-full max-w-4xl overflow-hidden rounded-2xl border border-border/50 bg-card p-2 shadow-md"
										>
											<div class="flex flex-col gap-1 px-1">
												<div class="flex w-full items-center gap-2">
													<!-- Icon circle (completed = colored) -->
													<div
														class="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-full bg-green-500 text-2xl text-white transition-colors duration-500"
													>
														<HabitIcon icon="dumbbell" size="md" />
													</div>
													<!-- Name -->
													<div class="flex min-w-0 flex-1 flex-col justify-center p-1">
														<span
															class="truncate text-left text-base font-bold leading-tight text-card-foreground"
														>
															{m.seed_habit_exercise()}
														</span>
													</div>
													<!-- Calendar button -->
													<div
														class="ml-1 flex h-8 w-8 items-center justify-center rounded-md bg-muted text-muted-foreground sm:h-10 sm:w-10"
													>
														<Calendar class="h-3 w-3 sm:h-4 sm:w-4" />
													</div>
													<!-- Edit button -->
													<div
														class="ml-1 flex h-8 w-8 items-center justify-center rounded-md bg-muted text-muted-foreground sm:h-10 sm:w-10"
													>
														<Pencil class="h-3 w-3 sm:h-4 sm:w-4" />
													</div>
													<!-- Check button (completed) -->
													<div class="my-3 ml-1">
														<div class="rounded-full bg-green-500 p-2 text-white">
															<Check class="h-8 w-8" />
														</div>
													</div>
												</div>
												<!-- Mock GitHub-style tracker -->
												<div class="flex gap-[3px] overflow-hidden py-1">
													{#each Array(28) as _, i}
														<div
															class="h-4 w-4 shrink-0 rounded-xs {i > 20
																? 'bg-green-500'
																: i > 14
																	? i % 3 === 0
																		? 'bg-green-500'
																		: 'bg-zinc-200 dark:bg-zinc-700'
																	: i % 4 === 0
																		? 'bg-green-500'
																		: 'bg-zinc-200 dark:bg-zinc-700'}"
														></div>
													{/each}
												</div>
											</div>
										</div>

										<!-- Habit 2: Read - not completed -->
										<div
											class="mx-auto w-full max-w-4xl overflow-hidden rounded-2xl border border-border/50 bg-card p-2 shadow-md"
										>
											<div class="flex flex-col gap-1 px-1">
												<div class="flex w-full items-center gap-2">
													<!-- Icon circle (not completed = muted) -->
													<div
														class="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-full bg-muted text-2xl transition-colors duration-500"
													>
														<HabitIcon icon="book-open" size="md" />
													</div>
													<!-- Name -->
													<div class="flex min-w-0 flex-1 flex-col justify-center p-1">
														<span
															class="truncate text-left text-base font-bold leading-tight text-card-foreground"
														>
															{m.seed_habit_read()}
														</span>
													</div>
													<!-- Calendar button -->
													<div
														class="ml-1 flex h-8 w-8 items-center justify-center rounded-md bg-muted text-muted-foreground sm:h-10 sm:w-10"
													>
														<Calendar class="h-3 w-3 sm:h-4 sm:w-4" />
													</div>
													<!-- Edit button -->
													<div
														class="ml-1 flex h-8 w-8 items-center justify-center rounded-md bg-muted text-muted-foreground sm:h-10 sm:w-10"
													>
														<Pencil class="h-3 w-3 sm:h-4 sm:w-4" />
													</div>
													<!-- Check button (not completed) -->
													<div class="my-3 ml-1">
														<div class="rounded-full bg-muted p-2 text-muted-foreground">
															<Check class="h-8 w-8" />
														</div>
													</div>
												</div>
												<!-- Mock GitHub-style tracker -->
												<div class="flex gap-[3px] overflow-hidden py-1">
													{#each Array(28) as _, i}
														<div
															class="h-4 w-4 shrink-0 rounded-xs {i > 18
																? i % 2 === 0
																	? 'bg-blue-500'
																	: 'bg-zinc-200 dark:bg-zinc-700'
																: i % 5 === 0
																	? 'bg-blue-500'
																	: 'bg-zinc-200 dark:bg-zinc-700'}"
														></div>
													{/each}
												</div>
											</div>
										</div>
									</div>

									<div class="text-sm text-muted-foreground/60">
										{m.onboarding_step_of({ current: 4, total: TOTAL_STEPS })}
									</div>
								</div>
							</CardContent>
						</Card>
					{:else if currentStep === 4}
						<!-- Ready -->
						<Card class="border-none shadow-lg">
							<CardContent class="pb-8 pt-8">
								<div class="flex flex-col items-center space-y-6 text-center">
									<div
										class="flex h-16 w-16 items-center justify-center rounded-2xl bg-purple-100 dark:bg-purple-900/30"
									>
										<CheckCircle class="h-8 w-8 text-purple-600 dark:text-purple-400" />
									</div>
									<div class="space-y-3">
										<h2 class="text-2xl font-bold tracking-tight">
											{m.onboarding_ready_title()}
										</h2>
										<p class="mx-auto max-w-sm text-muted-foreground">
											{m.onboarding_ready_description()}
										</p>
									</div>
									<div class="text-sm text-muted-foreground/60">
										{m.onboarding_step_of({ current: 5, total: TOTAL_STEPS })}
									</div>
								</div>
							</CardContent>
						</Card>
					{/if}
				</div>
			{/key}
		</div>

		<!-- Navigation -->
		<div
			class="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-background p-4 pb-14 sm:hidden"
		>
			<div class="flex items-center justify-between">
				{#if currentStep > 0}
					<Button variant="ghost" onclick={prevStep} class="gap-1">
						<ArrowLeft class="h-4 w-4" />
						{m.onboarding_back()}
					</Button>
				{:else}
					<div></div>
				{/if}

				<!-- Step indicators -->
				<div class="flex gap-1.5">
					{#each Array(TOTAL_STEPS) as _, i}
						<button
							class="h-2 rounded-full transition-all duration-300 {i === currentStep
								? 'w-6 bg-primary'
								: 'w-2 bg-muted-foreground/20'}"
							onclick={() => (currentStep = i)}
							aria-label="Go to step {i + 1}"
						></button>
					{/each}
				</div>

				<div>
					{#if currentStep < TOTAL_STEPS - 1}
						<Button onclick={nextStep} class="gap-1">
							{m.onboarding_next()}
							<ArrowRight class="h-4 w-4" />
						</Button>
					{:else}
						<Button
							onclick={completeOnboarding}
							disabled={isCompleting}
							class="gap-1 bg-gradient-to-r from-purple-500 to-blue-600 hover:from-purple-600 hover:to-blue-700"
						>
							{#if isCompleting}
								<div
									class="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
								></div>
							{:else}
								{m.onboarding_get_started()}
								<ArrowRight class="h-4 w-4" />
							{/if}
						</Button>
					{/if}
				</div>
			</div>
		</div>

		<!-- Desktop navigation -->
		<div class="mt-8 hidden items-center justify-between sm:flex">
			{#if currentStep > 0}
				<Button variant="ghost" onclick={prevStep} class="gap-1">
					<ArrowLeft class="h-4 w-4" />
					{m.onboarding_back()}
				</Button>
			{:else}
				<div></div>
			{/if}

			<!-- Step indicators -->
			<div class="flex gap-1.5">
				{#each Array(TOTAL_STEPS) as _, i}
					<button
						class="h-2 rounded-full transition-all duration-300 {i === currentStep
							? 'w-6 bg-primary'
							: 'w-2 bg-muted-foreground/20'}"
						onclick={() => (currentStep = i)}
						aria-label="Go to step {i + 1}"
					></button>
				{/each}
			</div>

			<div>
				{#if currentStep < TOTAL_STEPS - 1}
					<Button onclick={nextStep} class="gap-1">
						{m.onboarding_next()}
						<ArrowRight class="h-4 w-4" />
					</Button>
				{:else}
					<Button
						onclick={completeOnboarding}
						disabled={isCompleting}
						class="gap-1 bg-gradient-to-r from-purple-500 to-blue-600 hover:from-purple-600 hover:to-blue-700"
					>
						{#if isCompleting}
							<div
								class="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
							></div>
						{:else}
							{m.onboarding_get_started()}
							<ArrowRight class="h-4 w-4" />
						{/if}
					</Button>
				{/if}
			</div>
		</div>
	</div>
</div>

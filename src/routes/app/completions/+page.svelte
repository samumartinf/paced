<script lang="ts">
	import CompletionsList from '$lib/components/habits/CompletionsList.svelte';
	import { getHabits, habitsActions } from '$lib/stores/habits.svelte';
	import * as Card from '$lib/components/ui/card/index.js';
	import * as Tabs from '$lib/components/ui/tabs/index.js';
	import { onMount } from 'svelte';

	// Get habits from the store
	let habits = $derived(getHabits());
	let selectedTabValue = $state('all');
	let isLoading = $state(true);

	// Initialize data on mount
	onMount(async () => {
		isLoading = true;
		if (!habits || habits.length === 0) {
			await habitsActions.fetchAll();
		}
		isLoading = false;
	});

	function handleTabChange(value: string) {
		selectedTabValue = value;
	}
</script>

<svelte:head>
	<title>Habit Completions & Progress History | Paced</title>
	<meta
		name="description"
		content="View your habit completion history and track your progress over time. Analyze your patterns, celebrate achievements, and stay motivated with detailed completion records."
	/>
	<meta
		name="keywords"
		content="habit completions, progress history, habit tracking, achievement tracking, habit analytics, completion records, habit patterns"
	/>

	<!-- Open Graph -->
	<meta property="og:title" content="Habit Completions & Progress History | Paced" />
	<meta
		property="og:description"
		content="View your habit completion history and track your progress over time. Analyze patterns and celebrate achievements."
	/>
	<meta property="og:type" content="website" />

	<!-- Twitter -->
	<meta name="twitter:card" content="summary" />
	<meta name="twitter:title" content="Habit Completions & Progress History | Paced" />
	<meta
		name="twitter:description"
		content="View your habit completion history and track your progress over time."
	/>
</svelte:head>

<div class="container mx-auto max-w-5xl p-6 lg:py-10">
	<div class="mb-8 flex items-center justify-between">
		<h1 class="text-3xl font-bold">Habit Completions</h1>
	</div>

	<Card.Root class="border-zinc-800 bg-zinc-900/50 shadow-xl">
		<Card.Header class="pb-2">
			<Card.Title class="text-xl">Completed Activities</Card.Title>
			<Card.Description class="text-muted-foreground">
				View and track your habit completion history
			</Card.Description>
		</Card.Header>

		<Card.Content class="pt-4">
			{#if isLoading}
				<div class="flex items-center justify-center py-20">
					<div
						class="h-8 w-8 animate-spin rounded-full border-4 border-zinc-600 border-t-zinc-300"
					></div>
				</div>
			{:else if !habits || habits.length === 0}
				<div class="px-4 py-16 text-center">
					<div
						class="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-full bg-zinc-800"
					>
						<div class="text-2xl text-muted-foreground">?</div>
					</div>
					<h3 class="mb-2 text-xl font-medium">No habits found</h3>
					<p class="mx-auto max-w-md text-muted-foreground">
						Create some habits on the home page to start tracking your progress.
					</p>
				</div>
			{:else}
				<Tabs.Root value="all" onValueChange={handleTabChange}>
					<div class="mb-6 border-b border-zinc-800 pb-0.5">
						<Tabs.List class="flex flex-wrap gap-1">
							<Tabs.Trigger
								value="all"
								class="rounded-t-md px-4 py-2 data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:bg-zinc-800 data-[state=active]:text-white"
							>
								All Habits
							</Tabs.Trigger>
							{#each habits as habit}
								<Tabs.Trigger
									value={habit.id}
									class="whitespace-nowrap rounded-t-md px-4 py-2 data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:bg-zinc-800 data-[state=active]:text-white"
								>
									{habit.name}
								</Tabs.Trigger>
							{/each}
						</Tabs.List>
					</div>

					<div class="scrollbar-hide max-h-[65vh] overflow-y-auto">
						<Tabs.Content value="all">
							<CompletionsList showActions={true} />
						</Tabs.Content>

						{#each habits as habit}
							<Tabs.Content value={habit.id}>
								<CompletionsList habitId={habit.id} showActions={true} />
							</Tabs.Content>
						{/each}
					</div>
				</Tabs.Root>
			{/if}
		</Card.Content>
	</Card.Root>
</div>

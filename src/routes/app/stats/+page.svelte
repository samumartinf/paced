<script lang="ts">
	import {
		Card,
		CardContent,
		CardDescription,
		CardHeader,
		CardTitle
	} from '$lib/components/ui/card';
	import { Button } from '$lib/components/ui/button';
	import { ArrowLeftIcon, ConstructionIcon } from '@lucide/svelte';
	import { goto } from '$app/navigation';
</script>

<svelte:head>
	<title>Progress Analytics & Statistics | Paced</title>
	<meta
		name="description"
		content="View your productivity patterns and habit progress with detailed analytics and statistics. Track your growth, identify patterns, and optimize your routines with beautiful data visualizations."
	/>
	<meta
		name="keywords"
		content="productivity analytics, habit statistics, progress tracking, data visualization, personal analytics, habit insights, performance metrics"
	/>

	<!-- Open Graph -->
	<meta property="og:title" content="Progress Analytics & Statistics | Paced" />
	<meta
		property="og:description"
		content="View your productivity patterns and habit progress with detailed analytics and statistics. Track your growth and optimize your routines."
	/>
	<meta property="og:type" content="website" />

	<!-- Twitter -->
	<meta name="twitter:card" content="summary" />
	<meta name="twitter:title" content="Progress Analytics & Statistics | Paced" />
	<meta
		name="twitter:description"
		content="View your productivity patterns and habit progress with detailed analytics and statistics."
	/>
</svelte:head>

<div class="flex min-h-[80vh] items-center justify-center bg-background p-4">
	<Card class="w-full max-w-2xl text-center">
		<CardHeader>
			<div class="mb-4 animate-bounce">
				<ConstructionIcon class="mx-auto h-16 w-16 text-primary" />
			</div>
			<CardTitle class="text-3xl font-bold">🚧 Under Construction 🚧</CardTitle>
			<CardDescription class="mt-2 text-lg">
				Our stats page is getting a makeover! We're crunching numbers and polishing graphs to bring
				you the most beautiful analytics you've ever seen.
			</CardDescription>
		</CardHeader>
		<CardContent class="space-y-6">
			<div class="animate-pulse rounded-lg bg-muted/50 p-4">
				<p class="italic text-muted-foreground">
					"Please excuse our dust while we make this page absolutely ✨ magical ✨"
				</p>
			</div>
			<Button onclick={() => goto('/')} class="gap-2">
				<ArrowLeftIcon class="h-4 w-4" />
				Back to Safety
			</Button>
		</CardContent>
	</Card>
</div>

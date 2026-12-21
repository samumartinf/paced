<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { Heart } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import * as m from '$lib/paraglide/messages';

	// Polar checkout links (dashboard-managed catalog, org paced.app).
	const MONTHLY_URL = 'https://buy.polar.sh/polar_cl_PAcbV4ZHwmUFDdUH1csAC8nKcv0X0ooiIkZE42uoNP8';
	const ONETIME_URL = 'https://buy.polar.sh/polar_cl_EgIzNJ6HjgbD1XuOxZHMrJn2IFPSWl0d2jJU3UQQWdi';

	let justPaid = $state(false);

	onMount(() => {
		justPaid = !!page.url.searchParams.get('checkout_id');
	});
</script>

<svelte:head>
	<title>{m.support_title()} - Paced</title>
	<meta name="description" content={m.support_intro()} />
</svelte:head>

<div class="min-h-screen overflow-y-auto bg-background">
	<div class="container mx-auto max-w-2xl px-4 py-10 sm:py-14">
		{#if justPaid}
			<div
				class="mb-8 rounded-xl border border-emerald-200 bg-emerald-50 p-5 dark:border-emerald-800 dark:bg-emerald-950/30"
			>
				<h2 class="font-semibold text-emerald-900 dark:text-emerald-100">
					{m.support_thanks_title()}
				</h2>
				<p class="mt-1 text-sm text-emerald-800 dark:text-emerald-200">
					{m.support_thanks_body()}
				</p>
			</div>
		{/if}

		<div class="mb-8 text-center">
			<div
				class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-500/10"
			>
				<Heart class="h-6 w-6 text-rose-500" />
			</div>
			<h1 class="text-3xl font-bold tracking-tight sm:text-4xl">{m.support_title()}</h1>
			<p class="mx-auto mt-3 max-w-lg text-muted-foreground">{m.support_intro()}</p>
		</div>

		<div class="grid gap-4 sm:grid-cols-2">
			<div class="flex flex-col rounded-xl border border-border bg-card p-6 shadow-sm">
				<p class="text-sm font-medium uppercase tracking-wide text-muted-foreground">
					{m.support_monthly_name()}
				</p>
				<p class="mt-2 text-3xl font-bold">{m.support_monthly_price()}</p>
				<p class="mt-2 flex-1 text-sm text-muted-foreground">{m.support_monthly_desc()}</p>
				<Button
					href={MONTHLY_URL}
					target="_blank"
					rel="noopener noreferrer"
					size="lg"
					class="mt-5 h-12 w-full"
				>
					{m.support_monthly_cta()}
				</Button>
			</div>

			<div class="flex flex-col rounded-xl border border-border bg-card p-6 shadow-sm">
				<p class="text-sm font-medium uppercase tracking-wide text-muted-foreground">
					{m.support_onetime_name()}
				</p>
				<p class="mt-2 text-3xl font-bold">{m.support_onetime_price()}</p>
				<p class="mt-2 flex-1 text-sm text-muted-foreground">{m.support_onetime_desc()}</p>
				<Button
					href={ONETIME_URL}
					target="_blank"
					rel="noopener noreferrer"
					size="lg"
					variant="secondary"
					class="mt-5 h-12 w-full"
				>
					{m.support_onetime_cta()}
				</Button>
			</div>
		</div>

		<p class="mt-6 text-center text-xs text-muted-foreground">{m.support_fine_print()}</p>

		<div class="mt-10 text-center">
			<a href="/" class="text-sm text-muted-foreground underline-offset-4 hover:underline">
				{m.support_back_home()}
			</a>
		</div>
	</div>
</div>

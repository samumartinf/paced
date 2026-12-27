<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { Button } from '$lib/components/ui/button';
	import { isIOSDevice } from '$lib/utils/platform';
	import * as m from '$lib/paraglide/messages';

	// Polar checkout links (dashboard-managed catalog, org paced.app).
	const MONTHLY_URL = 'https://buy.polar.sh/polar_cl_PAcbV4ZHwmUFDdUH1csAC8nKcv0X0ooiIkZE42uoNP8';
	const ONETIME_URL = 'https://buy.polar.sh/polar_cl_TdvsCzri6boI1Aq098mFhGz9IW38yqcEr0AeY0Mstsh';

	let justPaid = $state(false);
	let isIOS = $state(false);

	onMount(() => {
		justPaid = !!page.url.searchParams.get('checkout_id');
		isIOS = isIOSDevice();
	});
</script>

{#if justPaid}
	<div
		class="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-800 dark:bg-emerald-950/30"
	>
		<p class="text-sm font-medium text-emerald-900 dark:text-emerald-100">
			{m.support_thanks_title()}
		</p>
		<p class="mt-1 text-sm text-emerald-800 dark:text-emerald-200">
			{m.support_thanks_body()}
		</p>
	</div>
{/if}

{#if isIOS}
	<p class="text-sm text-muted-foreground">{m.settings_support_ios_note()}</p>
{:else}
	<p class="text-sm text-muted-foreground">{m.support_intro()}</p>

	<div class="mt-4 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
		<div class="p-4">
			<div class="flex items-start justify-between gap-3">
				<div class="min-w-0">
					<p class="text-sm font-medium">{m.support_monthly_name()}</p>
					<p class="mt-0.5 text-sm text-muted-foreground">{m.support_monthly_desc()}</p>
				</div>
				<span class="shrink-0 text-[15px] font-semibold">{m.support_monthly_price()}</span>
			</div>
			<Button href={MONTHLY_URL} target="_blank" rel="noopener noreferrer" class="mt-3 h-11 w-full">
				{m.support_monthly_cta()}
			</Button>
		</div>

		<div class="p-4">
			<div class="flex items-start justify-between gap-3">
				<div class="min-w-0">
					<p class="text-sm font-medium">{m.support_onetime_name()}</p>
					<p class="mt-0.5 text-sm text-muted-foreground">{m.support_onetime_desc()}</p>
				</div>
				<span class="shrink-0 text-[15px] font-semibold">{m.support_onetime_price()}</span>
			</div>
			<Button
				href={ONETIME_URL}
				target="_blank"
				rel="noopener noreferrer"
				variant="outline"
				class="mt-3 h-11 w-full"
			>
				{m.support_onetime_cta()}
			</Button>
		</div>
	</div>

	<p class="mt-4 text-xs text-muted-foreground">{m.support_fine_print()}</p>
{/if}

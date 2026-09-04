<script lang="ts">
	import * as m from '$lib/paraglide/messages';
	import { Bot, ArrowRight } from '@lucide/svelte';
	import { goto } from '$app/navigation';
</script>

<svelte:head>
	<title>{m.settings_title()}</title>
</svelte:head>

<div class="h-full overflow-y-auto bg-background">
	<div class="container mx-auto max-w-3xl px-4 py-8 sm:py-12">
		<!-- Header -->
		<div class="mb-8">
			<h1 class="text-3xl font-bold tracking-tight">{m.settings_title()}</h1>
			<p class="mt-2 text-muted-foreground">Manage your account and integrations.</p>
		</div>

		<!-- Settings sections -->
		<div class="space-y-4">
			<!-- Connect AI card -->
			<button
				onclick={() => goto('/app/settings/connect')}
				class="w-full rounded-xl border border-border bg-card p-5 text-left shadow-sm transition-colors hover:bg-accent/50"
			>
				<div class="flex items-center justify-between">
					<div class="flex items-center gap-3">
						<div class="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
							<Bot class="h-5 w-5 text-primary" />
						</div>
						<div>
							<h2 class="font-semibold">{m.settings_connect_ai()}</h2>
							<p class="text-sm text-muted-foreground">Let your AI assistant help manage your habits and tasks</p>
						</div>
					</div>
					<ArrowRight class="h-5 w-5 text-muted-foreground" />
				</div>
			</button>
		</div>
	</div>
</div>

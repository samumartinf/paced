<script lang="ts">
	import { BicepsFlexed, LayoutDashboard, ListChecks, LogIn, Settings } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import Logo from './Logo.svelte';
	import InstallPWAButton from './InstallPWAButton.svelte';
	import * as m from '$lib/paraglide/messages';
	import { getIsAuthenticated } from '$lib/stores/auth-pocketbase.svelte';

	let selectedTab = $state('dashboard');

	$effect(() => {
		selectedTab = $page.url.pathname.split('/')[2] || 'dashboard';
	});

	function handleLogin() {
		goto('/auth/login');
	}
</script>

<nav
	class="border-b border-zinc-300 dark:border-zinc-700"
	style="padding-top: max(0px, env(safe-area-inset-top));"
>
	<div class="container mx-auto flex h-16 max-w-7xl items-center px-4 sm:h-14 sm:px-6">
		<div class="mr-3 flex items-center sm:mr-4">
			{#if getIsAuthenticated()}
				<a
					href="/app/dashboard"
					class="flex items-center text-lg font-semibold text-gray-900 dark:text-white"
				>
					<Logo size="md" variant="simplified" />
					<span
						class="ml-2 block bg-gradient-to-r from-purple-700 via-purple-500 to-blue-500 bg-clip-text text-transparent"
						>Paced</span
					>
				</a>
			{:else}
				<a href="/" class="flex items-center text-lg font-semibold text-gray-900 dark:text-white">
					<Logo size="md" variant="simplified" />
					<span
						class="ml-2 block bg-gradient-to-r from-purple-700 via-purple-500 to-blue-500 bg-clip-text text-transparent"
						>Paced</span
					>
				</a>
			{/if}
		</div>

		<div class="flex flex-1 items-center justify-end">
			<div class="flex items-center space-x-1 sm:space-x-2">
				{#if getIsAuthenticated()}
					<a
						href="/app/dashboard"
						class="group flex items-center px-2 py-2 text-sm font-medium transition-colors sm:px-3 {selectedTab ===
						'dashboard'
							? 'text-primary'
							: 'text-zinc-500 dark:text-zinc-400'}"
					>
						<LayoutDashboard class="h-4 w-4 sm:mr-2" />
						<span class="hidden sm:inline">{m.nav_dashboard()}</span>
					</a>
					<a
						href="/app/todos"
						class="group flex items-center px-2 py-2 text-sm font-medium transition-colors sm:px-3 {selectedTab ===
						'todos'
							? 'text-primary'
							: 'text-zinc-500 dark:text-zinc-400'}"
					>
						<ListChecks class="h-4 w-4 sm:mr-2" />
						<span class="hidden sm:inline">{m.nav_tasks()}</span>
					</a>
					<a
						href="/app/habits"
						class="group flex items-center px-2 py-2 text-sm font-medium transition-colors sm:px-3 {selectedTab ===
						'habits'
							? 'text-primary'
							: 'text-zinc-500 dark:text-zinc-400'}"
					>
						<BicepsFlexed class="h-4 w-4 sm:mr-2" />
						<span class="hidden sm:inline">{m.nav_habits()}</span>
					</a>

					<InstallPWAButton />
					<a
						href="/app/settings"
						aria-label={m.settings_title()}
						title={m.settings_title()}
						class="ml-1 flex h-9 w-9 items-center justify-center rounded-md transition-colors sm:ml-2 {selectedTab ===
						'settings'
							? 'bg-muted text-foreground'
							: 'text-zinc-500 hover:bg-muted hover:text-foreground dark:text-zinc-400'}"
					>
						<Settings class="h-4 w-4" />
					</a>
				{:else}
					<InstallPWAButton />
					<Button variant="ghost" onclick={handleLogin}>
						<LogIn class="mr-2 h-4 w-4" />
						<span>{m.nav_login()}</span>
					</Button>
				{/if}
			</div>
		</div>
	</div>
</nav>

<script lang="ts">
	import { Card, CardContent, CardHeader } from '$lib/components/ui/card';
	import { Button } from '$lib/components/ui/button';
	import { Sun, Moon, Home } from '@lucide/svelte';
	import { authActions } from '$lib/stores/auth-pocketbase.svelte';
	import { onMount } from 'svelte';
	import AuthGuard from '$lib/components/auth/AuthGuard.svelte';
	import LoginForm from '$lib/components/auth/LoginForm.svelte';
	import ServerPicker from '$lib/components/auth/ServerPicker.svelte';
	import { fade } from 'svelte/transition';
	import { browser } from '$app/environment';
	import { goto } from '$app/navigation';
	import * as m from '$lib/paraglide/messages';
	import { readStoredTheme, storeTheme } from '$lib/utils/theme-preference';

	// Theme management (shares mode-watcher's key so the app inherits the choice)
	let darkMode = $state(false);

	function toggleTheme() {
		darkMode = !darkMode;
		if (browser) {
			document.documentElement.classList.toggle('dark', darkMode);
			storeTheme(darkMode);
		}
	}

	// Initialize auth store with server data and theme
	onMount(() => {
		// Initialize auth and clear any existing auth state when visiting the login page
		authActions.initAuth();

		if (authActions.isAuthenticated()) {
			goto('/app/todos');
		}

		// Initialize theme from the shared theme key (mode-watcher's), legacy fallback
		const savedTheme = readStoredTheme();
		const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
		darkMode = savedTheme === 'dark' || (!savedTheme && prefersDark);

		if (darkMode) {
			document.documentElement.classList.add('dark');
		} else {
			document.documentElement.classList.remove('dark');
		}
	});
</script>

<svelte:head>
	<title>Sign in · Paced</title>
	<meta
		name="description"
		content="Sign in to Paced — the free, open-source habit tracker and task manager."
	/>
	<meta name="robots" content="noindex, follow" />
</svelte:head>

<AuthGuard requireAuth={false}>
	<div
		class="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-purple-50 via-blue-50 to-indigo-50 p-4 transition-colors duration-200 dark:from-gray-950 dark:via-purple-950/50 dark:to-indigo-950/50"
	>
		<!-- Decorative background elements -->
		<div
			class="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(147,51,234,0.08),transparent_50%)] dark:bg-[radial-gradient(circle_at_30%_20%,rgba(147,51,234,0.15),transparent_50%)]"
		></div>
		<div
			class="absolute inset-0 bg-[radial-gradient(circle_at_70%_80%,rgba(59,130,246,0.08),transparent_50%)] dark:bg-[radial-gradient(circle_at_70%_80%,rgba(59,130,246,0.15),transparent_50%)]"
		></div>
		<!-- Subtle grid pattern for depth -->
		<div
			class="absolute inset-0 bg-[linear-gradient(to_right,#8080800a_1px,transparent_1px),linear-gradient(to_bottom,#8080800a_1px,transparent_1px)] bg-[size:4rem_4rem] dark:bg-[linear-gradient(to_right,#ffffff05_1px,transparent_1px),linear-gradient(to_bottom,#ffffff05_1px,transparent_1px)]"
		></div>

		<!-- Home Button -->
		<div class="fixed left-8 z-50" style="top: max(1rem, env(safe-area-inset-top));">
			<Button
				variant="outline"
				size="sm"
				onclick={() => goto('/')}
				class="h-10 w-10 border-gray-200 bg-white p-0 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:hover:bg-gray-700"
			>
				<Home class="h-4 w-4 text-gray-600 dark:text-gray-300" />
			</Button>
		</div>

		<!-- Theme Toggle -->
		<div class="fixed right-8 z-50" style="top: max(1rem, env(safe-area-inset-top));">
			<Button
				variant="outline"
				size="sm"
				onclick={toggleTheme}
				class="h-10 w-10 border-gray-200 bg-white p-0 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:hover:bg-gray-700"
			>
				{#if darkMode}
					<Sun class="h-4 w-4 text-yellow-500" />
				{:else}
					<Moon class="h-4 w-4 text-gray-600" />
				{/if}
			</Button>
		</div>

		<div class="relative z-10" in:fade={{ duration: 600 }}>
			<Card
				class="w-full max-w-xl border border-gray-200 bg-white shadow-xl dark:border-gray-700 dark:bg-slate-900 sm:min-w-[550px]"
			>
				<CardHeader></CardHeader>
				<CardContent class="space-y-4">
					<LoginForm onLogin={() => goto('/app/todos')} />
					<ServerPicker />
				</CardContent>
			</Card>
		</div>
	</div>
</AuthGuard>

<style>
	:global(html) {
		scroll-behavior: smooth;
	}
</style>

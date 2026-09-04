<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Sun, Moon, Languages } from '@lucide/svelte';
	import { goto } from '$app/navigation';
	import { fly, fade, scale } from 'svelte/transition';
	import { browser } from '$app/environment';
	import Logo from '$lib/components/Logo.svelte';
	import { ArrowRight, Sparkles } from '@lucide/svelte';
	import * as m from '$lib/paraglide/messages';
	import { getLocale, setLocale, locales } from '$lib/paraglide/runtime';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu/index.js';

	let darkMode = $state(false);
	let mounted = $state(false);

	// Animation state for transitions
	let isTransitioning = $state(false);

	$effect(() => {
		initialize();
		mounted = true;
	});

	function toggleTheme() {
		darkMode = !darkMode;
		if (browser) {
			if (darkMode) {
				document.documentElement.classList.add('dark');
				localStorage.setItem('theme', 'dark');
			} else {
				document.documentElement.classList.remove('dark');
				localStorage.setItem('theme', 'light');
			}
		}
	}

	async function handleGetStarted() {
		isTransitioning = true;
		await goto('/app/todos', { replaceState: true });
	}

	function getLanguageName(locale: string) {
		switch (locale) {
			case 'en':
				return 'EN';
			case 'es':
				return 'ES';
			default:
				return locale.toUpperCase();
		}
	}

	function handleLanguageChange(locale: string) {
		if (browser) {
			document.cookie = `PARAGLIDE_LOCALE=${locale}; path=/; max-age=34560000`;
		}
		setLocale(locale as any, { reload: false });
		if (browser) {
			setTimeout(() => {
				window.location.reload();
			}, 100);
		}
	}

	function initialize() {
		if (browser) {
			const savedTheme = localStorage.getItem('theme');
			const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
			darkMode = savedTheme === 'dark' || (!savedTheme && prefersDark);

			if (darkMode) {
				document.documentElement.classList.add('dark');
			} else {
				document.documentElement.classList.remove('dark');
			}
		}
	}
</script>

<div
	class="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-purple-50 via-blue-50 to-indigo-50 p-4 transition-colors duration-200 dark:from-gray-950 dark:via-purple-950/50 dark:to-indigo-950/50"
>
	<!-- Decorative background elements -->
	<div
		class="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(147,51,234,0.08),transparent_50%)] dark:bg-[radial-gradient(circle_at_30%_20%,rgba(147,51,234,0.15),transparent_50%)]"
	></div>
	<div
		class="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_70%_80%,rgba(59,130,246,0.08),transparent_50%)] dark:bg-[radial-gradient(circle_at_70%_80%,rgba(59,130,246,0.15),transparent_50%)]"
	></div>
	<!-- Subtle grid pattern for depth -->
	<div
		class="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,#8080800a_1px,transparent_1px),linear-gradient(to_bottom,#8080800a_1px,transparent_1px)] bg-[size:4rem_4rem] dark:bg-[linear-gradient(to_right,#ffffff05_1px,transparent_1px),linear-gradient(to_bottom,#ffffff05_1px,transparent_1px)]"
	></div>

	<div class="w-full max-w-lg">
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
		<!-- Theme Toggle -->
		<div class="fixed right-20 z-50" style="top: max(1rem, env(safe-area-inset-top));">
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<button
							{...props}
							class="inline-flex h-10 w-12 items-center justify-center rounded-md border border-gray-200 bg-white px-2 text-xs font-medium text-foreground hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-white dark:hover:bg-gray-700"
						>
							{getLanguageName(getLocale())}
						</button>
					{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content class="w-24 dark:border-gray-800" align="end">
					{#each locales as locale}
						<DropdownMenu.Item
							onclick={() => handleLanguageChange(locale)}
							class="flex items-center justify-between text-xs {getLocale() === locale
								? 'bg-accent'
								: ''}"
						>
							{getLanguageName(locale)}
							{#if getLocale() === locale}
								<span class="ml-auto text-xs">✓</span>
							{/if}
						</DropdownMenu.Item>
					{/each}
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		</div>

		<!-- Main content -->
		<div class="flex flex-col items-center space-y-8 text-center">
			<div in:fly={{ y: 50, duration: 800, delay: 100 }}>
				<Logo size="2xl" class="drop-shadow-lg" />
			</div>

			<div class="space-y-3">
				<h1 class="text-6xl font-light text-gray-900 dark:text-white">
					{m.onboarding_welcome_title()}
				</h1>
				<p class="text-3xl font-light leading-tight text-gray-700 dark:text-gray-200">
					{@html m.onboarding_welcome_description()}
				</p>
			</div>

			<div class="flex items-center gap-2 text-sm text-muted-foreground/60">
				<Sparkles class="h-4 w-4" />
				<span>{m.onboarding_ready_description()}</span>
			</div>

			<!-- Transition animation overlay -->
			{#if isTransitioning}
				<div
					class="fixed inset-0 z-[60] flex items-center justify-center bg-background"
					in:scale={{ duration: 300 }}
					out:fade={{ duration: 300 }}
				>
					<div class="flex items-center gap-2">
						<div
							class="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
						></div>
						<span class="text-sm font-medium">Loading your workspace...</span>
					</div>
				</div>
			{/if}

			<!-- Get Started button -->
			<div class="flex flex-col items-center gap-4" in:fly={{ y: 50, duration: 800, delay: 400 }}>
				<Button
					onclick={handleGetStarted}
					size="lg"
					class="rounded-full bg-gradient-to-r from-purple-500 to-blue-600 px-12 py-5 text-lg font-medium text-white shadow-lg transition-all hover:scale-105 hover:shadow-xl dark:from-purple-500 dark:to-blue-500"
				>
					{#if isTransitioning}
						<div
							class="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
						></div>
					{:else}
						{m.onboarding_get_started()}
						<ArrowRight class="ml-2 h-4 w-4" />
					{/if}
				</Button>
			</div>
		</div>
	</div>
</div>

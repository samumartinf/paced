<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Sun, Moon, Languages } from '@lucide/svelte';
	import { goto } from '$app/navigation';
	import { fly, fade, scale } from 'svelte/transition';
	import { browser } from '$app/environment';
	import { base } from '$app/paths';
	import DeviceShowcase from '$lib/components/landingpage/DeviceShowcase.svelte';
	import Footer from '$lib/components/landingpage/Footer.svelte';
	import Features from '$lib/components/landingpage/Features.svelte';
	import About from '$lib/components/landingpage/About.svelte';
	import Hero from '$lib/components/landingpage/Hero.svelte';
	import Welcome from '$lib/components/landingpage/Welcome.svelte';
	import * as m from '$lib/paraglide/messages';
	import { getLocale, setLocale, locales } from '$lib/paraglide/runtime';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu/index.js';
	import { getIsAuthenticated } from '$lib/stores/auth-pocketbase.svelte';
	// Theme management
	let darkMode = $state(false);

	// Animation state for theme toggle
	let mounted = $state(false);

	// Track if app has been installed
	let isAppInstalled = $state(false);

	// Trigger animations after component initialization
	$effect(() => {
		initialize();
		mounted = true;
		checkIfInstalled();
	});

	// Client-side redirect for authenticated users (preserves SEO)
	$effect(() => {
		if (browser && getIsAuthenticated()) {
			goto('/app/todos');
		}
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

	function handleLanguageChange(locale: string) {
		// Set the cookie manually to ensure it's set correctly
		if (browser) {
			document.cookie = `PARAGLIDE_LOCALE=${locale}; path=/; max-age=34560000`;
		}

		setLocale(locale as any, { reload: false });

		// Force a page refresh to ensure the new locale takes effect
		if (browser) {
			setTimeout(() => {
				window.location.reload();
			}, 100);
		}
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

	// Initialize theme from localStorage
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

	// Check if app is installed (PWA or Tauri)
	function checkIfInstalled() {
		if (browser) {
			// Check for Tauri environment (dynamic check to avoid TS errors in dev)
			const isTauri = (window as any).__TAURI__ !== undefined;

			// Check for PWA installation by looking at storage flags
			// Users who have installed the app will have this flag set
			const installedFlag = localStorage.getItem('paced_installed') === 'true';

			// Also check if served from manifest (installed PWA)
			const hasManifest = window.matchMedia('(display-mode: standalone)').matches;

			isAppInstalled = isTauri || installedFlag || hasManifest;
		}
	}
</script>

<svelte:head>
	{#if isAppInstalled}
		<title>Welcome to Paced</title>
	{:else}
		<title>{m.landing_page_title()}</title>
	{/if}

	<meta
		name="description"
		content={isAppInstalled ? m.onboarding_ready_description() : m.landing_page_description()}
	/>
	<meta name="keywords" content={m.landing_page_keywords()} />

	<!-- Open Graph -->
	<meta
		property="og:title"
		content={isAppInstalled ? 'Welcome to Paced' : m.landing_page_title()}
	/>
	<meta
		property="og:description"
		content={isAppInstalled ? m.onboarding_ready_description() : m.landing_page_description()}
	/>
	<meta property="og:type" content="website" />
	{#if isAppInstalled}
		<meta property="og:image" content="/icons/new-icon/cadence-logo-default.png" />
	{:else}
		<meta property="og:image" content="{base}/icons/new-icon/cadence-logo-default.png" />
	{/if}

	<!-- Twitter -->
	<meta name="twitter:card" content="summary_large_image" />
	<meta
		name="twitter:title"
		content={isAppInstalled ? 'Welcome to Paced' : m.landing_page_title()}
	/>
	<meta
		name="twitter:description"
		content={isAppInstalled ? m.onboarding_ready_description() : m.landing_page_description()}
	/>
	{#if isAppInstalled}
		<meta name="twitter:image" content="/icons/new-icon/cadence-logo-default.png" />
	{:else}
		<meta name="twitter:image" content="{base}/icons/new-icon/cadence-logo-default.png" />
	{/if}
</svelte:head>

{#if isAppInstalled}
	<Welcome />
{:else}
	<div class="h-full overflow-y-auto overflow-x-hidden">
		<div class="min-h-screen scroll-smooth">
			<!-- Theme Toggle & Language Selector -->
			{#if mounted}
				<div
					class="fixed right-5 z-50 flex gap-2 pb-[env(safe-area-inset-bottom)]"
					style="padding-top: max(1.25rem, env(safe-area-inset-top));"
					in:fly={{ y: -20, duration: 500, delay: 100 }}
				>
					<!-- Language Selector -->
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

					<!-- Theme Toggle -->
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
			{/if}

			<!-- Hero Section -->
			<Hero />

			<!-- device showcase -->
			<DeviceShowcase />

			<!-- Features Section -->
			<Features />

			<!-- About -->
			<About />

			<!-- Open source note (server-rendered so crawlers see it) -->
			<div class="px-6 pb-6 text-center">
				<a
					href="https://github.com/samumartinf/paced"
					target="_blank"
					rel="noopener noreferrer"
					class="text-sm text-gray-500 underline-offset-4 transition-colors hover:text-gray-900 hover:underline dark:text-gray-400 dark:hover:text-white"
				>
					{m.landing_open_source()}
				</a>
			</div>

			<!-- Footer -->
			<Footer />
		</div>
	</div>
{/if}

<style>
	:global(html) {
		scroll-behavior: smooth;
	}

	@keyframes pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.1);
		}
	}
</style>

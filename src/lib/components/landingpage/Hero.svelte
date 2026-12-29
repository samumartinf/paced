<script>
	import Logo from '$lib/components/Logo.svelte';
	import HeroDeviceShowcase from '$lib/components/landingpage/HeroDeviceShowcase.svelte';
	import { Monitor, Github } from '@lucide/svelte';
	import { fly, fade } from 'svelte/transition';
	import { onMount } from 'svelte';
	import * as m from '$lib/paraglide/messages';

	// Always true: content must be in the server-rendered HTML for crawlers and
	// LLM agents; the intro transitions simply skip on hydration.
	let mounted = $state(true);

	onMount(() => {
		mounted = true;
	});
</script>

<section
	class="relative min-h-screen overflow-hidden bg-gradient-to-br from-purple-50 via-blue-50 to-indigo-50 dark:from-gray-950 dark:via-purple-950/50 dark:to-indigo-950/50"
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

	<div
		class="relative mx-auto grid min-h-screen max-w-7xl grid-cols-1 items-center gap-8 px-6 py-12 lg:grid-cols-2 lg:gap-12"
	>
		<!-- Left side - Content -->
		<div
			class="flex flex-col justify-center space-y-8 pt-5 text-center lg:text-left"
			style="padding-bottom: env(safe-area-inset-bottom); padding-top: env(safe-area-inset-top)"
		>
			<!-- Logo and Title -->
			{#if mounted}
				<div in:fly={{ y: 50, duration: 800, delay: 100 }}>
					<div class="mb-6 flex items-center justify-center gap-4 lg:justify-start">
						<Logo size="lg" class="lg:scale-125" />
						<h1 class="text-6xl font-light text-gray-900 dark:text-white md:text-7xl lg:text-8xl">
							{m.landing_hero_title()}
						</h1>
					</div>
				</div>
			{/if}

			<!-- Tagline -->
			{#if mounted}
				<div in:fly={{ y: 50, duration: 800, delay: 200 }}>
					<p class="text-3xl font-light leading-tight text-gray-700 dark:text-gray-200 md:text-4xl">
						{@html m.landing_hero_tagline()}
					</p>
				</div>
			{/if}

			<!-- Description -->
			{#if mounted}
				<div in:fly={{ y: 50, duration: 800, delay: 300 }}>
					<p
						class="mx-auto max-w-xl text-lg leading-relaxed text-gray-600 dark:text-gray-300 lg:mx-0"
					>
						{m.landing_hero_description()}
					</p>
				</div>
			{/if}

			<!-- CTA Buttons -->
			{#if mounted}
				<div
					class="flex flex-col items-center gap-4 lg:items-start"
					in:fly={{ y: 50, duration: 800, delay: 400 }}
				>
					<a
						href="/auth/login"
						data-umami-event="cta_click"
						data-umami-event-placement="hero"
						data-umami-event-target="web"
					>
						<button
							class="rounded-full bg-gradient-to-r from-purple-600 to-blue-600 px-8 py-4 text-lg font-medium text-white shadow-lg transition-all hover:scale-105 hover:shadow-xl dark:from-purple-500 dark:to-blue-500"
						>
							{m.landing_hero_download_ios()}
						</button>
					</a>
					<div class="flex items-center gap-3">
						<a
							href="https://apps.apple.com/gb/app/paced/id6751472381"
							data-umami-event="cta_click"
							data-umami-event-placement="hero"
							data-umami-event-target="ios"
							target="_blank"
							rel="noopener noreferrer"
							class="transition-opacity hover:opacity-80"
						>
							<img
								src="/images/apple-store/DownloadAppStore.svg"
								alt={m.landing_hero_app_store()}
								class="h-[40px] w-auto"
							/>
						</a>
						<a
							href="https://play.google.com/store/apps/details?id=app.paced.samuelmf&hl=en_GB"
							data-umami-event="cta_click"
							data-umami-event-placement="hero"
							data-umami-event-target="android"
							target="_blank"
							rel="noopener noreferrer"
							class="transition-opacity hover:opacity-80"
						>
							<img
								src="/images/play-store/DownloadPlay.svg"
								alt={m.landing_hero_play_store()}
								class="h-[40px] w-auto"
							/>
						</a>
					</div>
					<div class="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 lg:justify-start">
						<a
							href="https://github.com/samumartinf/paced/releases/latest"
							data-umami-event="cta_click"
							data-umami-event-placement="hero"
							data-umami-event-target="desktop"
							target="_blank"
							rel="noopener noreferrer"
							class="flex items-center gap-2 text-sm text-gray-500 transition-colors hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
						>
							<Monitor class="h-4 w-4" />
							{m.landing_hero_desktop_downloads()}
						</a>
						<a
							href="https://github.com/samumartinf/paced"
							target="_blank"
							rel="noopener noreferrer"
							class="flex items-center gap-2 text-sm text-gray-500 transition-colors hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
						>
							<Github class="h-4 w-4" />
							{m.landing_hero_github()}
						</a>
					</div>
				</div>
			{/if}
		</div>

		<!-- Right side - Device Mockups -->
		<HeroDeviceShowcase bind:mounted />
	</div>

	<!-- Scroll indicator -->
	<div class="absolute bottom-8 left-1/2 -translate-x-1/2 transform">
		<div
			class="flex h-10 w-6 justify-center rounded-full border-2 border-gray-400 dark:border-gray-500"
		>
			<div class="mt-2 h-3 w-1 animate-bounce rounded-full bg-gray-500 dark:bg-gray-400"></div>
		</div>
	</div>
</section>

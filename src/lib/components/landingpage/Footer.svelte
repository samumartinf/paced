<script lang="ts">
	import { fly } from 'svelte/transition';
	import { onMount } from 'svelte';
	import * as m from '$lib/paraglide/messages';

	// Animation state
	// Always true so the whole section is in the server-rendered HTML.
	let mounted = $state(true);
	let sectionElement: HTMLElement;

	onMount(() => {
		// Create intersection observer to trigger animations when section enters view
		const observer = new IntersectionObserver(
			(entries) => {
				entries.forEach((entry) => {
					if (entry.isIntersecting) {
						mounted = true;
						observer.disconnect(); // Only trigger once
					}
				});
			},
			{
				threshold: 0.1, // Trigger when 10% of the section is visible
				rootMargin: '0px 0px -100px 0px' // Start animation slightly before fully in view
			}
		);

		if (sectionElement) {
			observer.observe(sectionElement);
		}

		return () => {
			observer.disconnect();
		};
	});
</script>

<footer
	bind:this={sectionElement}
	class="relative overflow-hidden bg-gradient-to-br from-purple-50 via-blue-50 to-indigo-50 px-6 py-16 dark:from-gray-950 dark:via-purple-950/50 dark:to-indigo-950/50"
>
	<!-- Subtle background accents -->
	<div
		class="absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(147,51,234,0.06),transparent_50%)] dark:bg-[radial-gradient(circle_at_50%_20%,rgba(147,51,234,0.12),transparent_50%)]"
	></div>
	<div
		class="absolute inset-0 bg-[radial-gradient(circle_at_50%_80%,rgba(59,130,246,0.06),transparent_50%)] dark:bg-[radial-gradient(circle_at_50%_80%,rgba(59,130,246,0.12),transparent_50%)]"
	></div>

	<div class="relative mx-auto max-w-4xl text-center">
		<!-- Logo -->
		{#if mounted}
			<div class="mb-8" in:fly={{ y: 50, duration: 800, delay: 100 }}>
				<div
					class="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500 to-blue-600"
				>
					<svg class="h-6 w-6 text-white" viewBox="0 0 24 24" fill="currentColor">
						<path
							d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"
						/>
					</svg>
				</div>
				<h4 class="text-2xl font-light text-gray-900 dark:text-white">Paced</h4>
			</div>
		{/if}

		<!-- CTA -->
		{#if mounted}
			<div class="mb-12" in:fly={{ y: 50, duration: 800, delay: 200 }}>
				<h3 class="mb-4 text-2xl font-light text-gray-900 dark:text-white md:text-3xl">
					{m.landing_footer_cta_title()}
				</h3>
				<p class="mb-8 text-gray-600 dark:text-gray-300">
					{m.landing_footer_cta_description()}
				</p>
				<div class="flex flex-col justify-center gap-4 sm:flex-row">
					<a
						href="/auth/login"
						data-umami-event="cta_click"
						data-umami-event-placement="footer"
						data-umami-event-target="web"
					>
						<button
							class="rounded-full bg-gray-900 px-8 py-3 font-medium text-white transition-colors hover:bg-gray-800 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-100"
						>
							{m.landing_footer_download_ios()}
						</button>
					</a>
				</div>
			</div>
		{/if}

		<!-- Support link -->
		{#if mounted}
			<div class="mb-4" in:fly={{ y: 50, duration: 800, delay: 400 }}>
				<a
					href="/support"
					data-umami-event="cta_click"
					data-umami-event-placement="footer"
					data-umami-event-target="support"
					class="text-sm text-gray-500 underline-offset-4 transition-colors hover:text-gray-900 hover:underline dark:text-gray-400 dark:hover:text-white"
				>
					{m.landing_footer_support()}
				</a>
			</div>
		{/if}

		<!-- GitHub link -->
		{#if mounted}
			<div class="mb-4" in:fly={{ y: 50, duration: 800, delay: 400 }}>
				<a
					href="https://github.com/samumartinf/paced"
					target="_blank"
					rel="noopener noreferrer"
					class="text-sm text-gray-500 underline-offset-4 transition-colors hover:text-gray-900 hover:underline dark:text-gray-400 dark:hover:text-white"
				>
					{m.landing_hero_github()}
				</a>
			</div>
		{/if}

		<!-- Copyright -->
		{#if mounted}
			<p
				class="text-sm text-gray-400 dark:text-gray-500"
				in:fly={{ y: 50, duration: 800, delay: 400 }}
			>
				{m.landing_footer_copyright({ year: new Date().getFullYear() })}
			</p>
		{/if}
	</div>
</footer>

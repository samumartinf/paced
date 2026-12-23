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
				threshold: 0.3, // Trigger when 30% of the section is visible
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

<section
	bind:this={sectionElement}
	class="relative overflow-hidden bg-white px-6 py-20 dark:bg-gray-950"
>
	<!-- Subtle background accents -->
	<div
		class="absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,rgba(147,51,234,0.03),transparent_40%)] dark:bg-[radial-gradient(circle_at_30%_50%,rgba(147,51,234,0.08),transparent_40%)]"
	></div>
	<div
		class="absolute inset-0 bg-[radial-gradient(circle_at_70%_50%,rgba(59,130,246,0.03),transparent_40%)] dark:bg-[radial-gradient(circle_at_70%_50%,rgba(59,130,246,0.08),transparent_40%)]"
	></div>

	<div class="relative mx-auto max-w-6xl">
		{#if mounted}
			<div
				class="grid grid-cols-1 items-center gap-16 lg:grid-cols-2"
				in:fly={{ y: 100, duration: 1000, delay: 100 }}
			>
				<!-- Developer Photo -->
				<div class="flex justify-center lg:justify-start">
					<div class="relative">
						<img
							src="/images/me-and-doggy.jpeg"
							alt="Developer portrait"
							class="h-120 w-80 rounded-2xl"
						/>
					</div>
				</div>

				<!-- About Content -->
				<div class="mx-auto space-y-8 px-4">
					<div class="space-y-4">
						<h2 class="text-4xl font-light text-gray-900 dark:text-white md:text-5xl">
							{m.landing_about_title()}
						</h2>
						<p class="text-xl leading-relaxed text-gray-600 dark:text-gray-300">
							{m.landing_about_greeting()}
						</p>
					</div>

					<div class="space-y-6 text-lg text-gray-600 dark:text-gray-300">
						<p>
							{m.landing_about_paragraph_1()}
						</p>

						<p>
							{m.landing_about_paragraph_2()}
						</p>

						<p>
							{m.landing_about_paragraph_3()}
						</p>
					</div>

					<!-- Contact/Social -->
					<div class="flex flex-wrap gap-4 pt-4">
						<a
							href="mailto:hello@paced.app"
							class="inline-flex items-center rounded-full bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
						>
							<svg class="mr-2 h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
								<path d="M2.003 5.884L10 9.882l7.997-3.998A2 2 0 0016 4H4a2 2 0 00-1.997 1.884z"
								></path>
								<path d="M18 8.118l-8 4-8-4V14a2 2 0 002 2h12a2 2 0 002-2V8.118z"></path>
							</svg>
							{m.landing_about_get_in_touch()}
						</a>
					</div>
				</div>
			</div>
		{/if}

		{#if mounted}
			<div class="mt-10 flex justify-center" in:fly={{ y: 50, duration: 800, delay: 400 }}>
				<a href="https://www.buymeacoffee.com/samumartinf" target="_blank"
					><img
						src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png"
						alt="Buy Me A Coffee"
						style="height: 60px !important;width: 217px !important;"
					/></a
				>
			</div>
		{/if}

		<!-- Quote/Mission -->
		<!-- <div class="mt-20 text-center">
			<blockquote
				class="mx-auto max-w-3xl text-2xl font-light italic leading-relaxed text-gray-900 dark:text-white md:text-3xl"
			>
				"Great software should feel invisible—it should just work, beautifully and intuitively, so
				you can focus on what matters most."
			</blockquote>
			<p class="mt-6 text-gray-500 dark:text-gray-400">— Your philosophy on app development</p>
		</div> -->
	</div>
</section>

<script lang="ts">
	// Components
	import IpadMock from './devices/IpadMock.svelte';
	import IphoneMock from './devices/IphoneMock.svelte';
	import MacbookMock from './devices/MacbookMock.svelte';
	import { fly } from 'svelte/transition';
	import { onMount } from 'svelte';
	import * as m from '$lib/paraglide/messages';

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
	class="relative overflow-hidden bg-gradient-to-br from-indigo-50 via-purple-50 to-blue-50 px-6 py-20 dark:from-gray-950 dark:via-indigo-950/50 dark:to-purple-950/50"
>
	<!-- Subtle background accents -->
	<div
		class="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(147,51,234,0.06),transparent_50%)] dark:bg-[radial-gradient(circle_at_50%_50%,rgba(147,51,234,0.12),transparent_50%)]"
	></div>
	<div
		class="absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(59,130,246,0.06),transparent_50%)] dark:bg-[radial-gradient(circle_at_80%_20%,rgba(59,130,246,0.12),transparent_50%)]"
	></div>

	<div class="relative">
		<!-- Section header -->
		{#if mounted}
			<div class="mb-16 text-center" in:fly={{ y: 50, duration: 800, delay: 100 }}>
				<h2 class="mb-6 text-4xl font-light text-gray-900 dark:text-white md:text-5xl">
					{m.landing_devices_title()}
				</h2>
				<p class="mx-auto max-w-2xl text-xl text-gray-600 dark:text-gray-300">
					{m.landing_devices_description()}
				</p>
			</div>
		{/if}

		<!-- Device mockups - Responsive design -->

		<!-- Desktop/Tablet: Overlapping style -->
		{#if mounted}
			<div class="relative mx-auto hidden h-[700px] max-w-7xl scale-75 md:block lg:scale-100">
				<!-- MacBook mockup - Background layer (flies in from top) -->
				<div
					class="absolute left-1/2 top-0 z-10 -translate-x-1/2 transform"
					in:fly={{ y: -100, duration: 1000, delay: 200 }}
				>
					<div
						class="hover:translate-z-20 transform transition-all duration-300 hover:-translate-y-3 hover:scale-105"
					>
						<MacbookMock view="task" message="Mac" />
					</div>
				</div>

				<!-- iPad mockup - Left overlap (flies in from left) -->
				<div
					class="absolute bottom-3 right-0 z-10 rotate-[8deg] transform"
					in:fly={{ x: -100, duration: 1000, delay: 400 }}
				>
					<div
						class="hover:translate-z-10 transform transition-all duration-300 hover:-translate-y-3 hover:scale-105"
					>
						<IpadMock view="habit" orientation="portrait" kanban={false} message="iPad" />
					</div>
				</div>

				<!-- iPhone mockup - Right overlap (flies in from right) -->
				<div
					class="absolute bottom-5 left-2 z-10 rotate-[-12deg] transform"
					in:fly={{ x: 100, duration: 1000, delay: 600 }}
				>
					<div
						class="hover:translate-z-10 transform transition-all duration-300 hover:-translate-y-3 hover:scale-105"
					>
						<IphoneMock view="task" message="iPhone" />
					</div>
				</div>
			</div>
		{/if}

		<!-- Mobile: Simple stacked layout -->
		{#if mounted}
			<div class="mx-auto space-y-16 md:hidden" in:fly={{ y: 100, duration: 1000, delay: 400 }}>
				<!-- iPhone mockup - Featured on mobile -->
				<div class="flex flex-col items-center gap-5">
					<div class="">
						<IphoneMock view="task" message=" " />
					</div>
					<p class="text-lg text-gray-500 dark:text-gray-400">iPhone</p>
				</div>

				<!-- iPad mockup - Secondary -->
				<div class="flex flex-col items-center">
					<div style="transform:scale(0.8)">
						<IpadMock view="habit" orientation="portrait" kanban={false} message="" />
					</div>
					<p class="text-lg text-gray-500 dark:text-gray-400">iPad</p>
				</div>

				<!-- MacBook mockup - Simplified for mobile -->
				<div class="flex flex-col items-center">
					<div style="transform:scale(0.4)">
						<MacbookMock view="task" />
					</div>
					<p class="text-lg text-gray-500 dark:text-gray-400">Mac</p>
				</div>
			</div>
		{/if}
	</div>
</section>

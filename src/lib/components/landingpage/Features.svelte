<script lang="ts">
    import IphoneMock from './devices/IphoneMock.svelte';
    import IpadMock from './devices/IpadMock.svelte';
    import { fly } from 'svelte/transition';
    import { onMount } from 'svelte';
    import * as m from '$lib/paraglide/messages';
    
    let mounted = $state(false);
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

<section bind:this={sectionElement} class="relative overflow-hidden bg-white px-6 py-20 dark:bg-gray-950">
	<!-- Subtle background accents -->
	<div class="absolute inset-0 bg-[radial-gradient(circle_at_20%_30%,rgba(147,51,234,0.03),transparent_40%)] dark:bg-[radial-gradient(circle_at_20%_30%,rgba(147,51,234,0.08),transparent_40%)]"></div>
	<div class="absolute inset-0 bg-[radial-gradient(circle_at_80%_70%,rgba(59,130,246,0.03),transparent_40%)] dark:bg-[radial-gradient(circle_at_80%_70%,rgba(59,130,246,0.08),transparent_40%)]"></div>

	<div class="relative mx-auto max-w-7xl">
         		<!-- Unified experience -->
		{#if mounted}
			<div class="text-center" in:fly={{ y: 50, duration: 800, delay: 100 }}>
				<h3 class="mb-6 text-3xl font-light text-gray-900 dark:text-white md:text-4xl">
					{m.landing_features_unified_title()}
				</h3>
				<p class="mx-auto max-w-3xl text-lg leading-relaxed text-gray-600 dark:text-gray-300">
					{m.landing_features_unified_description()}
				</p>
			</div>
		{/if}
		<!-- Features grid -->
         
		{#if mounted}
			<div class="grid grid-cols-1 mt-20 items-center gap-16 md:grid-cols-2" in:fly={{ y: 100, duration: 1000, delay: 300 }}>
				<!-- Habit Tracking -->
				<div class="order-2 md:order-1">
					<div class="space-y-6">
						<h3 class="text-3xl font-light text-gray-900 dark:text-white md:text-4xl">
							{m.landing_features_habit_title()}
						</h3>
						<p class="text-lg leading-relaxed text-gray-600 dark:text-gray-300">
							{m.landing_features_habit_description()}
						</p>
					</div>
				</div>

	            <!-- Device -->
				<div class="order-1 flex justify-center md:order-2">
	                <IphoneMock view="habit" />
				</div>

				<!-- Task Management -->
				<div class="flex-shrink-0 justify-center scale-75 lg:scale-100">
	                <IpadMock view="task" orientation="landscape" kanban={true} message="Kanban view" />
				</div>

				<div class="space-y-6">
					<h3 class="text-3xl font-light text-gray-900 dark:text-white md:text-4xl">
						{m.landing_features_task_title()}
					</h3>
					<p class="text-lg leading-relaxed text-gray-600 dark:text-gray-300">
						{m.landing_features_task_description()}
					</p>
					<div class="space-y-2 text-sm text-gray-500 dark:text-gray-400">
						<div class="flex items-center space-x-2">
							<svg class="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
								<path
									fill-rule="evenodd"
									d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
									clip-rule="evenodd"
								></path>
							</svg>
							<span>{m.landing_features_task_feature_1()}</span>
						</div>
						<div class="flex items-center space-x-2">
							<svg class="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
								<path
									fill-rule="evenodd"
									d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
									clip-rule="evenodd"
								></path>
							</svg>
							<span>{m.landing_features_task_feature_2()}</span>
						</div>
						<div class="flex items-center space-x-2">
							<svg class="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
								<path
									fill-rule="evenodd"
									d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
									clip-rule="evenodd"
								></path>
							</svg>
							<span>{m.landing_features_task_feature_3()}</span>
						</div>
					</div>
				</div>
			</div>
		{/if}
	</div>
</section>

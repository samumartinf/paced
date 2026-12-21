<script lang="ts">
	import MacTaskKanbanLight from '$lib/assets/screenshots/mac-task-kanban-light.png';
	import MacTaskKanbanDark from '$lib/assets/screenshots/mac-task-kanban-dark.png';
	import { onMount } from 'svelte';

	// Props
	const props = $props<{
		view: 'task';
		theme?: 'light' | 'dark';
		message?: string;
	}>();

	// Detect dark mode from document class if theme prop is not provided
	let isDarkMode = $state(false);

	let laptopWidthNum = 900;
	let laptopWidth = laptopWidthNum + 'px';
	let laptopHeightNum = Math.round((900 * 10) / 16);
	console.log(laptopHeightNum);
	let laptopHeight = laptopHeightNum + 'px';

	function checkDarkMode() {
		if (props.theme) {
			return props.theme === 'dark';
		} else {
			return document.documentElement.classList.contains('dark');
		}
	}

	// Initialize dark mode
	onMount(() => {
		isDarkMode = checkDarkMode();
	});

	// Watch for theme changes
	$effect(() => {
		isDarkMode = checkDarkMode();
	});

	// Watch for document class changes (for automatic dark mode detection)
	$effect(() => {
		if (!props.theme) {
			// Set up a mutation observer to watch for class changes
			const observer = new MutationObserver(() => {
				isDarkMode = checkDarkMode();
			});

			observer.observe(document.documentElement, {
				attributes: true,
				attributeFilter: ['class']
			});

			return () => observer.disconnect();
		}
	});

	// Compute the image based on view and dark mode
	let image = $derived(() => {
		return isDarkMode ? MacTaskKanbanDark : MacTaskKanbanLight;
	});
</script>

<!-- MacBook mockup -->
<div class="flex justify-center">
	<div class="relative">
		<!-- MacBook Screen -->
		<!-- Screen bezel -->
		<div
			class="rounded-xl bg-black p-1 shadow-2xl"
			style="width: {laptopWidth}; height: {laptopHeight};"
		>
			<!-- Screen content with notch -->
			<div class="relative h-full w-full overflow-hidden rounded-lg bg-black">
				<!-- Notch - smaller and more realistic -->
				<div
					class="absolute left-1/2 top-0 z-10 h-4 w-24 -translate-x-1/2 transform rounded-b-lg bg-black"
				></div>

				<!-- Screen image with margins to prevent cropping -->
				<div class="mb-3 h-full w-full overflow-hidden rounded-lg bg-background">
					<!-- macOS Window Frame -->
					<div class="relative h-full w-full pt-5">
						<!-- Window title bar -->
						<div
							class="absolute left-0 right-0 top-0 z-20 flex h-5 items-center rounded-t-lg bg-gray-100 px-3 dark:bg-gray-800"
						>
							<!-- Traffic light buttons -->
							<div class="flex gap-2">
								<div class="h-2 w-2 rounded-full bg-red-500"></div>
								<div class="h-2 w-2 rounded-full bg-yellow-500"></div>
								<div class="h-2 w-2 rounded-full bg-green-500"></div>
							</div>
						</div>

						<!-- App content -->
						<img
							src={image()}
							alt="Paced on MacBook - {props.view === 'task'
								? 'Task Management'
								: 'Habit Tracking'}"
							class="object-fit h-full w-full rounded-b-md"
						/>
					</div>
				</div>
			</div>
		</div>

		<!-- MacBook base/keyboard - more natural looking -->
		<div class="relative">
			<!-- Main base -->
			<div class="relative mx-auto -mt-1 h-4 bg-black shadow-md" style="width: {laptopWidth};">
				<!-- Subtle keyboard texture -->
				<div class="absolute inset-x-2 top-0 h-2 rounded-b-lg bg-black opacity-50"></div>
			</div>
			<!-- Bottom edge for depth -->
			<div
				class="mx-auto -mt-1 h-2 rounded-b-2xl bg-gradient-to-b from-gray-400 to-gray-500 opacity-60 shadow-lg dark:bg-black"
				style="width: {laptopWidth};"
			></div>
		</div>
	</div>

	<!-- Label -->
	{#if props.message}
		<div
			class="absolute -bottom-8 left-1/2 -translate-x-1/2 transform text-lg text-gray-500 dark:text-gray-400"
		>
			{props.message}
		</div>
	{/if}
</div>

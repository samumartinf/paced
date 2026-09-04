<script lang="ts">
	import IphoneMock from './devices/IphoneMock.svelte';
	import { fly, fade, scale } from 'svelte/transition';
	import { cubicOut, elasticOut } from 'svelte/easing';

	const { mounted = $bindable(false) } = $props<{
		mounted?: boolean;
	}>();
</script>

<!-- Hero Device Showcase - Dual iPhone storytelling with dynamic animations -->
<div class="relative flex items-center justify-center lg:justify-end">
	{#if mounted}
		<!-- Desktop/Tablet view: Two iPhones in elegant crossed arrangement -->
		<div class="hidden md:block relative w-full h-[700px] max-w-[600px] mx-auto lg:mx-0 lg:ml-auto lg:mr-12">
			<!-- Left iPhone (Tasks) - Rotated left, comes from bottom-left -->
			<div
				class="absolute left-0 top-20 z-20"
				in:fly={{ x: -150, y: 100, duration: 1200, delay: 500, easing: cubicOut }}
			>
				<div
					class="transform -rotate-12 transition-all duration-300 hover:rotate-[-8deg] hover:scale-105 hover:-translate-y-3"
					style="filter: drop-shadow(0 25px 50px rgba(0, 0, 0, 0.25));"
				>
					<IphoneMock view="task" />
				</div>
			</div>

			<!-- Right iPhone (Habits) - Rotated right, comes from bottom-right -->
			<div
				class="absolute right-0 top-8 z-30"
				in:fly={{ x: 150, y: 100, duration: 1200, delay: 700, easing: cubicOut }}
			>
				<div
					class="transform rotate-12 transition-all duration-300 hover:rotate-[8deg] hover:scale-105 hover:-translate-y-3"
					style="filter: drop-shadow(0 25px 50px rgba(0, 0, 0, 0.25));"
				>
					<IphoneMock view="habit" />
				</div>
			</div>

			<!-- Animated decorative elements - pulsing glow effects -->
			<div
				class="absolute left-0 top-1/3 h-48 w-48 rounded-full bg-gradient-to-r from-purple-400 to-purple-600 opacity-20 blur-3xl animate-pulse"
				in:scale={{ duration: 1500, delay: 900, easing: elasticOut, start: 0.5 }}
				style="animation-duration: 3s;"
			></div>
			<div
				class="absolute right-8 top-1/2 h-56 w-56 rounded-full bg-gradient-to-r from-blue-400 to-indigo-600 opacity-20 blur-3xl animate-pulse"
				in:scale={{ duration: 1500, delay: 1100, easing: elasticOut, start: 0.5 }}
				style="animation-duration: 4s; animation-delay: 1s;"
			></div>
			<div
				class="absolute left-1/2 bottom-8 h-40 w-40 rounded-full bg-gradient-to-r from-pink-400 to-purple-500 opacity-15 blur-3xl animate-pulse"
				in:scale={{ duration: 1500, delay: 1300, easing: elasticOut, start: 0.5 }}
				style="animation-duration: 5s; animation-delay: 2s;"
			></div>

			<!-- Subtle floating particles -->
			<div
				class="absolute left-12 top-12 h-2 w-2 rounded-full bg-purple-400 opacity-60 animate-bounce"
				in:fade={{ duration: 1000, delay: 1400 }}
				style="animation-duration: 3s; animation-delay: 0s;"
			></div>
			<div
				class="absolute right-20 top-20 h-3 w-3 rounded-full bg-blue-400 opacity-60 animate-bounce"
				in:fade={{ duration: 1000, delay: 1500 }}
				style="animation-duration: 4s; animation-delay: 1s;"
			></div>
			<div
				class="absolute left-1/3 bottom-24 h-2 w-2 rounded-full bg-indigo-400 opacity-60 animate-bounce"
				in:fade={{ duration: 1000, delay: 1600 }}
				style="animation-duration: 5s; animation-delay: 2s;"
			></div>
		</div>

		<!-- Mobile view: Two iPhones side-by-side without rotation for better readability -->
		<div class="md:hidden relative flex gap-4 items-center justify-center scale-75">
			<!-- Left iPhone (Tasks) -->
			<div
				class="relative z-20"
				in:fly={{ x: -50, duration: 1000, delay: 500, easing: cubicOut }}
			>
				<div
					class="transform transition-all duration-300 hover:scale-105 hover:-translate-y-2"
					style="filter: drop-shadow(0 20px 40px rgba(0, 0, 0, 0.25));"
				>
					<IphoneMock view="task" />
				</div>
			</div>

			<!-- Right iPhone (Habits) -->
			<div
				class="relative z-20"
				in:fly={{ x: 50, duration: 1000, delay: 700, easing: cubicOut }}
			>
				<div
					class="transform transition-all duration-300 hover:scale-105 hover:-translate-y-2"
					style="filter: drop-shadow(0 20px 40px rgba(0, 0, 0, 0.25));"
				>
					<IphoneMock view="habit" />
				</div>
			</div>

			<!-- Mobile decorative elements -->
			<div
				class="absolute top-1/4 -left-8 h-32 w-32 rounded-full bg-purple-400 opacity-20 blur-2xl animate-pulse"
				in:scale={{ duration: 1200, delay: 900, start: 0.5 }}
				style="animation-duration: 3s;"
			></div>
			<div
				class="absolute top-1/2 -right-8 h-36 w-36 rounded-full bg-blue-400 opacity-20 blur-2xl animate-pulse"
				in:scale={{ duration: 1200, delay: 1000, start: 0.5 }}
				style="animation-duration: 4s; animation-delay: 1s;"
			></div>
		</div>
	{/if}
</div>

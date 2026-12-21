<script lang="ts">
	import Logo from './Logo.svelte';
	import IphoneMock from './landingpage/devices/IphoneMock.svelte';
	import * as m from '$lib/paraglide/messages';
</script>

<!-- Google Play Feature Graphic - 1024x500 dimensions -->
<div
	class="relative flex h-[500px] w-[1024px] items-center overflow-hidden bg-gradient-to-br from-purple-600 to-blue-700"
>
	<!-- Subtle background accent -->
	<div class="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent"></div>

	<!-- Left side - Branding and text -->
	<div class="z-10 flex flex-1 flex-col justify-center py-12 pl-16">
		<!-- Logo and app name -->
		<div class="mb-8 flex items-center gap-6">
			<div class="rounded-2xl border border-black/20 bg-white/50 p-1 backdrop-blur-sm">
				<Logo size="2xl" variant="default" />
			</div>
			<div>
				<h1 class="text-6xl font-light tracking-tight text-white">Paced</h1>
				<p class="mt-1 text-xl font-light text-white">Elegant productivity</p>
			</div>
		</div>

		<!-- Key features -->
		<div class="mb-8 space-y-4">
			<div class="flex items-center gap-4">
				<div class="h-3 w-3 rounded-full bg-white"></div>
				<p class="text-lg font-medium text-white">Habit tracking made simple</p>
			</div>
			<div class="flex items-center gap-4">
				<div class="h-3 w-3 rounded-full bg-white"></div>
				<p class="text-lg font-medium text-white">Task management that works</p>
			</div>
			<div class="flex items-center gap-4">
				<div class="h-3 w-3 rounded-full bg-white"></div>
				<p class="text-lg font-medium text-white">Real-time sync across devices</p>
			</div>
		</div>

		<!-- Call to action -->
		<div class="text-2xl font-light text-white">Available on Phone, Tablet and Desktop</div>
	</div>

	<!-- Right side - Device showcase -->
	<div class="relative flex h-full flex-1 items-start justify-center overflow-hidden pt-20">
		<!-- Main iPhone mockup - zoomed in showing top portion -->
		<div class="relative z-20 -translate-x-12 translate-y-16 scale-150 transform">
			<IphoneMock view="task" theme="light" />
		</div>

		<!-- Secondary iPhone mockup (habit view) - behind and offset -->
		<div class="rotate-8 absolute right-4 top-4 z-10 translate-y-20 scale-125 transform opacity-70">
			<IphoneMock view="habit" theme="light" />
		</div>

		<!-- Subtle accent elements -->
		<div class="absolute left-8 top-16 h-6 w-6 rounded-full bg-white bg-opacity-15"></div>
		<div class="absolute bottom-24 left-16 h-4 w-4 rounded-full bg-white bg-opacity-15"></div>
	</div>
</div>

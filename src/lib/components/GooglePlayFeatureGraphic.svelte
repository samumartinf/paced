<script lang="ts">
	import Logo from './Logo.svelte';
	import IphoneMock from './landingpage/devices/IphoneMock.svelte';
	import * as m from '$lib/paraglide/messages';
</script>

<!-- Google Play Feature Graphic - 1024x500 dimensions -->
<div class="w-[1024px] h-[500px] bg-gradient-to-br from-purple-600 to-blue-700 relative overflow-hidden flex items-center">
	<!-- Subtle background accent -->
	<div class="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent"></div>

	<!-- Left side - Branding and text -->
	<div class="flex-1 pl-16 py-12 flex flex-col justify-center z-10">
		<!-- Logo and app name -->
		<div class="flex items-center gap-6 mb-8">
			<div class="p-1 rounded-2xl bg-white/50 backdrop-blur-sm border border-black/20">
				<Logo size="2xl" variant="default" />
			</div>
			<div>
				<h1 class="text-6xl font-light text-white tracking-tight">Paced</h1>
				<p class="text-xl text-white font-light mt-1">Elegant productivity</p>
			</div>
		</div>

		<!-- Key features -->
		<div class="space-y-4 mb-8">
			<div class="flex items-center gap-4">
				<div class="w-3 h-3 bg-white rounded-full"></div>
				<p class="text-lg text-white font-medium">Habit tracking made simple</p>
			</div>
			<div class="flex items-center gap-4">
				<div class="w-3 h-3 bg-white rounded-full"></div>
				<p class="text-lg text-white font-medium">Task management that works</p>
			</div>
			<div class="flex items-center gap-4">
				<div class="w-3 h-3 bg-white rounded-full"></div>
				<p class="text-lg text-white font-medium">Real-time sync across devices</p>
			</div>
		</div>

		<!-- Call to action -->
		<div class="text-2xl font-light text-white">
			Available on Phone, Tablet and Desktop
		</div>
	</div>

	<!-- Right side - Device showcase -->
	<div class="flex-1 relative h-full flex items-start justify-center pt-20 overflow-hidden">
		<!-- Main iPhone mockup - zoomed in showing top portion -->
		<div class="transform scale-150 relative z-20 translate-y-16 -translate-x-12">
			<IphoneMock view="task" theme="light" />
		</div>

		<!-- Secondary iPhone mockup (habit view) - behind and offset -->
		<div class="absolute top-4 right-4 transform scale-125 rotate-8 opacity-70 z-10 translate-y-20">
			<IphoneMock view="habit" theme="light" />
		</div>

		<!-- Subtle accent elements -->
		<div class="absolute top-16 left-8 w-6 h-6 bg-white bg-opacity-15 rounded-full"></div>
		<div class="absolute bottom-24 left-16 w-4 h-4 bg-white bg-opacity-15 rounded-full"></div>
	</div>

</div>


<script lang="ts">
	import { BicepsFlexed, LayoutDashboard, ListChecks, Settings } from '@lucide/svelte';
	import { page } from '$app/state';
	import { isAndroid } from '$lib/stores/tauri.svelte';
	import * as m from '$lib/paraglide/messages';
	import type { Component } from 'svelte';

	type TabId = 'dashboard' | 'todos' | 'habits';

	const TABS: {
		id: TabId;
		href: string;
		label: () => string;
		icon: Component<{ class?: string }>;
	}[] = [
		{
			id: 'dashboard',
			href: '/app/dashboard',
			label: () => m.nav_dashboard(),
			icon: LayoutDashboard
		},
		{ id: 'todos', href: '/app/todos', label: () => m.nav_tasks(), icon: ListChecks },
		{ id: 'habits', href: '/app/habits', label: () => m.nav_habits(), icon: BicepsFlexed }
	];

	let segment = $derived(page.url.pathname.split('/')[2] ?? 'dashboard');
	let activeIndex = $derived(
		Math.max(
			0,
			TABS.findIndex((tab) => tab.id === segment)
		)
	);

	// Android (Tauri) needs the extra lift the FAB already uses — the WebView
	// does not report the system bar through env(safe-area-inset-bottom).
	const bottomOffset = `calc(${isAndroid() ? '4rem' : '1.5rem'} + env(safe-area-inset-bottom))`;
</script>

<div
	class="pointer-events-none fixed inset-x-0 z-40 flex items-center justify-center"
	style="bottom: {bottomOffset};"
>
	<a
		href="/app/settings"
		aria-label={m.settings_title()}
		title={m.settings_title()}
		class="tabbar-orb glass-chrome pointer-events-auto"
	>
		<Settings class="h-[20px] w-[20px]" />
	</a>

	<nav class="tabbar-capsule glass-chrome pointer-events-auto" aria-label={m.nav_primary()}>
		<span class="tabbar-pill" style="--i: {activeIndex};" aria-hidden="true"></span>
		{#each TABS as tab, index (tab.id)}
			<a
				href={tab.href}
				class="tabbar-tab {index === activeIndex ? 'is-active' : ''}"
				aria-current={index === activeIndex ? 'page' : undefined}
			>
				<tab.icon class="h-[22px] w-[22px]" />
				<span>{tab.label()}</span>
			</a>
		{/each}
	</nav>
</div>

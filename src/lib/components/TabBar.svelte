<script lang="ts">
	import { BicepsFlexed, House, ListChecks } from '@lucide/svelte';
	import * as m from '$lib/paraglide/messages';
	import type { Component } from 'svelte';

	type TabId = 'dashboard' | 'todos' | 'habits';

	const TABS: {
		id: TabId;
		href: string;
		label: () => string;
		icon: Component<{ class?: string }>;
	}[] = [
		{ id: 'dashboard', href: '/app/dashboard', label: () => m.nav_home(), icon: House },
		{ id: 'todos', href: '/app/todos', label: () => m.nav_tasks(), icon: ListChecks },
		{ id: 'habits', href: '/app/habits', label: () => m.nav_habits(), icon: BicepsFlexed }
	];

	/** Index of the active tab, or -1 on a chrome screen that is not a tab (settings). */
	let { active = -1 }: { active?: number } = $props();

	// Remember the last tab the pill sat on so it slides from there when a tab
	// is picked again after settings, instead of jumping in from the first tab.
	let pillIndex = $state(0);
	$effect(() => {
		if (active >= 0) pillIndex = active;
	});
</script>

<nav class="tabbar-capsule glass-chrome" aria-label={m.nav_primary()}>
	<span
		class="tabbar-pill"
		class:is-hidden={active < 0}
		style="--i: {pillIndex};"
		aria-hidden="true"
	></span>
	{#each TABS as tab, index (tab.id)}
		<a
			href={tab.href}
			class="tabbar-tab {index === active ? 'is-active' : ''}"
			aria-current={index === active ? 'page' : undefined}
		>
			<tab.icon class="h-[22px] w-[22px]" />
			<span>{tab.label()}</span>
		</a>
	{/each}
</nav>

<script lang="ts">
	import { BicepsFlexed, House, ListChecks } from '@lucide/svelte';
	import { getNavDragging, getNavProgress, navPager } from '$lib/stores/navPager.svelte';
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

	// While the pager is on screen it reports a continuous 0..2 progress so the
	// pill can ride the finger; otherwise we fall back to the route index and
	// the CSS transition does the glide.
	let progress = $derived(getNavProgress());
	let dragging = $derived(getNavDragging());
	let live = $derived(progress !== null);
	let highlighted = $derived(live ? Math.round(progress ?? 0) : active);

	// Remember the last tab the pill sat on so it slides from there when a tab
	// is picked again after settings, instead of jumping in from the first tab.
	let pillIndex = $state(0);
	$effect(() => {
		if (highlighted >= 0) pillIndex = highlighted;
	});

	function handleClick(event: MouseEvent, index: number) {
		if (!live) return; // no pager here (settings, install…) — let the router navigate
		event.preventDefault();
		navPager.goTo(index);
	}
</script>

<nav class="tabbar-capsule glass-chrome" aria-label={m.nav_primary()}>
	<span
		class="tabbar-pill"
		class:is-hidden={highlighted < 0}
		class:is-dragging={dragging}
		style="--i: {Math.max(0, live ? (progress ?? 0) : pillIndex)};"
		aria-hidden="true"
	></span>
	{#each TABS as tab, index (tab.id)}
		<a
			href={tab.href}
			class="tabbar-tab {index === highlighted ? 'is-active' : ''}"
			aria-current={index === highlighted ? 'page' : undefined}
			onclick={(event) => handleClick(event, index)}
		>
			<tab.icon class="h-[22px] w-[22px]" />
			<span>{tab.label()}</span>
		</a>
	{/each}
</nav>

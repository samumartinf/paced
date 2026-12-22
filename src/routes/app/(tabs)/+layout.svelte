<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { navPager } from '$lib/stores/navPager.svelte';
	import { prefersReducedMotion } from '$lib/utils/motion';
	import HomeScreen from '$lib/screens/HomeScreen.svelte';
	import TasksScreen from '$lib/screens/TasksScreen.svelte';
	import HabitsScreen from '$lib/screens/HabitsScreen.svelte';
	import * as m from '$lib/paraglide/messages';

	// The canvas: Home · Tasks · Habits, left to right. Native scroll-snap does
	// the dragging, momentum and rubber-banding; we only mirror scrollLeft into
	// the dock pill and keep the URL in step once the scroll settles.
	const TABS = [
		{ id: 'dashboard', href: '/app/dashboard' },
		{ id: 'todos', href: '/app/todos' },
		{ id: 'habits', href: '/app/habits' }
	] as const;

	let segment = $derived(page.url.pathname.split('/')[2] ?? 'dashboard');
	let routeIndex = $derived(
		Math.max(
			0,
			TABS.findIndex((tab) => tab.id === segment)
		)
	);

	let meta = $derived.by(() => {
		if (segment === 'todos') {
			return { title: m.todos_page_title(), description: m.todos_page_description() };
		}
		if (segment === 'habits') {
			return { title: m.dashboard_page_title(), description: m.dashboard_page_description() };
		}
		return { title: 'Today | Paced', description: m.dashboard_page_description() };
	});

	let pagerEl = $state<HTMLDivElement | null>(null);
	// A pane mounts once it is the destination or a neighbour of it, then stays
	// mounted so its scroll position survives the swipe.
	let mounted = $state([false, false, false]);
	let appliedIndex = -1;
	let settleTimer: ReturnType<typeof setTimeout> | undefined;

	function progressFromScroll(): number {
		const el = pagerEl;
		if (!el) return 0;
		return el.scrollLeft / (el.clientWidth || 1);
	}

	function scrollToIndex(index: number, smooth: boolean) {
		const el = pagerEl;
		if (!el) return;
		const left = index * el.clientWidth;
		if (smooth && !prefersReducedMotion()) el.scrollTo({ left, behavior: 'smooth' });
		else el.scrollLeft = left;
	}

	function handleScroll() {
		const el = pagerEl;
		if (!el) return;
		const progress = progressFromScroll();
		// While anything is moving the pill has to track the scroll exactly, so
		// the dock drops its own transition (see .tabbar-pill.is-dragging).
		navPager.setDragging(true);
		navPager.setProgress(progress);
		for (let i = 0; i < TABS.length; i++) {
			if (Math.abs(progress - i) < 0.7) mounted[i] = true;
		}
		clearTimeout(settleTimer);
		settleTimer = setTimeout(settle, 110);
	}

	function settle() {
		const index = Math.max(0, Math.min(TABS.length - 1, Math.round(progressFromScroll())));
		navPager.setDragging(false);
		navPager.setProgress(index);
		const target = TABS[index];
		if (target && page.url.pathname !== target.href) {
			goto(target.href, { replaceState: true, noScroll: true, keepFocus: true });
		}
	}

	// URL → pager: first paint, a tap in the dock from another screen, in-app
	// links ("View all"), back/forward.
	$effect(() => {
		const index = routeIndex;
		const el = pagerEl;
		if (!el || index === appliedIndex) return;
		const first = appliedIndex === -1;
		appliedIndex = index;
		for (let i = 0; i < TABS.length; i++) {
			if (Math.abs(index - i) <= 1) mounted[i] = true;
		}
		scrollToIndex(index, !first);
		navPager.setProgress(index);
	});

	$effect(() => {
		navPager.register((index) => scrollToIndex(index, true));
		return () => {
			clearTimeout(settleTimer);
			navPager.unregister();
		};
	});

	// Keep the visible pane flush when the viewport changes size (rotation,
	// window resize) — the old pixel offset would otherwise show two panes.
	onMount(() => {
		const el = pagerEl;
		if (!el) return;
		let lastWidth = el.clientWidth;
		const observer = new ResizeObserver(() => {
			const width = el.clientWidth;
			if (width === lastWidth) return;
			lastWidth = width;
			const index = appliedIndex >= 0 ? appliedIndex : routeIndex;
			el.scrollLeft = index * width;
			navPager.setProgress(index);
		});
		observer.observe(el);
		return () => observer.disconnect();
	});
</script>

<svelte:head>
	<title>{meta.title}</title>
	<meta name="description" content={meta.description} />
</svelte:head>

<div class="nav-pager-shell">
	<div class="nav-pager" bind:this={pagerEl} onscroll={handleScroll}>
		<section class="nav-pane" inert={routeIndex !== 0}>
			{#if mounted[0]}<HomeScreen active={routeIndex === 0} />{/if}
		</section>
		<section class="nav-pane" inert={routeIndex !== 1}>
			{#if mounted[1]}<TasksScreen active={routeIndex === 1} />{/if}
		</section>
		<section class="nav-pane" inert={routeIndex !== 2}>
			{#if mounted[2]}<HabitsScreen active={routeIndex === 2} />{/if}
		</section>
	</div>
</div>

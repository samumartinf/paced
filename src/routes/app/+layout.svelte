<script lang="ts">
	import NavBar from '$lib/components/NavBar.svelte';
	import BottomDock from '$lib/components/BottomDock.svelte';
	import OfflineIndicator from '$lib/components/OfflineIndicator.svelte';
	import { Toaster } from '$lib/components/ui/sonner/index.js';
	import { ModeWatcher } from 'mode-watcher';
	import AuthGuard from '$lib/components/auth/AuthGuard.svelte';
	import { authActions, getUser, getIsAuthenticated } from '$lib/stores/auth-pocketbase.svelte';
	import { isIOS } from '$lib/stores/tauri.svelte';
	import { isAndroidDevice as detectAndroidDevice } from '$lib/utils/platform';
	import { onMount } from 'svelte';
	import { animateIn, isPhoneViewport, DUR } from '$lib/utils/motion';
	import { browser } from '$app/environment';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import RateAppModal from '$lib/components/RateAppModal.svelte';
	import {
		getRatingTrigger,
		shouldShowRating,
		markRatingShown
	} from '$lib/utils/rate-app-nudge.svelte';
	import {
		getHabits,
		getCompletions,
		getIsInitialLoading as getHabitsLoading
	} from '$lib/stores/habits.svelte';
	import { getTasks, getIsInitialLoading as getTasksLoading } from '$lib/stores/tasks.svelte';
	import { getWeekDots, toLocalDateKey, countCompletionsOnDate } from '$lib/utils/habit-progress';
	import { scheduleWidgetSnapshotWrite, startWidgetSnapshotSync } from '$lib/utils/widget-snapshot';

	let { children } = $props();
	let isAndroidDevice = $state(false);
	let isIosDevice = $state(false);
	let showRatingModal = $state(false);
	let contentEl = $state<HTMLDivElement | null>(null);
	let lastPath = '';

	// Chrome screens own the bottom of the display: they hide the top NavBar and
	// show the floating glass dock instead (tabs + settings + page action).
	const CHROME_ROUTES = ['dashboard', 'todos', 'habits', 'settings', 'install'];
	let segment = $derived(page.url.pathname.split('/')[2] || 'dashboard');
	let isTabRoute = $derived(CHROME_ROUTES.includes(segment));
	let shellStyle = $derived(
		[
			isTabRoute ? 'padding-top: env(safe-area-inset-top)' : '',
			isAndroidDevice ? 'padding-bottom: env(safe-area-inset-bottom)' : ''
		]
			.filter(Boolean)
			.join('; ')
	);

	// Content transition: entering or leaving a screen breathes in (8px rise +
	// fade on phones, a 2px nudge on desktop). Moves between the three pager
	// panes are animated by the pager itself, so they are skipped here.
	const PANE_ROUTES = /^\/app\/(dashboard|todos|habits)(\/|$)/;
	function isPaneRoute(path: string) {
		return PANE_ROUTES.test(path);
	}

	$effect(() => {
		const path = page.url.pathname;
		if (path === lastPath) return;
		const previous = lastPath;
		const first = lastPath === '';
		lastPath = path;
		if (first || !contentEl) return;
		if (isPaneRoute(path) && isPaneRoute(previous)) return;
		animateIn(contentEl, { y: isPhoneViewport() ? 8 : 2, duration: DUR.base });
	});

	// Watch for rating nudge trigger from task completions
	$effect(() => {
		const trigger = getRatingTrigger();
		// trigger is read, so this effect re-runs when it changes
		if (typeof trigger === 'number' && shouldShowRating()) {
			showRatingModal = true;
			markRatingShown();
		}
	});

	const ONBOARDING_COMPLETE_KEY = 'paced_onboarding_complete';

	function isOnboardingComplete(userId: string): boolean {
		if (!browser) return false;
		try {
			const storedUserId = localStorage.getItem(ONBOARDING_COMPLETE_KEY);
			return storedUserId === userId;
		} catch (error) {
			console.error('Failed to check onboarding completion:', error);
			return false;
		}
	}

	onMount(() => {
		if (browser) {
			// Initialize auth store early
			authActions.initAuth();

			// Check if running on Android
			isAndroidDevice = detectAndroidDevice();
			isIosDevice = isIOS();
		}
		// Home-screen widget snapshot → foreground/background + midnight writes
		return startWidgetSnapshotSync();
	});

	// Home-screen widget snapshot: any habit, completion or task change re-arms
	// the debounced write (docs/design/widgets.md §3.2). The reads below are the
	// fields the snapshot is built from, so in-place edits count as changes too.
	$effect(() => {
		if (!browser) return;
		if (getHabitsLoading() || getTasksLoading()) return;
		if (!getIsAuthenticated()) return;
		const habits = getHabits();
		const completions = getCompletions();
		const tasks = getTasks();
		const today = toLocalDateKey(new Date());
		void [
			...habits.map(
				(h) =>
					`${h.id}:${h.name}:${h.icon}:${h.color}:${h.dailyCompletionGoal}:${h.archived}:${h.orderIndex ?? ''}:${countCompletionsOnDate(completions[h.id] ?? [], today)}`
			),
			...tasks.map((t) => `${t.id}:${t.title}:${t.status}:${t.priority}:${t.dueDate ?? ''}`),
			getWeekDots(habits, completions)
				.map((d) => `${d.state}${d.intensity ?? ''}`)
				.join('|')
		].join(';');
		scheduleWidgetSnapshotWrite();
	});

	// Redirect to onboarding if user hasn't completed it
	$effect(() => {
		if (!browser) return;
		const user = getUser();
		const isAuthenticated = getIsAuthenticated();
		const isOnboardingPage = page.url.pathname.startsWith('/app/onboarding');

		const completedOnServer = user?.onboardingComplete;
		const completedLocally = user ? isOnboardingComplete(user.id) : false;

		if (isAuthenticated && user && !completedOnServer && !completedLocally && !isOnboardingPage) {
			goto('/app/onboarding', { replaceState: true });
		}
	});
</script>

<ModeWatcher />
<OfflineIndicator />
<Toaster />
<RateAppModal bind:isOpen={showRatingModal} onclose={() => (showRatingModal = false)} />
<AuthGuard>
	<div class="flex h-dvh flex-col bg-background" style={shellStyle}>
		{#if !isTabRoute}
			<NavBar />
		{/if}
		<div bind:this={contentEl} class="min-h-0 flex-1 overflow-hidden">
			{@render children()}
		</div>
		{#if isTabRoute}
			<BottomDock />
		{/if}
	</div>
</AuthGuard>

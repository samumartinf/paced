<script lang="ts">
	import NavBar from '$lib/components/NavBar.svelte';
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

	let { children } = $props();
	let isAndroidDevice = $state(false);
	let isIosDevice = $state(false);
	let showRatingModal = $state(false);
	let contentEl = $state<HTMLDivElement | null>(null);
	let lastPath = '';

	// Tab-to-tab motion: the content breathes in (8px rise + fade on phones,
	// a 2px nudge on desktop) while the navbar stays put.
	$effect(() => {
		const path = page.url.pathname;
		if (path === lastPath) return;
		const first = lastPath === '';
		lastPath = path;
		if (first || !contentEl) return;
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
	<div
		class="flex h-dvh flex-col bg-background"
		style={isAndroidDevice ? 'padding-bottom: env(safe-area-inset-bottom)' : ''}
	>
		<NavBar />
		<div bind:this={contentEl} class="min-h-0 flex-1 overflow-hidden">
			{@render children()}
		</div>
	</div>
</AuthGuard>

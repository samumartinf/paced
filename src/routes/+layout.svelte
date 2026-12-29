<script lang="ts">
	import { page } from '$app/state';
	import '../app.css';
	import { locales, localizeHref } from '$lib/paraglide/runtime';
	import { authActions } from '$lib/stores/auth-pocketbase.svelte';
	import { initNotificationTaps } from '$lib/utils/notification-taps';
	import { onMount } from 'svelte';
	import { ModeWatcher } from 'mode-watcher';
	import { browser } from '$app/environment';
	import { resyncTheme } from '$lib/utils/theme-sync';

	interface Props {
		children: import('svelte').Snippet;
	}

	let { children }: Props = $props();

	// Check if we're on the landing page
	let isAppSection = $derived(!page.url.pathname.startsWith('/app'));

	onMount(() => {
		if (!browser) return;
		// Initialize auth store early for the entire app
		authActions.initAuth();
		// A tapped reminder notification routes to its task (no-op outside Tauri)
		void initNotificationTaps();
		// Self-heal the theme when the app comes back to the foreground: WebViews
		// can miss a system colour-scheme change while suspended (theme-sync.ts).
		resyncTheme();
		const onVisibility = () => {
			if (!document.hidden) resyncTheme();
		};
		document.addEventListener('visibilitychange', onVisibility);
		window.addEventListener('pageshow', resyncTheme);
		window.addEventListener('focus', resyncTheme);
		return () => {
			document.removeEventListener('visibilitychange', onVisibility);
			window.removeEventListener('pageshow', resyncTheme);
			window.removeEventListener('focus', resyncTheme);
		};
	});
</script>

<ModeWatcher />

<!-- paraglideJS magic -->
<div style="display:none">
	{#each locales as locale}
		<a href={localizeHref(page.url.pathname, { locale })}>{locale}</a>
	{/each}
</div>

{#if isAppSection}
	<!-- Landing page layout - minimal, no sidebar -->
	<main class="h-dvh w-full overflow-y-auto bg-white pt-0 dark:bg-slate-900">
		{@render children()}
	</main>
{:else}
	<!-- App layout with sidebar and navigation -->
	<div class="flex h-dvh bg-background">
		<!-- Main content -->
		<main class="flex-1 overflow-hidden">
			{@render children()}
		</main>
	</div>
{/if}

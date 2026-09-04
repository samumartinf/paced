<script lang="ts">
	import { page } from '$app/state';
	import '../app.css';
	import { locales, localizeHref } from '$lib/paraglide/runtime';
	import { authActions } from '$lib/stores/auth-pocketbase.svelte';
	import { onMount } from 'svelte';
	import { browser } from '$app/environment';

	interface Props {
		children: import('svelte').Snippet;
	}

	let { children }: Props = $props();

	// Check if we're on the landing page
	let isAppSection = $derived(!page.url.pathname.startsWith('/app'));

	onMount(() => {
		if (browser) {
			// Initialize auth store early for the entire app
			authActions.initAuth();
		}
	});
</script>

<!-- paraglideJS magic -->
<div style="display:none">
	{#each locales as locale}
		<a href={localizeHref(page.url.pathname, { locale })}>{locale}</a>
	{/each}
</div>

{#if isAppSection}
	<!-- Landing page layout - minimal, no sidebar -->
	<main class="h-screen min-h-screen w-full flex-col bg-white pt-0 dark:bg-slate-900">
		{@render children()}
	</main>
{:else}
	<!-- App layout with sidebar and navigation -->
	<div class="flex h-screen bg-background">
		<!-- Main content -->
		<main class="flex-1 overflow-hidden">
			{@render children()}
		</main>
	</div>
{/if}

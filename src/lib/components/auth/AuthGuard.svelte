<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { getIsAuthenticated, authActions } from '$lib/stores/auth-pocketbase.svelte';
	import { browser } from '$app/environment';
	import { page } from '$app/state'

	// Props to determine if this route requires authentication
	let {
		requireAuth = true,
		redirectTo = '/auth/login',
		children
	} = $props<{
		requireAuth?: boolean;
		redirectTo?: string;
		children: () => any;
	}>();

	// Check authentication on mount
	onMount(() => {
		if (browser) {
			// Initialize auth store (this will load from cookies and set up listeners)
			authActions.initAuth();
		}
		
		// If auth is required and user is not authenticated, redirect to login
		if (requireAuth && !getIsAuthenticated()) {
			goto(redirectTo);
		}
	});

	// If auth is not required and user is authenticated, we might want to redirect
	// For example, if a user is already logged in and tries to access the login page
	$effect(() => {
		if (!requireAuth && getIsAuthenticated() && page.url.pathname === "/") {
			goto(redirectTo);
		}
	});
</script>

{#if !requireAuth || getIsAuthenticated()}
	{@render children()}
{/if}

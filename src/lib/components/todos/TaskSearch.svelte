<script lang="ts">
	import { Search, X } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import { fly } from 'svelte/transition';
	import { Input } from '$lib/components/ui/input';
	import { IsMobile } from '$lib/hooks/is-mobile.svelte.js';
	import { browser } from '$app/environment';
	import * as m from '$lib/paraglide/messages';

	let {
		searchQuery = $bindable(''),
		placeholder = m.search_placeholder(),
		onSearch,
		onClear
	}: {
		searchQuery?: string;
		placeholder?: string;
		onSearch?: (query: string) => void;
		onClear?: () => void;
	} = $props();

	let showMobileSearch = $state(false);
	let mobileInputElement = $state<any>(null);
	let desktopInputElement = $state<any>(null);
	let isMobile = $state(false);

	// Initialize mobile detection
	const mobileDetector = new IsMobile();

	$effect(() => {
		isMobile = mobileDetector.current;
	});

	// Handle search input changes
	function handleSearchInput(event: Event) {
		const target = event.target as HTMLInputElement;
		searchQuery = target.value;
		if (onSearch) {
			onSearch(searchQuery);
		}
	}

	// Handle clear button
	function handleClear() {
		searchQuery = '';
		if (onClear) {
			onClear();
		}
		// Focus the appropriate input after clearing
		if (isMobile && mobileInputElement && mobileInputElement.focus) {
			mobileInputElement.focus();
		} else if (!isMobile && desktopInputElement && desktopInputElement.focus) {
			desktopInputElement.focus();
		}
	}

	// Handle search button click
	function handleSearchClick() {
		showMobileSearch = true;
	}

	// Handle escape key to collapse
	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			if (showMobileSearch) {
				showMobileSearch = false;
			}
		}
	}

	// Handle Cmd+K / Ctrl+K keyboard shortcut
	function handleGlobalKeydown(event: KeyboardEvent) {
		// Check for Cmd+K (Mac) or Ctrl+K (Windows/Linux)
		// Also check for 'k' or 'K' to handle both cases
		if ((event.metaKey || event.ctrlKey) && (event.key === 'k' || event.key === 'K')) {
			// Don't trigger if user is already typing in an input field
			const target = event.target as HTMLElement;
			if (
				target &&
				(target.tagName === 'INPUT' ||
					target.tagName === 'TEXTAREA' ||
					target.contentEditable === 'true')
			) {
				return;
			}

			event.preventDefault();

			// Check if we're actually on mobile by screen width (only in browser)
			const isActuallyMobile = browser ? window.innerWidth < 768 : false;

			if (isActuallyMobile) {
				// On mobile, show the mobile search
				showMobileSearch = true;
			} else {
				// On desktop, focus the search input
				// Try to focus the bound input element
				if (desktopInputElement && desktopInputElement.focus) {
					// Use requestAnimationFrame to ensure the element is ready
					requestAnimationFrame(() => {
						desktopInputElement.focus();
						// Select all text if there's already a search query
						if (searchQuery) {
							desktopInputElement.select();
						}
					});
				} else if (desktopInputElement && desktopInputElement.querySelector) {
					// If it's a component, try to find the input element inside it
					const inputElement = desktopInputElement.querySelector('input');
					if (inputElement) {
						requestAnimationFrame(() => {
							inputElement.focus();
							if (searchQuery) {
								inputElement.select();
							}
						});
					}
				} else {
					// Fallback: try to find the input element in the DOM
					const searchInput = document.querySelector('.search-container input') as HTMLInputElement;
					if (searchInput) {
						requestAnimationFrame(() => {
							searchInput.focus();
							if (searchQuery) {
								searchInput.select();
							}
						});
					}
				}
			}
		}
	}

	// Listen for clicks outside and escape key
	$effect(() => {
		if (showMobileSearch) {
			document.addEventListener('keydown', handleKeydown);

			return () => {
				document.removeEventListener('keydown', handleKeydown);
			};
		}
	});

	// Listen for global keyboard shortcuts
	$effect(() => {
		document.addEventListener('keydown', handleGlobalKeydown);

		return () => {
			document.removeEventListener('keydown', handleGlobalKeydown);
		};
	});

	$effect(() => {
		if (showMobileSearch && mobileInputElement) {
			mobileInputElement.focus();
		}
	});

	// Get placeholder text with keyboard shortcut hint
	function getPlaceholderText() {
		let shortcut = '';
		if (browser) {
			// Only check navigator in browser environment
			if (navigator.userAgent.includes('Mac')) {
				shortcut = '⌘K';
			} else if (navigator.userAgent.includes('Windows')) {
				shortcut = 'Ctrl+K';
			} else if (navigator.userAgent.includes('Linux')) {
				shortcut = 'Ctrl+K';
			} else {
				shortcut = 'Ctrl+K';
			}
		}
		return `${placeholder} (${shortcut})`;
	}

	const iconSize = 24;
</script>

<!-- The click handler only stops propagation so clicks inside the search
		do not reach the parent dropdown/backdrop; the container itself is not
		interactive (its inputs and buttons handle their own events). -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="search-container relative" onclick={(e) => e.stopPropagation()}>
	<!-- Desktop Search Bar (hidden on mobile) -->
	{#if !isMobile}
		<div class="relative flex items-center gap-2">
			<div class="relative max-w-sm flex-1">
				<Search
					class="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
					size={iconSize}
				/>
				<Input
					bind:this={desktopInputElement}
					bind:value={searchQuery}
					oninput={handleSearchInput}
					placeholder={getPlaceholderText()}
					class="h-10 w-full pl-9 pr-8"
				/>
				{#if searchQuery}
					<Button
						variant="ghost"
						size="sm"
						class="absolute right-1 top-1/2 h-8 w-8 -translate-y-1/2 p-0 hover:bg-muted"
						onclick={handleClear}
					>
						<X class="h-4 w-4" />
					</Button>
				{/if}
			</div>
		</div>
	{/if}

	<!-- Mobile Search Button (hidden on desktop) -->
	{#if isMobile}
		<Button
			variant="ghost"
			size="sm"
			class="h-10 px-3 transition-all duration-200 {searchQuery
				? 'bg-accent text-foreground'
				: 'text-muted-foreground hover:text-foreground'}"
			onclick={handleSearchClick}
		>
			<Search class="h-4 w-4 {searchQuery ? 'text-blue-500' : ''}" size={iconSize} />
		</Button>
	{/if}
</div>

{#if showMobileSearch && isMobile}
	<div class="top-15 fixed left-1/2 z-50 -translate-x-1/2" style="width: 95vw; max-width: 420px;">
		<div
			in:fly={{ x: 64, duration: 250, opacity: 0.2 }}
			out:fly={{ x: 64, duration: 200, opacity: 0 }}
			class="flex items-center gap-2 rounded-full bg-background/80 px-4 py-2 shadow-lg backdrop-blur-md dark:border dark:border-zinc-700"
			style="box-shadow: 0 4px 24px 0 rgba(0,0,0,0.08);"
		>
			<span class="relative flex-1">
				<Search class="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
				<input
					bind:this={mobileInputElement}
					type="text"
					placeholder={getPlaceholderText()}
					class="h-10 w-full bg-transparent pl-9 pr-2 outline-none"
					value={searchQuery}
					oninput={handleSearchInput}
					onblur={() => (showMobileSearch = false)}
					onkeydown={(e) => {
						if (e.key === 'Enter') showMobileSearch = false;
					}}
				/>
			</span>
			<Button size="sm" onclick={() => (showMobileSearch = false)} class="h-8 px-3">
				{m.search_ok()}
			</Button>
		</div>
	</div>
{/if}

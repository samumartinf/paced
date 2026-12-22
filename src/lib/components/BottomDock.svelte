<script lang="ts">
	import { Archive, Plus, Settings } from '@lucide/svelte';
	import TabBar from './TabBar.svelte';
	import { page } from '$app/state';
	import { isAndroid } from '$lib/stores/tauri.svelte';
	import {
		dockActions,
		getDockPlus,
		getDockArchiveVisible,
		getDockArchiveBusy
	} from '$lib/stores/dock.svelte';
	import * as m from '$lib/paraglide/messages';

	const TAB_IDS = ['dashboard', 'todos', 'habits'];
	const ORB = 'dock-orb glass-chrome inline-flex items-center justify-center';

	let segment = $derived(page.url.pathname.split('/')[2] ?? 'dashboard');
	let activeIndex = $derived(TAB_IDS.indexOf(segment));
	let settingsActive = $derived(segment === 'settings');
	let plus = $derived(getDockPlus());
	let archiveVisible = $derived(getDockArchiveVisible());
	let archiveBusy = $derived(getDockArchiveBusy());

	// Android (Tauri) needs the extra lift the FAB already used — the WebView
	// does not report the system bar through env(safe-area-inset-bottom).
	const bottomOffset = `calc(${isAndroid() ? '4rem' : '1.5rem'} + env(safe-area-inset-bottom))`;
</script>

<div
	class="pointer-events-none fixed inset-x-0 z-40 flex justify-center px-3"
	style="bottom: {bottomOffset};"
>
	<div class="bottom-dock pointer-events-auto">
		<a
			href="/app/settings"
			aria-label={m.settings_title()}
			title={m.settings_title()}
			class="{ORB} {settingsActive ? 'is-active' : ''}"
			aria-current={settingsActive ? 'page' : undefined}
		>
			<Settings class="h-5 w-5" />
		</a>

		<TabBar active={activeIndex} />

		{#if archiveVisible}
			<button
				type="button"
				onclick={() => dockActions.archiveDone()}
				disabled={archiveBusy}
				aria-label={m.kanban_archive()}
				title={m.kanban_archive()}
				class="{ORB} {archiveBusy ? 'opacity-60' : ''} lg:hidden"
			>
				<Archive class="h-5 w-5" />
			</button>
		{/if}

		{#if plus}
			<button
				type="button"
				onclick={plus.action}
				aria-label={plus.label}
				title={plus.label}
				class="{ORB} dock-plus {plus.hideOnWide ? 'lg:hidden' : ''}"
			>
				<Plus class="h-[22px] w-[22px]" />
			</button>
			{#if plus.hideOnWide}
				<!-- keeps the capsule centred where the page header owns the action -->
				<span class="dock-orb hidden lg:block" aria-hidden="true"></span>
			{/if}
		{:else}
			<span class="dock-orb inline-block" aria-hidden="true"></span>
		{/if}
	</div>
</div>

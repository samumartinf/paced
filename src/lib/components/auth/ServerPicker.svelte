<script lang="ts">
	import { onMount } from 'svelte';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Server } from '@lucide/svelte';
	import { cn } from '$lib/utils.js';
	import * as m from '$lib/paraglide/messages';
	import { pb } from '$lib/pocketbase';
	import {
		checkServerHealth,
		clearServerUrl,
		getDefaultServerUrl,
		getServerUrl,
		isCustomServer,
		setServerUrl,
		validateServerUrl
	} from '$lib/server-config';

	/** `inline` sits under the login form; `settings` is the Settings row look. */
	let { variant = 'inline' }: { variant?: 'inline' | 'settings' } = $props();

	const inline = $derived(variant === 'inline');

	let open = $state(false);
	let url = $state('');
	let busy = $state(false);
	let error = $state<string | null>(null);
	let activeUrl = $state('');
	let custom = $state(false);
	let defaultUrl = $state('');

	onMount(() => {
		activeUrl = getServerUrl();
		defaultUrl = getDefaultServerUrl();
		custom = isCustomServer();
		url = custom ? activeUrl : '';
	});

	function reveal() {
		url = custom ? activeUrl : '';
		error = null;
		open = !open;
	}

	async function connect() {
		error = null;
		const check = validateServerUrl(url);
		if (!check.ok) {
			error =
				check.reason === 'https_required' ? m.server_https_required() : m.server_invalid_url();
			return;
		}
		busy = true;
		try {
			const health = await checkServerHealth(check.url);
			if (!health.ok || !health.isPocketBase) {
				error = m.server_unreachable();
				return;
			}
			setServerUrl(check.url);
			pb.authStore.clear();
			// Reload: the PocketBase client and the per-server local database are
			// built at module load from the stored server address.
			window.location.reload();
		} finally {
			busy = false;
		}
	}

	function useDefault() {
		clearServerUrl();
		pb.authStore.clear();
		window.location.reload();
	}
</script>

<div class={inline ? 'space-y-3 text-center text-sm' : 'space-y-3'}>
	{#if variant === 'settings'}
		<p class="text-sm text-muted-foreground">
			{getServerUrl()}
		</p>
	{/if}

	<div class={cn('flex flex-wrap items-center gap-x-2 gap-y-1', inline && 'justify-center')}>
		<span
			class={cn(
				'inline-flex items-center gap-1 text-xs',
				inline ? 'text-gray-500 dark:text-gray-400' : 'text-muted-foreground'
			)}
		>
			<Server class="h-3 w-3" />
			{m.server_current({ url: activeUrl || defaultUrl })}
		</span>
		<button
			type="button"
			class={cn(
				'text-xs font-medium underline-offset-2 hover:underline',
				inline
					? 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
					: 'text-purple-600 dark:text-purple-400'
			)}
			onclick={reveal}
		>
			{custom ? m.server_use_default() : m.server_use_own()}
		</button>
	</div>

	{#if open}
		<div
			class={cn(
				'space-y-3 rounded-xl border p-4 text-left',
				inline
					? 'border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800/60'
					: 'border-border bg-background'
			)}
		>
			{#if custom}
				<p
					class={cn(
						'text-xs',
						inline ? 'text-gray-500 dark:text-gray-400' : 'text-muted-foreground'
					)}
				>
					{m.server_custom_note()}
				</p>
			{/if}
			<div class="space-y-2">
				<Label
					for="paced-server-url"
					class={inline ? 'text-sm font-medium text-gray-700 dark:text-gray-300' : 'text-xs'}
				>
					{m.server_label()}
				</Label>
				<div class="relative">
					<Server
						class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
					/>
					<Input
						id="paced-server-url"
						type="url"
						inputmode="url"
						autocomplete="url"
						spellcheck="false"
						placeholder={m.server_placeholder()}
						value={url}
						oninput={(e) => (url = (e.currentTarget as HTMLInputElement).value)}
						disabled={busy}
						class={inline
							? 'h-11 border-gray-200 bg-white pl-10 text-sm text-gray-900 placeholder-gray-400 transition-all duration-200 focus:border-purple-500 focus:ring-purple-500 dark:border-gray-700 dark:bg-gray-800 dark:text-white dark:focus:border-purple-400'
							: ''}
					/>
				</div>
			</div>
			{#if error}
				<p
					class={cn('text-xs', inline ? 'text-red-600 dark:text-red-400' : 'text-destructive')}
					role="alert"
				>
					{error}
				</p>
			{/if}
			{#if inline}
				<div class="flex gap-2">
					<button
						type="button"
						onclick={connect}
						disabled={busy}
						class="h-11 flex-1 rounded-lg bg-gradient-to-r from-purple-500 to-blue-600 text-sm font-medium text-white shadow-md transition-all duration-200 hover:from-purple-600 hover:to-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
					>
						{busy ? m.server_connecting() : m.server_connect()}
					</button>
					<button
						type="button"
						onclick={() => (open = false)}
						disabled={busy}
						class="h-11 rounded-lg border border-gray-200 bg-white px-4 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
					>
						{m.server_cancel()}
					</button>
				</div>
			{:else}
				<div class="flex gap-2">
					<Button size="sm" onclick={connect} disabled={busy}>
						{busy ? m.server_connecting() : m.server_connect()}
					</Button>
					<Button size="sm" variant="outline" onclick={() => (open = false)} disabled={busy}>
						{m.server_cancel()}
					</Button>
				</div>
			{/if}
		</div>
	{/if}
</div>

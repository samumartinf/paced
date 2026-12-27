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

<div class={variant === 'settings' ? 'space-y-3' : 'space-y-3 text-center text-sm'}>
	{#if variant === 'settings'}
		<p class="text-sm text-muted-foreground">
			{getServerUrl()}
		</p>
	{/if}

	<div
		class={cn(
			'flex flex-wrap items-center gap-x-2 gap-y-1',
			variant === 'inline' && 'justify-center'
		)}
	>
		<span class="inline-flex items-center gap-1 text-xs text-muted-foreground">
			<Server class="h-3 w-3" />
			{m.server_current({ url: activeUrl || defaultUrl })}
		</span>
		<button
			type="button"
			class="text-xs font-medium text-purple-600 underline-offset-2 hover:underline dark:text-purple-400"
			onclick={reveal}
		>
			{custom ? m.server_use_default() : m.server_use_own()}
		</button>
	</div>

	{#if open}
		<div
			class={cn(
				'space-y-2 rounded-lg border p-3 text-left',
				variant === 'inline' && 'bg-background'
			)}
		>
			{#if custom}
				<p class="text-xs text-muted-foreground">{m.server_custom_note()}</p>
			{/if}
			<div class="space-y-1.5">
				<Label for="paced-server-url" class="text-xs">{m.server_label()}</Label>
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
				/>
			</div>
			{#if error}
				<p class="text-xs text-destructive" role="alert">{error}</p>
			{/if}
			<div class="flex gap-2">
				<Button size="sm" onclick={connect} disabled={busy}>
					{busy ? m.server_connecting() : m.server_connect()}
				</Button>
				<Button size="sm" variant="outline" onclick={() => (open = false)} disabled={busy}>
					{m.server_cancel()}
				</Button>
			</div>
		</div>
	{/if}
</div>

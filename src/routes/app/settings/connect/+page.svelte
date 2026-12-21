<script lang="ts">
	import {
		Bot,
		Copy,
		Check,
		Plus,
		Trash2,
		Key,
		Link,
		ArrowLeft,
		Sparkles,
		Code,
		Terminal
	} from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button/index.js';
	import * as Card from '$lib/components/ui/card/index.js';
	import * as Dialog from '$lib/components/ui/dialog/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import { Label } from '$lib/components/ui/label/index.js';
	import { Badge } from '$lib/components/ui/badge/index.js';
	import { Separator } from '$lib/components/ui/separator/index.js';
	import { goto } from '$app/navigation';
	import * as m from '$lib/paraglide/messages';
	import { pb } from '$lib/pocketbase';
	import { getIsAuthenticated } from '$lib/stores/auth-pocketbase.svelte';

	const MCP_URL = 'https://paced-mcp.samumartinfrias.workers.dev';

	interface Token {
		id: string;
		name: string;
		created: Date;
		lastUsed: Date | null;
		revoked: boolean;
	}

	let tokens = $state<Token[]>([]);
	let isLoading = $state(true);

	async function loadTokens() {
		if (!getIsAuthenticated()) return;
		isLoading = true;
		try {
			const result = await pb.collection('mcp_tokens').getFullList({
				filter: `user = "${pb.authStore.record!.id}"`,
				sort: '-created'
			});
			tokens = result.map((t: any) => ({
				id: t.id,
				name: t.name,
				created: new Date(t.created),
				lastUsed: t.last_used ? new Date(t.last_used) : null,
				revoked: t.revoked ?? false
			}));
		} catch (e) {
			console.error('Failed to load tokens', e);
		} finally {
			isLoading = false;
		}
	}

	$effect(() => {
		loadTokens();
	});

	let showGenerateDialog = $state(false);
	let newTokenName = $state('');
	let generatedToken = $state<string | null>(null);
	let generatedTokenName = $state('');
	let showTokenDialog = $state(false);
	let tokenCopied = $state(false);
	let showRevokeDialog = $state(false);
	let revokeTarget = $state<Token | null>(null);
	let snippetTab = $state<'hermes' | 'claude'>('hermes');
	let snippetCopied = $state<'hermes' | 'claude' | null>(null);

	function generateToken(): string {
		const bytes = new Uint8Array(32);
		crypto.getRandomValues(bytes);
		return (
			'paced_mcp_' +
			Array.from(bytes)
				.map((b) => b.toString(16).padStart(2, '0'))
				.join('')
		);
	}

	function openGenerateDialog() {
		newTokenName = '';
		showGenerateDialog = true;
	}

	async function handleGenerate() {
		const name = newTokenName.trim() || 'My AI Assistant';
		try {
			const record = await pb.collection('mcp_tokens').create({
				name,
				token: generateToken(),
				user: pb.authStore.record!.id,
				revoked: false,
				userAuthToken: pb.authStore.token
			});
			generatedToken = record.token;
			generatedTokenName = name;
			showGenerateDialog = false;
			showTokenDialog = true;
			tokenCopied = false;
			await loadTokens();
		} catch (e) {
			console.error('Failed to generate token', e);
		}
	}

	function handleCopyToken() {
		if (generatedToken) {
			navigator.clipboard.writeText(generatedToken);
			tokenCopied = true;
			setTimeout(() => {
				tokenCopied = false;
			}, 2000);
		}
	}

	function handleCloseTokenDialog() {
		showTokenDialog = false;
		generatedToken = null;
		generatedTokenName = '';
	}

	function handleRevokeClick(token: Token) {
		revokeTarget = token;
		showRevokeDialog = true;
	}

	async function handleConfirmRevoke() {
		if (revokeTarget) {
			try {
				await pb.collection('mcp_tokens').update(revokeTarget.id, { revoked: true });
				await loadTokens();
			} catch (e) {
				console.error('Failed to revoke token', e);
			}
		}
		showRevokeDialog = false;
		revokeTarget = null;
	}

	function formatDate(d: Date | null): string {
		if (!d) return m.connect_ai_never_used();
		return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
	}

	function formatTime(d: Date | null): string {
		if (!d) return '';
		return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
	}

	function copyMCPUrl() {
		navigator.clipboard.writeText(MCP_URL);
	}

	function copySnippet(type: 'hermes' | 'claude') {
		navigator.clipboard.writeText(getSnippet(type));
		snippetCopied = type;
		setTimeout(() => {
			snippetCopied = null;
		}, 2000);
	}

	function getSnippet(type: 'hermes' | 'claude'): string {
		const token = 'YOUR_TOKEN_HERE';
		if (type === 'hermes') {
			return `mcp_servers:
  paced:
    url: ${MCP_URL}
    headers:
      Authorization: Bearer ${token}`;
		}
		return `{
  "mcpServers": {
    "paced": {
      "url": "${MCP_URL}",
      "headers": {
        "Authorization": "Bearer ${token}"
      }
    }
  }
}`;
	}

	$effect(() => {
		if (showGenerateDialog || showTokenDialog || showRevokeDialog) {
			function handleEsc(e: KeyboardEvent) {
				if (e.key === 'Escape') {
					showGenerateDialog = false;
					showTokenDialog = false;
					showRevokeDialog = false;
				}
			}
			window.addEventListener('keydown', handleEsc);
			return () => window.removeEventListener('keydown', handleEsc);
		}
	});
</script>

<svelte:head>
	<title>{m.connect_ai_title()} — Paced</title>
</svelte:head>

<div class="h-full overflow-y-auto bg-background">
	<div class="container mx-auto max-w-3xl px-4 py-8 sm:py-12">
		<!-- Header -->
		<div class="mb-8">
			<button
				onclick={() => goto('/app/settings')}
				class="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
			>
				<ArrowLeft class="h-4 w-4" />
				{m.settings_title()}
			</button>
			<div class="flex items-center gap-3">
				<div class="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
					<Bot class="h-6 w-6 text-primary" />
				</div>
				<div>
					<h1 class="text-3xl font-bold tracking-tight">{m.connect_ai_title()}</h1>
					<p class="text-muted-foreground">{m.connect_ai_description()}</p>
				</div>
			</div>
		</div>

		<!-- Connection URL -->
		<Card.Root class="mb-8">
			<Card.Header>
				<Card.Title class="flex items-center gap-2 text-base">
					<Link class="h-4 w-4 text-muted-foreground" />
					{m.connect_ai_url_label()}
				</Card.Title>
				<Card.Description>
					This is the address your AI assistant connects to. You'll need this when setting up.
				</Card.Description>
			</Card.Header>
			<Card.Content>
				<div class="flex items-center gap-2 rounded-md border border-border bg-muted/50 px-4 py-3">
					<code class="flex-1 break-all font-mono text-sm">{MCP_URL}</code>
					<Button variant="ghost" size="icon" onclick={copyMCPUrl} class="h-8 w-8 shrink-0">
						<Copy class="h-4 w-4" />
					</Button>
				</div>
			</Card.Content>
		</Card.Root>

		<!-- Generate new token -->
		<div class="mb-10">
			<Button onclick={openGenerateDialog} class="gap-2">
				<Plus class="h-4 w-4" />
				{m.connect_ai_generate_token()}
			</Button>
		</div>

		<!-- Token list -->
		<div class="space-y-3">
			{#if tokens.length === 0}
				<div class="rounded-xl border border-dashed border-border p-8 text-center">
					<div
						class="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-muted"
					>
						<Key class="h-6 w-6 text-muted-foreground" />
					</div>
					<h3 class="mb-1 font-semibold">{m.connect_ai_no_tokens()}</h3>
				</div>
			{:else}
				{#each tokens as token (token.id)}
					<Card.Root class={token.revoked ? 'opacity-50' : ''}>
						<Card.Content class="flex items-center justify-between p-4">
							<div class="flex min-w-0 items-center gap-3">
								<div
									class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted"
								>
									<Key class="h-4 w-4 text-muted-foreground" />
								</div>
								<div class="min-w-0">
									<div class="flex items-center gap-2">
										<span class="truncate text-sm font-medium">{token.name}</span>
										<Badge variant={token.revoked ? 'outline' : 'default'} class="shrink-0 text-xs">
											{token.revoked ? m.connect_ai_revoked() : m.connect_ai_active()}
										</Badge>
									</div>
									<div class="mt-1 flex gap-4 text-xs text-muted-foreground">
										<span>{m.connect_ai_created()}: {formatDate(token.created)}</span>
										<span>{m.connect_ai_last_used()}: {formatDate(token.lastUsed)}</span>
									</div>
								</div>
							</div>
							{#if !token.revoked}
								<Button
									variant="ghost"
									size="icon"
									onclick={() => handleRevokeClick(token)}
									class="ml-2 h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
								>
									<Trash2 class="h-4 w-4" />
								</Button>
							{/if}
						</Card.Content>
					</Card.Root>
				{/each}
			{/if}
		</div>

		<Separator class="my-10" />

		<!-- Pre-built config snippets -->
		<div>
			<h2 class="mb-2 text-xl font-semibold">Setup instructions</h2>
			<p class="mb-5 text-sm text-muted-foreground">
				Copy the config snippet below into your AI assistant's settings. Replace <code
					class="rounded bg-muted px-1 text-xs">YOUR_TOKEN_HERE</code
				> with the token you generated above.
			</p>

			<div class="overflow-hidden rounded-xl border border-border bg-card">
				<div class="flex border-b border-border">
					<button
						onclick={() => (snippetTab = 'hermes')}
						class="flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors {snippetTab ===
						'hermes'
							? 'border-b-2 border-primary text-foreground'
							: 'text-muted-foreground hover:text-foreground'}"
					>
						<Terminal class="h-4 w-4" />
						{m.connect_ai_hermes_config()}
					</button>
					<button
						onclick={() => (snippetTab = 'claude')}
						class="flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors {snippetTab ===
						'claude'
							? 'border-b-2 border-primary text-foreground'
							: 'text-muted-foreground hover:text-foreground'}"
					>
						<Code class="h-4 w-4" />
						{m.connect_ai_claude_config()}
					</button>
				</div>
				<div class="relative">
					<pre class="overflow-x-auto p-4 text-sm"><code>{getSnippet(snippetTab)}</code></pre>
					<Button
						variant="ghost"
						size="icon"
						onclick={() => copySnippet(snippetTab)}
						class="absolute right-2 top-2 h-8 w-8"
					>
						{#if snippetCopied === snippetTab}
							<Check class="h-4 w-4 text-emerald-500" />
						{:else}
							<Copy class="h-4 w-4" />
						{/if}
					</Button>
				</div>
			</div>
		</div>
	</div>
</div>

<!-- Generate token dialog -->
<Dialog.Root open={showGenerateDialog} onOpenChange={(o) => (showGenerateDialog = o)}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>{m.connect_ai_generate_token()}</Dialog.Title>
			<Dialog.Description>
				Give this token a name so you remember where it's used.
			</Dialog.Description>
		</Dialog.Header>
		<div class="space-y-4 py-4">
			<div class="space-y-2">
				<Label for="token-name">{m.connect_ai_token_name_label()}</Label>
				<Input
					id="token-name"
					bind:value={newTokenName}
					placeholder={m.connect_ai_token_name_placeholder()}
				/>
			</div>
		</div>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (showGenerateDialog = false)}
				>{m.connect_ai_cancel()}</Button
			>
			<Button onclick={handleGenerate}>{m.connect_ai_create()}</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<!-- Token reveal dialog -->
<Dialog.Root
	open={showTokenDialog}
	onOpenChange={(o) => {
		if (!o) handleCloseTokenDialog();
	}}
>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title class="flex items-center gap-2">
				<Sparkles class="h-5 w-5 text-amber-500" />
				Token created!
			</Dialog.Title>
			<Dialog.Description>
				Here's the access token for <strong>{generatedTokenName}</strong>.
			</Dialog.Description>
		</Dialog.Header>
		<div class="space-y-4 py-4">
			<div
				class="rounded-lg border border-amber-200 bg-amber-50/50 p-3 dark:border-amber-800 dark:bg-amber-950/20"
			>
				<p class="text-sm font-medium text-amber-800 dark:text-amber-200">
					{m.connect_ai_copy_warning()}
				</p>
			</div>
			<div class="rounded-md border border-border bg-muted/50 px-4 py-3">
				<code class="break-all font-mono text-sm">{generatedToken}</code>
			</div>
			<Button onclick={handleCopyToken} class="w-full gap-2">
				{#if tokenCopied}
					<Check class="h-4 w-4" />{m.connect_ai_copied()}
				{:else}
					<Copy class="h-4 w-4" />{m.connect_ai_copy_token()}
				{/if}
			</Button>
		</div>
		<Dialog.Footer>
			<Button onclick={handleCloseTokenDialog} variant="outline">{m.connect_ai_done()}</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<!-- Revoke confirmation dialog -->
<Dialog.Root open={showRevokeDialog} onOpenChange={(o) => (showRevokeDialog = o)}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>{m.connect_ai_revoke_confirm_title()}</Dialog.Title>
			<Dialog.Description>
				{m.connect_ai_revoke_confirm_desc({ name: revokeTarget?.name || '' })}
			</Dialog.Description>
		</Dialog.Header>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (showRevokeDialog = false)}
				>{m.connect_ai_cancel()}</Button
			>
			<Button variant="destructive" onclick={handleConfirmRevoke}>{m.connect_ai_revoke()}</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

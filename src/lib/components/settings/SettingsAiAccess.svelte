<script lang="ts">
	import { Copy, Check, Plus, Trash2, Key, Link, Sparkles, Code, Terminal } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button/index.js';
	import * as Dialog from '$lib/components/ui/dialog/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import { Label } from '$lib/components/ui/label/index.js';
	import { Badge } from '$lib/components/ui/badge/index.js';
	import * as m from '$lib/paraglide/messages';
	import { pb } from '$lib/pocketbase';
	import { generateMcpToken, hashMcpToken, tokenDisplayPrefix } from '$lib/utils/mcp-token';
	import { getIsAuthenticated } from '$lib/stores/auth-pocketbase.svelte';

	const MCP_URL = import.meta.env.PUBLIC_MCP_URL ?? 'https://paced-mcp.samumartinfrias.workers.dev';

	interface Token {
		id: string;
		name: string;
		created: Date;
		lastUsed: Date | null;
		revoked: boolean;
		prefix: string;
		readOnly: boolean;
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
				revoked: t.revoked ?? false,
				prefix: t.tokenPrefix ?? '',
				readOnly: t.readOnly === true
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
	let newTokenReadOnly = $state(false);
	let generatedToken = $state<string | null>(null);
	let generatedTokenName = $state('');
	let showTokenDialog = $state(false);
	let tokenCopied = $state(false);
	let showRevokeDialog = $state(false);
	let revokeTarget = $state<Token | null>(null);
	let showDeleteDialog = $state(false);
	let deleteTarget = $state<Token | null>(null);
	let snippetTab = $state<'hermes' | 'claude'>('hermes');
	let snippetCopied = $state<'hermes' | 'claude' | null>(null);
	let urlCopied = $state(false);

	// Tokens revoked by the hashing migration carry no display prefix.
	let hasLegacyTokens = $derived(tokens.some((t) => t.revoked && !t.prefix));

	function openGenerateDialog() {
		newTokenName = '';
		newTokenReadOnly = false;
		showGenerateDialog = true;
	}

	async function handleGenerate() {
		const name = newTokenName.trim() || 'My AI Assistant';
		try {
			// Only the SHA-256 hash (and a short display prefix) is stored; the
			// token itself never leaves the browser.
			const token = generateMcpToken();
			await pb.collection('mcp_tokens').create({
				name,
				tokenHash: await hashMcpToken(token),
				tokenPrefix: tokenDisplayPrefix(token),
				user: pb.authStore.record!.id,
				revoked: false,
				readOnly: newTokenReadOnly
			});
			generatedToken = token;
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

	function handleDeleteClick(token: Token) {
		if (!token.revoked) return;
		deleteTarget = token;
		showDeleteDialog = true;
	}

	async function handleConfirmDelete() {
		if (deleteTarget) {
			try {
				await pb.collection('mcp_tokens').delete(deleteTarget.id);
				await loadTokens();
			} catch (e) {
				console.error('Failed to delete token', e);
			}
		}
		showDeleteDialog = false;
		deleteTarget = null;
	}

	function formatDate(d: Date | null): string {
		if (!d) return m.connect_ai_never_used();
		return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
	}

	function copyMCPUrl() {
		navigator.clipboard.writeText(MCP_URL);
		urlCopied = true;
		setTimeout(() => {
			urlCopied = false;
		}, 2000);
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
</script>

<p class="mb-5 text-sm text-muted-foreground">{m.connect_ai_description()}</p>

<!-- Connection URL -->
<div class="rounded-xl border border-border bg-card p-4">
	<div class="mb-1.5 flex items-center gap-2 text-xs font-medium text-muted-foreground">
		<Link class="h-3.5 w-3.5" />
		{m.connect_ai_url_label()}
	</div>
	<div class="flex items-center gap-2">
		<code class="min-w-0 flex-1 break-all font-mono text-[13px]">{MCP_URL}</code>
		<Button
			variant="ghost"
			size="icon"
			onclick={copyMCPUrl}
			aria-label={m.connect_ai_url_label()}
			class="h-9 w-9 shrink-0"
		>
			{#if urlCopied}
				<Check class="h-4 w-4 text-emerald-500" />
			{:else}
				<Copy class="h-4 w-4" />
			{/if}
		</Button>
	</div>
</div>

<!-- Tokens -->
<div class="mb-2 mt-6 flex items-center justify-between gap-3">
	<h3 class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
		{m.settings_ai_tokens_title()}
	</h3>
	<Button onclick={openGenerateDialog} size="sm" class="h-9 gap-1.5">
		<Plus class="h-4 w-4" />
		{m.connect_ai_generate_token()}
	</Button>
</div>

{#if hasLegacyTokens}
	<div class="mb-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
		{m.connect_ai_tokens_reset()}
	</div>
{/if}

{#if tokens.length === 0}
	<div class="rounded-xl border border-dashed border-border p-6 text-center">
		<div class="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-muted">
			<Key class="h-5 w-5 text-muted-foreground" />
		</div>
		<p class="text-sm font-medium">{m.connect_ai_no_tokens()}</p>
	</div>
{:else}
	<div class="overflow-hidden rounded-xl border border-border bg-card">
		{#each tokens as token (token.id)}
			<div
				class="flex items-center justify-between gap-3 border-t border-border p-4 first:border-t-0"
			>
				<div class="min-w-0 {token.revoked ? 'opacity-50' : ''}">
					<div class="flex items-center gap-2">
						<span class="truncate text-sm font-medium">{token.name}</span>
						<Badge variant={token.revoked ? 'outline' : 'default'} class="shrink-0 text-xs">
							{token.revoked ? m.connect_ai_revoked() : m.connect_ai_active()}
						</Badge>
						{#if token.readOnly}
							<Badge variant="outline" class="shrink-0 text-xs">
								{m.connect_ai_read_only_badge()}
							</Badge>
						{/if}
					</div>
					<div class="mt-1 flex flex-wrap gap-x-4 text-xs text-muted-foreground">
						{#if token.prefix}
							<span class="font-mono">{token.prefix}…</span>
						{/if}
						<span>{m.connect_ai_created()}: {formatDate(token.created)}</span>
						<span>{m.connect_ai_last_used()}: {formatDate(token.lastUsed)}</span>
					</div>
				</div>
				{#if token.revoked}
					<Button
						variant="ghost"
						size="sm"
						onclick={() => handleDeleteClick(token)}
						class="h-10 shrink-0 gap-1.5 text-muted-foreground hover:text-destructive"
					>
						<Trash2 class="h-4 w-4" />
						{m.connect_ai_delete()}
					</Button>
				{:else}
					<Button
						variant="ghost"
						size="icon"
						onclick={() => handleRevokeClick(token)}
						aria-label={m.connect_ai_revoke()}
						class="h-10 w-10 shrink-0 text-muted-foreground hover:text-destructive"
					>
						<Trash2 class="h-4 w-4" />
					</Button>
				{/if}
			</div>
		{/each}
	</div>
{/if}

<!-- Setup instructions -->
<div class="mt-8">
	<h3 class="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
		{m.settings_ai_setup_title()}
	</h3>
	<p class="mb-3 text-sm text-muted-foreground">
		{m.settings_ai_setup_desc()}
	</p>

	<div class="overflow-hidden rounded-xl border border-border bg-card">
		<div class="flex overflow-x-auto border-b border-border">
			<button
				onclick={() => (snippetTab = 'hermes')}
				class="flex shrink-0 items-center gap-2 whitespace-nowrap px-4 py-3 text-sm font-medium transition-colors {snippetTab ===
				'hermes'
					? 'border-b-2 border-primary text-foreground'
					: 'text-muted-foreground hover:text-foreground'}"
			>
				<Terminal class="h-4 w-4" />
				{m.connect_ai_hermes_config()}
			</button>
			<button
				onclick={() => (snippetTab = 'claude')}
				class="flex shrink-0 items-center gap-2 whitespace-nowrap px-4 py-3 text-sm font-medium transition-colors {snippetTab ===
				'claude'
					? 'border-b-2 border-primary text-foreground'
					: 'text-muted-foreground hover:text-foreground'}"
			>
				<Code class="h-4 w-4" />
				{m.connect_ai_claude_config()}
			</button>
		</div>
		<div class="relative">
			<pre class="overflow-x-auto p-4 pr-12 text-xs sm:text-sm"><code>{getSnippet(snippetTab)}</code
				></pre>
			<Button
				variant="ghost"
				size="icon"
				onclick={() => copySnippet(snippetTab)}
				aria-label={m.connect_ai_copy_token()}
				class="absolute right-2 top-2 h-9 w-9"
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

<!-- Generate token dialog -->
<Dialog.Root open={showGenerateDialog} onOpenChange={(o) => (showGenerateDialog = o)}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>{m.connect_ai_generate_token()}</Dialog.Title>
			<Dialog.Description>
				{m.settings_ai_token_name_hint()}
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
			<label class="flex items-start gap-3 rounded-lg border border-border p-3">
				<input
					type="checkbox"
					bind:checked={newTokenReadOnly}
					class="mt-0.5 h-4 w-4 accent-primary"
				/>
				<span class="space-y-0.5">
					<span class="block text-sm font-medium">{m.connect_ai_read_only_label()}</span>
					<span class="block text-xs text-muted-foreground">{m.connect_ai_read_only_hint()}</span>
				</span>
			</label>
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
				{m.settings_ai_token_created_title()}
			</Dialog.Title>
			<Dialog.Description>
				{m.settings_ai_token_created_desc({ name: generatedTokenName })}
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
			<Button onclick={handleCopyToken} class="h-11 w-full gap-2">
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

<!-- Delete confirmation dialog (revoked tokens only) -->
<Dialog.Root open={showDeleteDialog} onOpenChange={(o) => (showDeleteDialog = o)}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>{m.connect_ai_delete_confirm_title()}</Dialog.Title>
			<Dialog.Description>
				{m.connect_ai_delete_confirm_desc({ name: deleteTarget?.name || '' })}
			</Dialog.Description>
		</Dialog.Header>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (showDeleteDialog = false)}
				>{m.connect_ai_cancel()}</Button
			>
			<Button variant="destructive" onclick={handleConfirmDelete}>
				{m.connect_ai_delete()}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

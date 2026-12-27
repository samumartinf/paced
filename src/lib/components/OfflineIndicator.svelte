<script lang="ts">
	import { onMount } from 'svelte';
	import { networkStore } from '$lib/stores/network.svelte';
	import { fly } from 'svelte/transition';
	import { Badge } from '$lib/components/ui/badge';
	import { toast } from 'svelte-sonner';
	import { Wifi, WifiOff, TriangleAlert, RotateCw, Trash2, X } from '@lucide/svelte';
	import { db } from '$lib/db/schema';
	import { syncQueue } from '$lib/db/sync-queue';
	import { syncEngine } from '$lib/db/sync-engine';
	import * as m from '$lib/paraglide/messages';

	type MissedItem = { id?: number; op: string; table: string; error?: string };

	let pending = $state(0);
	let syncing = $state(0);
	let failed = $state(0);
	let failedItems = $state<MissedItem[]>([]);
	let showSynced = $state(false);
	let showAttention = $state(false);
	let hasShownOfflineToast = $state(false);

	let syncedTimer: ReturnType<typeof setTimeout> | null = null;
	let wasQueued = 0;

	async function refresh() {
		try {
			const all = await db.syncQueue.toArray();
			pending = all.filter((i) => i.status === 'pending').length;
			syncing = all.filter((i) => i.status === 'syncing').length;
			const failedRows = all.filter((i) => i.status === 'failed');
			failed = failedRows.length;
			failedItems = failedRows.map((i) => ({
				id: i.id,
				op: i.op,
				table: i.table,
				error: i.error
			}));

			// "All changes synced" shows briefly once the queue drains to empty.
			if (wasQueued > 0 && pending === 0 && syncing === 0) {
				showSynced = true;
				if (syncedTimer) clearTimeout(syncedTimer);
				syncedTimer = setTimeout(() => (showSynced = false), 3000);
			}
			wasQueued = pending + syncing;
		} catch {
			// Dexie not open yet (or nobody signed in) — nothing to report.
		}
	}

	onMount(() => {
		refresh();
		const timer = setInterval(refresh, 2000);
		return () => {
			clearInterval(timer);
			if (syncedTimer) clearTimeout(syncedTimer);
		};
	});

	// Offline / back-online toasts + a sync attempt when connectivity returns.
	$effect(() => {
		if (!networkStore.isOnline) {
			if (!hasShownOfflineToast) {
				toast.info(m.offline_toast_title(), {
					description: m.offline_toast_description(),
					duration: 5000
				});
				hasShownOfflineToast = true;
			}
		} else if (networkStore.wasOffline) {
			hasShownOfflineToast = false;
			networkStore.clearOfflineStatus();
			handleBackOnline();
		}
	});

	async function handleBackOnline() {
		await syncEngine.sync().catch(() => {});
		await refresh();
		if (failed > 0) {
			toast.warning(m.offline_back_online_title(), {
				description: m.offline_back_online_needs_attention({ count: failed })
			});
		} else if (pending > 0 || syncing > 0) {
			toast.info(m.offline_back_online_title(), {
				description: m.offline_back_online_syncing({ count: pending + syncing })
			});
		} else {
			toast.success(m.offline_back_online_title(), {
				description: m.offline_back_online_synced()
			});
		}
	}

	async function retry(item: MissedItem) {
		if (item.id === undefined) return;
		await syncQueue.retryItem(item.id);
		await refresh();
		syncEngine.sync().catch(() => {});
	}

	async function discard(item: MissedItem) {
		if (item.id === undefined) return;
		await syncQueue.discardItem(item.id);
		await refresh();
	}
</script>

<!-- Status badge -->
{#if !networkStore.isOnline}
	<div class="fixed bottom-4 left-4 z-40" transition:fly={{ y: 20, duration: 300 }}>
		<Badge variant="destructive" class="gap-2 px-3 py-2 shadow-lg">
			<WifiOff class="h-3 w-3" />
			{#if pending + syncing > 0}
				{m.offline_badge_offline_with_changes({ count: pending + syncing })}
			{:else}
				{m.offline_badge_offline()}
			{/if}
		</Badge>
	</div>
{:else if failed > 0}
	<button
		type="button"
		class="fixed bottom-4 left-4 z-40"
		onclick={() => (showAttention = true)}
		transition:fly={{ y: 20, duration: 300 }}
	>
		<Badge
			variant="outline"
			class="gap-2 border-amber-500 px-3 py-2 text-amber-700 shadow-lg dark:text-amber-400"
		>
			<TriangleAlert class="h-3 w-3" />
			{m.offline_badge_needs_attention({ count: failed })}
		</Badge>
	</button>
{:else if syncing > 0 || pending > 0}
	<div class="fixed bottom-4 left-4 z-40" transition:fly={{ y: 20, duration: 300 }}>
		<Badge variant="secondary" class="gap-2 px-3 py-2 shadow-lg">
			<Wifi class="h-3 w-3 animate-pulse" />
			{m.offline_badge_syncing({ count: syncing + pending })}
		</Badge>
	</div>
{:else if showSynced}
	<div class="fixed bottom-4 left-4 z-40" transition:fly={{ y: 20, duration: 300 }}>
		<Badge variant="secondary" class="gap-2 px-3 py-2 shadow-lg">
			<Wifi class="h-3 w-3" />
			{m.offline_badge_synced()}
		</Badge>
	</div>
{/if}

<!-- Permanent failures: retry or discard -->
{#if showAttention && failedItems.length > 0}
	<div
		class="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
		role="dialog"
		aria-modal="true"
		aria-label={m.offline_attention_title()}
	>
		<div class="w-full max-w-md rounded-xl bg-background p-5 shadow-xl">
			<div class="mb-2 flex items-start justify-between gap-4">
				<h2 class="text-base font-semibold">{m.offline_attention_title()}</h2>
				<button
					type="button"
					class="rounded p-1 text-muted-foreground hover:text-foreground"
					aria-label={m.offline_attention_close()}
					onclick={() => (showAttention = false)}
				>
					<X class="h-4 w-4" />
				</button>
			</div>
			<p class="mb-4 text-sm text-muted-foreground">{m.offline_attention_description()}</p>
			<ul class="max-h-64 space-y-2 overflow-y-auto">
				{#each failedItems as item (item.id)}
					<li class="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm">
						<div class="min-w-0">
							<div class="font-medium">{item.op} · {item.table}</div>
							{#if item.error}
								<div class="truncate text-xs text-muted-foreground">{item.error}</div>
							{/if}
						</div>
						<div class="flex shrink-0 gap-2">
							<button
								type="button"
								class="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs hover:bg-muted"
								onclick={() => retry(item)}
							>
								<RotateCw class="h-3 w-3" />
								{m.offline_attention_retry()}
							</button>
							<button
								type="button"
								class="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs hover:bg-muted"
								onclick={() => discard(item)}
							>
								<Trash2 class="h-3 w-3" />
								{m.offline_attention_discard()}
							</button>
						</div>
					</li>
				{/each}
			</ul>
		</div>
	</div>
{/if}

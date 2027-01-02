<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { networkStore } from '$lib/stores/network.svelte';
	import { isAndroid } from '$lib/stores/tauri.svelte';
	import { fly } from 'svelte/transition';
	import { Badge } from '$lib/components/ui/badge';
	import * as Sheet from '$lib/components/ui/sheet';
	import * as Dialog from '$lib/components/ui/dialog';
	import { toast } from 'svelte-sonner';
	import { Wifi, WifiOff, TriangleAlert, RotateCw, Trash2, LoaderCircle } from '@lucide/svelte';
	import { db } from '$lib/db/schema';
	import type { SyncQueueItem } from '$lib/db/schema';
	import { syncQueue } from '$lib/db/sync-queue';
	import { syncEngine } from '$lib/db/sync-engine';
	import { habitsActions } from '$lib/stores/habits.svelte';
	import { tasksActions } from '$lib/stores/tasks.svelte';
	import { classifySyncError, type SyncFailureKind } from '$lib/utils/sync-errors';
	import { getLocale } from '$lib/paraglide/runtime';
	import * as m from '$lib/paraglide/messages';

	type Item = {
		id?: number;
		op: SyncQueueItem['op'];
		table: SyncQueueItem['table'];
		error?: string;
		errorKind: SyncFailureKind;
		/** Human handle for the record (habit name, task title, …) when it still exists locally. */
		subject?: string;
	};

	let pending = $state(0);
	let syncing = $state(0);
	let failed = $state(0);
	let failedItems = $state<Item[]>([]);
	/** Items re-queued by the user and currently on the wire (they leave `failedItems` while pending). */
	let retryingItems = $state<Item[]>([]);
	let busy = $state(false);
	let showSynced = $state(false);
	let showAttention = $state(false);
	let hasShownOfflineToast = $state(false);
	let isMobile = $state(false);

	let syncedTimer: ReturnType<typeof setTimeout> | null = null;
	let wasQueued = 0;

	// Chrome screens own the bottom of the display with the floating glass dock
	// (same list as routes/app/+layout.svelte) — the status pill must clear it,
	// and Android's WebView does not report the system nav bar through
	// env(safe-area-inset-bottom), so it gets the same extra lift BottomDock uses.
	const DOCK_ROUTES = ['dashboard', 'todos', 'habits', 'settings', 'install'];
	let segment = $derived(page.url.pathname.split('/')[2] || 'dashboard');
	let hasDock = $derived(DOCK_ROUTES.includes(segment));
	let pillStyle = $derived(
		hasDock
			? `bottom: calc(${isAndroid() ? '4rem' : '1.5rem'} + 4.25rem + env(safe-area-inset-bottom));`
			: 'bottom: calc(1rem + env(safe-area-inset-bottom));'
	);

	onMount(() => {
		const mq = window.matchMedia('(max-width: 639px)');
		isMobile = mq.matches;
		const onChange = (e: MediaQueryListEvent) => (isMobile = e.matches);
		mq.addEventListener('change', onChange);

		refresh();
		const timer = setInterval(refresh, 2000);
		return () => {
			mq.removeEventListener('change', onChange);
			clearInterval(timer);
			if (syncedTimer) clearTimeout(syncedTimer);
		};
	});

	async function subjectOf(row: SyncQueueItem): Promise<string | undefined> {
		const p = row.payload ?? {};
		try {
			switch (row.table) {
				case 'habits': {
					const habit = await db.habits.get(row.recordId);
					return habit?.name ?? (typeof p.name === 'string' ? p.name : undefined);
				}
				case 'habit_completions': {
					const local = await db.habitCompletions.get(row.recordId);
					const habitId = (typeof p.habitId === 'string' ? p.habitId : local?.habitId) ?? '';
					const habit = habitId ? await db.habits.get(habitId) : undefined;
					const day = typeof p.localDate === 'string' ? p.localDate.slice(0, 10) : '';
					return (
						[habit?.name, day ? formatDay(day) : undefined].filter(Boolean).join(' · ') || undefined
					);
				}
				case 'tasks': {
					const task = await db.tasks.get(row.recordId);
					return task?.title ?? (typeof p.title === 'string' ? p.title : undefined);
				}
				case 'projects': {
					const project = await db.projects.get(row.recordId);
					return project?.name ?? (typeof p.name === 'string' ? p.name : undefined);
				}
			}
		} catch {
			// A missing local row is fine — the label falls back to the table name.
		}
		return undefined;
	}

	/** "2026-12-29" → the locale's short date, so the sheet reads in the app's language. */
	function formatDay(day: string): string {
		const date = new Date(`${day}T00:00:00`);
		if (Number.isNaN(date.getTime())) return day;
		try {
			return new Intl.DateTimeFormat(getLocale() || 'en', {
				day: 'numeric',
				month: 'short',
				year: 'numeric'
			}).format(date);
		} catch {
			return day;
		}
	}

	async function toItem(row: SyncQueueItem): Promise<Item> {
		return {
			id: row.id,
			op: row.op,
			table: row.table,
			error: row.error,
			// Rows queued before errorKind existed only carry the raw message.
			errorKind: row.errorKind ?? classifySyncError({ message: row.error }).kind,
			subject: await subjectOf(row)
		};
	}

	async function refresh() {
		try {
			const all = await db.syncQueue.toArray();
			pending = all.filter((i) => i.status === 'pending').length;
			syncing = all.filter((i) => i.status === 'syncing').length;
			const failedRows = all.filter((i) => i.status === 'failed');
			failed = failedRows.length;
			failedItems = await Promise.all(failedRows.map(toItem));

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

	/**
	 * Put the items back in the queue and wait for the actual replay to finish,
	 * so the sheet can report the outcome instead of just closing and letting
	 * the failure re-appear a poll later (which read as "retry does nothing").
	 */
	async function retry(items: Item[]) {
		const ids = items.map((i) => i.id).filter((id): id is number => id !== undefined);
		if (ids.length === 0 || busy) return;
		busy = true;
		retryingItems = items.filter((i) => i.id !== undefined);

		for (const id of ids) await syncQueue.retryItem(id);
		// Other changes may be waiting out a backoff: a manual retry wakes them too.
		await syncQueue.wakeWaiting();
		await refresh();

		try {
			await syncEngine.sync();
		} catch {
			// sync() logs its own failures; the queue state tells the story.
		}

		await refresh();
		retryingItems = [];
		busy = false;

		if (failed === 0) {
			toast.success(m.offline_badge_synced());
			showAttention = false;
		}
	}

	async function discard(item: Item) {
		if (item.id === undefined || busy) return;
		await syncQueue.discardItem(item.id);
		// A discarded create also removes its local row — drop it from the stores.
		if (item.op === 'create') await refreshStores();
		await refresh();
		if (failed === 0 && retryingItems.length === 0) showAttention = false;
	}

	async function discardAll() {
		const items = failedItems.filter((i) => i.id !== undefined);
		if (items.length === 0 || busy) return;
		busy = true;
		for (const item of items) await syncQueue.discardItem(item.id!);
		if (items.some((i) => i.op === 'create')) await refreshStores();
		await refresh();
		busy = false;
		showAttention = false;
	}

	/** Re-read the in-memory stores from Dexie after local rows were thrown away. */
	async function refreshStores() {
		await Promise.allSettled([habitsActions.fetchAll(), tasksActions.fetchAll()]);
	}

	function actionLabel(op: Item['op']): string {
		switch (op) {
			case 'create':
				return m.offline_item_create();
			case 'update':
				return m.offline_item_update();
			case 'delete':
				return m.offline_item_delete();
			case 'increment':
				return m.offline_item_increment();
		}
	}

	function tableLabel(table: Item['table']): string {
		switch (table) {
			case 'habits':
				return m.offline_item_habits();
			case 'tasks':
				return m.offline_item_tasks();
			case 'projects':
				return m.offline_item_projects();
			case 'habit_completions':
				return m.offline_item_habit_completions();
		}
	}

	function reasonLabel(kind: SyncFailureKind): string {
		switch (kind) {
			case 'missing_relation':
				return m.offline_attention_reason_missing_relation();
			case 'not_allowed':
				return m.offline_attention_reason_not_allowed();
			case 'invalid':
				return m.offline_attention_reason_invalid();
			case 'duplicate':
				return m.offline_attention_reason_duplicate();
			default:
				return m.offline_attention_reason_unknown();
		}
	}

	function closeAttention() {
		if (busy) return;
		showAttention = false;
	}
</script>

{#snippet attentionBody()}
	<div class="flex items-start justify-between gap-4">
		<div class="min-w-0">
			<Dialog.Title class="text-base font-semibold leading-tight">
				{m.offline_attention_title()}
			</Dialog.Title>
			<Dialog.Description class="mt-1 text-sm text-muted-foreground">
				{m.offline_attention_description()}
			</Dialog.Description>
		</div>
	</div>

	<ul class="mt-4 max-h-[50dvh] space-y-2 overflow-y-auto">
		{#each retryingItems as item (item.id)}
			<li class="flex items-center gap-3 rounded-xl border border-border p-3 text-sm">
				<LoaderCircle class="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />
				<span class="text-muted-foreground">{m.offline_attention_retrying()}</span>
			</li>
		{/each}
		{#each failedItems as item (item.id)}
			<li class="rounded-xl border border-border p-3">
				<p class="truncate text-sm font-medium">{actionLabel(item.op)} {tableLabel(item.table)}</p>
				{#if item.subject}
					<p class="truncate text-sm text-muted-foreground">{item.subject}</p>
				{/if}
				<p class="mt-1.5 text-xs text-muted-foreground">{reasonLabel(item.errorKind)}</p>
				{#if item.error && (item.errorKind === 'unknown' || item.errorKind === 'invalid')}
					<p class="mt-0.5 truncate text-[11px] text-muted-foreground/70">{item.error}</p>
				{/if}
				<div class="mt-3 flex gap-2">
					<button
						type="button"
						class="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-border text-sm font-medium transition-colors hover:bg-muted disabled:opacity-50"
						disabled={busy}
						onclick={() => retry([item])}
					>
						<RotateCw class="h-4 w-4" />
						{m.offline_attention_retry()}
					</button>
					<button
						type="button"
						class="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-border text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
						disabled={busy}
						onclick={() => discard(item)}
					>
						<Trash2 class="h-4 w-4" />
						{m.offline_attention_discard()}
					</button>
				</div>
			</li>
		{/each}
	</ul>

	{#if failedItems.length > 1}
		<div class="mt-3 flex gap-2">
			<button
				type="button"
				class="h-11 flex-1 rounded-xl border border-border text-sm font-medium transition-colors hover:bg-muted disabled:opacity-50"
				disabled={busy}
				onclick={() => retry(failedItems)}
			>
				{m.offline_attention_retry_all()}
			</button>
			<button
				type="button"
				class="h-11 flex-1 rounded-xl border border-border text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
				disabled={busy}
				onclick={discardAll}
			>
				{m.offline_attention_discard_all()}
			</button>
		</div>
	{/if}
{/snippet}

<!-- Status pill -->
{#if !networkStore.isOnline}
	<div class="fixed left-4 z-40" style={pillStyle} transition:fly={{ y: 20, duration: 300 }}>
		<Badge variant="destructive" class="gap-2 px-3 py-2">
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
		class="fixed left-4 z-40"
		style={pillStyle}
		aria-haspopup="dialog"
		onclick={() => (showAttention = true)}
		transition:fly={{ y: 20, duration: 300 }}
	>
		<Badge
			variant="outline"
			class="gap-2 border-amber-500 px-3 py-2 text-amber-700 dark:text-amber-400"
		>
			<TriangleAlert class="h-3 w-3" />
			{m.offline_badge_needs_attention({ count: failed })}
		</Badge>
	</button>
{:else if syncing > 0 || pending > 0}
	<div class="fixed left-4 z-40" style={pillStyle} transition:fly={{ y: 20, duration: 300 }}>
		<Badge variant="secondary" class="gap-2 px-3 py-2">
			<Wifi class="h-3 w-3 animate-pulse" />
			{m.offline_badge_syncing({ count: syncing + pending })}
		</Badge>
	</div>
{:else if showSynced}
	<div class="fixed left-4 z-40" style={pillStyle} transition:fly={{ y: 20, duration: 300 }}>
		<Badge variant="secondary" class="gap-2 px-3 py-2">
			<Wifi class="h-3 w-3" />
			{m.offline_badge_synced()}
		</Badge>
	</div>
{/if}

<!-- Permanent failures: retry or discard -->
{#if showAttention}
	{#if isMobile}
		<Sheet.Root open={showAttention} onOpenChange={(o) => !o && closeAttention()}>
			<Sheet.Content
				side="bottom"
				class="max-h-[90dvh] rounded-t-2xl border-0 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 shadow-xl"
				onOpenAutoFocus={(event) => event.preventDefault()}
			>
				<div class="mx-auto mb-3 h-1.5 w-10 shrink-0 rounded-full bg-muted"></div>
				<div class="-mx-1 overflow-y-auto px-1">
					{@render attentionBody()}
				</div>
			</Sheet.Content>
		</Sheet.Root>
	{:else}
		<Dialog.Root open={showAttention} onOpenChange={(o) => !o && closeAttention()}>
			<Dialog.Content class="max-w-md" onOpenAutoFocus={(event) => event.preventDefault()}>
				{@render attentionBody()}
			</Dialog.Content>
		</Dialog.Root>
	{/if}
{/if}

<script module lang="ts">
	// Debug tooling touches IndexedDB/localStorage — never server-render.
	export const prerender = true;
	export const ssr = false;
</script>

<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import { onMount } from 'svelte';
	import { integrityCheck } from '$lib/db/integrity';
	import { syncQueue } from '$lib/db/sync-queue';
	import { syncEngine } from '$lib/db/sync-engine';
	import { db } from '$lib/db/schema';
	import type { IntegrityDiff } from '$lib/db/integrity';
	import type { SyncQueueItem } from '$lib/db/schema';

	let integrityResult = $state<{
		passed: boolean;
		diffs: IntegrityDiff[];
		checkedAt: string;
	} | null>(null);
	let integrityLoading = $state(false);
	let dexieReads = $state(
		typeof localStorage !== 'undefined' && localStorage.getItem('paced:useDexieReads') !== 'false'
	);

	function toggleDexieReads() {
		const next = !dexieReads;
		localStorage.setItem('paced:useDexieReads', String(next));
		location.reload();
	}

	let stats = $state<{ pending: number; synced: number; failed: number } | null>(null);
	let queueItems = $state<SyncQueueItem[]>([]);
	let statusMessage = $state('');

	onMount(async () => {
		await refreshQueue();
	});

	async function refreshQueue() {
		stats = await syncQueue.getStats();
		const all = await db.syncQueue.orderBy('timestamp').toArray();
		queueItems = all.slice(-20).reverse();
	}

	async function runIntegrity() {
		integrityLoading = true;
		integrityResult = await integrityCheck();
		integrityLoading = false;
	}

	async function clearSynced() {
		await syncQueue.clearSynced();
		statusMessage = 'Synced items cleared';
		await refreshQueue();
	}

	async function requeueFailed() {
		await syncQueue.requeueFailed();
		statusMessage = 'Failed items requeued';
		await refreshQueue();
	}

	async function forceSync() {
		statusMessage = 'Syncing...';
		try {
			await syncEngine.sync();
			statusMessage = 'Sync complete';
		} catch {
			statusMessage = 'Sync failed';
		}
		await refreshQueue();
	}

	async function resetBootstrap() {
		const keys = (await db.syncMeta.toArray())
			.filter((m) => m.key === 'bootstrapped' || m.key.startsWith('bootstrapped:'))
			.map((m) => m.key);
		for (const key of keys) {
			await db.syncMeta.delete(key);
		}
		statusMessage = 'Bootstrap flag cleared. Reload to re-bootstrap.';
	}
</script>

<svelte:head>
	<title>Sync Debug</title>
</svelte:head>

<div class="mx-auto max-w-4xl space-y-6 p-6">
	<h1 class="text-2xl font-bold">Sync Debug Panel</h1>

	<!-- Actions -->
	<Card.Root>
		<Card.Header>
			<Card.Title>Actions</Card.Title>
		</Card.Header>
		<Card.Content class="flex flex-wrap gap-2">
			<Button onclick={runIntegrity} disabled={integrityLoading}>
				{integrityLoading ? 'Checking...' : 'Run Integrity Check'}
			</Button>
			<Button onclick={clearSynced} variant="secondary">Clear Synced</Button>
			<Button onclick={requeueFailed} variant="secondary">Requeue Failed</Button>
			<Button onclick={forceSync} variant="secondary">Force Sync</Button>
			<Button onclick={resetBootstrap} variant="destructive">Reset Bootstrap</Button>
			<Button onclick={toggleDexieReads} variant={dexieReads ? 'default' : 'secondary'}>
				Dexie Reads: {dexieReads ? 'ON' : 'OFF'}
			</Button>
		</Card.Content>
		{#if statusMessage}
			<Card.Footer>
				<p class="text-sm text-muted-foreground">{statusMessage}</p>
			</Card.Footer>
		{/if}
	</Card.Root>

	<!-- Integrity Check Results -->
	{#if integrityResult}
		<Card.Root>
			<Card.Header>
				<Card.Title>
					Integrity Check
					<Badge variant={integrityResult.passed ? 'default' : 'destructive'} class="ml-2">
						{integrityResult.passed ? 'PASSED' : 'FAILED'}
					</Badge>
				</Card.Title>
				<Card.Description>
					Checked at: {integrityResult.checkedAt}
				</Card.Description>
			</Card.Header>
			{#if integrityResult.diffs.length > 0}
				<Card.Content>
					<p class="mb-2 font-medium">{integrityResult.diffs.length} diff(s) found:</p>
					<div class="space-y-2">
						{#each integrityResult.diffs as diff}
							<div class="rounded border bg-muted p-3 font-mono text-xs text-muted-foreground">
								<div>
									<Badge
										variant={diff.type === 'local_only'
											? 'secondary'
											: diff.type === 'remote_only'
												? 'outline'
												: 'destructive'}
									>
										{diff.type}
									</Badge>
									<span class="ml-2 font-semibold">{diff.table}</span>
									<span class="ml-1">#{diff.id}</span>
								</div>
								{#if diff.local}
									<details class="mt-1">
										<summary class="cursor-pointer text-xs">Local</summary>
										<pre class="mt-1 overflow-x-auto">{JSON.stringify(diff.local, null, 2)}</pre>
									</details>
								{/if}
								{#if diff.remote}
									<details class="mt-1">
										<summary class="cursor-pointer text-xs">Remote</summary>
										<pre class="mt-1 overflow-x-auto">{JSON.stringify(diff.remote, null, 2)}</pre>
									</details>
								{/if}
							</div>
						{/each}
					</div>
				</Card.Content>
			{/if}
		</Card.Root>
	{/if}

	<!-- Sync Queue Stats -->
	<Card.Root>
		<Card.Header>
			<Card.Title>Sync Queue</Card.Title>
		</Card.Header>
		{#if stats}
			<Card.Content>
				<div class="flex gap-4">
					<div class="flex items-center gap-2">
						<span class="text-sm text-muted-foreground">Pending:</span>
						<Badge variant="secondary">{stats.pending}</Badge>
					</div>
					<div class="flex items-center gap-2">
						<span class="text-sm text-muted-foreground">Synced:</span>
						<Badge>{stats.synced}</Badge>
					</div>
					<div class="flex items-center gap-2">
						<span class="text-sm text-muted-foreground">Failed:</span>
						<Badge variant="destructive">{stats.failed}</Badge>
					</div>
				</div>
			</Card.Content>
		{/if}
	</Card.Root>

	<!-- Recent Queue Items -->
	<Card.Root>
		<Card.Header>
			<Card.Title>Recent Operations (last 20)</Card.Title>
		</Card.Header>
		<Card.Content>
			{#if queueItems.length === 0}
				<p class="text-sm text-muted-foreground">No items in queue</p>
			{:else}
				<div class="space-y-1">
					{#each queueItems as item}
						<div
							class="flex items-center gap-2 rounded border bg-muted px-3 py-2 font-mono text-xs text-muted-foreground"
						>
							<Badge
								variant={item.status === 'synced'
									? 'default'
									: item.status === 'failed'
										? 'destructive'
										: 'secondary'}
							>
								{item.status}
							</Badge>
							<span>{item.op}</span>
							<span class="font-semibold">{item.table}</span>
							<span class="truncate">#{item.recordId.slice(0, 8)}</span>
							{#if item.error}
								<span class="ml-auto truncate text-destructive" title={item.error}>
									{item.error.slice(0, 30)}
								</span>
							{/if}
						</div>
					{/each}
				</div>
			{/if}
		</Card.Content>
	</Card.Root>
</div>

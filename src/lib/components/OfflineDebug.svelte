<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import {
		Card,
		CardContent,
		CardDescription,
		CardHeader,
		CardTitle
	} from '$lib/components/ui/card';
	import { Tabs, TabsContent, TabsList, TabsTrigger } from '$lib/components/ui/tabs';
	import {
		getOfflineLogs,
		getOfflineQueue,
		clearOfflineLogs,
		clearOfflineQueue,
		getSyncStats,
		syncAllActions,
		type OfflineLog,
		type OfflineAction
	} from '$lib/utils/offline-utils';
	import { toast } from 'svelte-sonner';
	import { Trash2, RotateCcw, Download } from '@lucide/svelte';

	let logs = $state<OfflineLog[]>([]);
	let queue = $state<OfflineAction[]>([]);
	let stats = $state<{
		queuedActions: number;
		recentLogs: number;
		failedActions: number;
		oldestAction?: Date;
	}>({ queuedActions: 0, recentLogs: 0, failedActions: 0 });
	let isSync = $state(false);

	function refreshData() {
		logs = getOfflineLogs();
		queue = getOfflineQueue();
		stats = getSyncStats();
	}

	// Refresh data on component mount
	$effect(() => {
		refreshData();
	});

	function formatTimestamp(timestamp: number): string {
		return new Date(timestamp).toLocaleString();
	}

	function getBadgeVariant(level: string) {
		switch (level) {
			case 'error':
				return 'destructive';
			case 'warning':
				return 'secondary';
			case 'info':
				return 'default';
			default:
				return 'default';
		}
	}

	async function handleSync() {
		isSync = true;
		try {
			const result = await syncAllActions();
			toast.success('Sync completed', {
				description: `${result.success} successful, ${result.failed} failed`
			});
			refreshData();
		} catch (error) {
			toast.error('Sync failed', {
				description: String(error)
			});
		} finally {
			isSync = false;
		}
	}

	function handleClearLogs() {
		clearOfflineLogs();
		refreshData();
		toast.success('Logs cleared');
	}

	function handleClearQueue() {
		clearOfflineQueue();
		refreshData();
		toast.success('Queue cleared');
	}

	function exportData() {
		const data = {
			logs: logs,
			queue: queue,
			stats: stats,
			exportedAt: new Date().toISOString()
		};

		const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = `offline-debug-${Date.now()}.json`;
		a.click();
		URL.revokeObjectURL(url);

		toast.success('Data exported');
	}
</script>

<div class="mx-auto max-w-4xl space-y-4 p-4">
	<div class="flex items-center justify-between">
		<h1 class="text-2xl font-bold">Offline Debug</h1>
		<div class="flex gap-2">
			<Button variant="outline" onclick={refreshData}>
				<RotateCcw class="mr-2 h-4 w-4" />
				Refresh
			</Button>
			<Button variant="outline" onclick={exportData}>
				<Download class="mr-2 h-4 w-4" />
				Export
			</Button>
		</div>
	</div>

	<!-- Stats Cards -->
	<div class="grid grid-cols-1 gap-4 md:grid-cols-3">
		<Card>
			<CardHeader>
				<CardTitle class="text-sm">Queued Actions</CardTitle>
			</CardHeader>
			<CardContent>
				<div class="text-2xl font-bold">{stats.queuedActions}</div>
				<p class="text-xs text-muted-foreground">
					{stats.failedActions} failed attempts
				</p>
			</CardContent>
		</Card>

		<Card>
			<CardHeader>
				<CardTitle class="text-sm">Recent Logs</CardTitle>
			</CardHeader>
			<CardContent>
				<div class="text-2xl font-bold">{stats.recentLogs}</div>
				<p class="text-xs text-muted-foreground">Last 24 hours</p>
			</CardContent>
		</Card>

		<Card>
			<CardHeader>
				<CardTitle class="text-sm">Oldest Action</CardTitle>
			</CardHeader>
			<CardContent>
				{#if stats.oldestAction}
					<div class="text-2xl font-bold">
						{formatTimestamp(stats.oldestAction.getTime()).split(',')[0]}
					</div>
					<p class="text-xs text-muted-foreground">
						{formatTimestamp(stats.oldestAction.getTime()).split(',')[1]}
					</p>
				{:else}
					<div class="text-2xl font-bold">None</div>
					<p class="text-xs text-muted-foreground">No pending actions</p>
				{/if}
			</CardContent>
		</Card>
	</div>

	<!-- Tabs -->
	<Tabs value="queue" class="w-full">
		<TabsList class="grid w-full grid-cols-2">
			<TabsTrigger value="queue">Sync Queue ({queue.length})</TabsTrigger>
			<TabsTrigger value="logs">Logs ({logs.length})</TabsTrigger>
		</TabsList>

		<TabsContent value="queue" class="space-y-4">
			<div class="flex gap-2">
				<Button onclick={handleSync} disabled={isSync || queue.length === 0} class="flex-1">
					{isSync ? 'Syncing...' : `Sync ${queue.length} Actions`}
				</Button>
				<Button variant="destructive" onclick={handleClearQueue} disabled={queue.length === 0}>
					<Trash2 class="mr-2 h-4 w-4" />
					Clear Queue
				</Button>
			</div>

			<div class="space-y-2">
				{#each queue as action}
					<Card>
						<CardHeader class="pb-2">
							<div class="flex items-center justify-between">
								<CardTitle class="text-sm">
									{action.method}
									{action.url}
								</CardTitle>
								<Badge variant={action.attempts > 0 ? 'destructive' : 'default'}>
									{action.attempts} attempts
								</Badge>
							</div>
							<CardDescription class="text-xs">
								{formatTimestamp(action.timestamp)}
								{action.syncKey && ` • ${action.syncKey}`}
							</CardDescription>
						</CardHeader>
						{#if action.data}
							<CardContent class="pt-0">
								<pre class="overflow-x-auto rounded bg-muted p-2 text-xs">
									{JSON.stringify(action.data, null, 2)}
								</pre>
							</CardContent>
						{/if}
					</Card>
				{/each}

				{#if queue.length === 0}
					<div class="py-8 text-center text-muted-foreground">No actions in queue</div>
				{/if}
			</div>
		</TabsContent>

		<TabsContent value="logs" class="space-y-4">
			<div class="flex gap-2">
				<Button variant="destructive" onclick={handleClearLogs} disabled={logs.length === 0}>
					<Trash2 class="mr-2 h-4 w-4" />
					Clear Logs
				</Button>
			</div>

			<div class="space-y-2">
				{#each logs.slice().reverse() as log}
					<Card>
						<CardHeader class="pb-2">
							<div class="flex items-center justify-between">
								<CardDescription class="text-xs">
									{formatTimestamp(log.timestamp)}
								</CardDescription>
								<Badge variant={getBadgeVariant(log.level)}>
									{log.level}
								</Badge>
							</div>
						</CardHeader>
						<CardContent class="pt-0">
							<p class="text-sm">{log.message}</p>
							{#if log.metadata}
								<pre class="mt-2 overflow-x-auto rounded bg-muted p-2 text-xs">
									{JSON.stringify(log.metadata, null, 2)}
								</pre>
							{/if}
						</CardContent>
					</Card>
				{/each}

				{#if logs.length === 0}
					<div class="py-8 text-center text-muted-foreground">No logs available</div>
				{/if}
			</div>
		</TabsContent>
	</Tabs>
</div>

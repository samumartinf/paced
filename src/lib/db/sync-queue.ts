import { db } from '$lib/db/schema';
import type { SyncQueueItem } from '$lib/db/schema';

export const syncQueue = {
	async enqueue(op: Omit<SyncQueueItem, 'id' | 'retries' | 'status'>): Promise<number> {
		return db.syncQueue.add({
			...op,
			retries: 0,
			status: 'pending'
		});
	},

	async getPending(): Promise<SyncQueueItem[]> {
		const items = await db.syncQueue.where('status').equals('pending').toArray();
		return items.sort((a, b) => a.timestamp - b.timestamp);
	},

	async markSynced(id: number): Promise<void> {
		await db.syncQueue.update(id, { status: 'synced' });
	},

	async markFailed(id: number, error: string): Promise<void> {
		const item = await db.syncQueue.get(id);
		if (!item) return;
		await db.syncQueue.update(id, {
			status: 'failed',
			error,
			retries: (item.retries || 0) + 1
		});
	},

	async getStats(): Promise<{ pending: number; synced: number; failed: number }> {
		const all = await db.syncQueue.toArray();
		return {
			pending: all.filter((i) => i.status === 'pending').length,
			synced: all.filter((i) => i.status === 'synced').length,
			failed: all.filter((i) => i.status === 'failed').length
		};
	},

	async clearSynced(): Promise<void> {
		const synced = await db.syncQueue.where('status').equals('synced').toArray();
		const ids = synced.map((s) => s.id!);
		if (ids.length > 0) {
			await db.syncQueue.bulkDelete(ids);
		}
	},

	async requeueFailed(maxRetries?: number): Promise<void> {
		const failed = await db.syncQueue.where('status').equals('failed').toArray();
		for (const item of failed) {
			if (maxRetries === undefined || (item.retries || 0) < maxRetries) {
				await db.syncQueue.update(item.id!, { status: 'pending' });
			}
		}
	}
};

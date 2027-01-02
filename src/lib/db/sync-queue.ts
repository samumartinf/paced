import { db } from '$lib/db/schema';
import type { SyncQueueItem } from '$lib/db/schema';
import type { SyncFailureKind } from '$lib/utils/sync-errors';

/** Dexie table behind each queue item's `table` (lazy: the DB may still be opening at import time). */
const LOCAL_TABLE: Record<SyncQueueItem['table'], { delete(id: string): Promise<void> }> = {
	habits: { delete: (id) => db.habits.delete(id) },
	tasks: { delete: (id) => db.tasks.delete(id) },
	projects: { delete: (id) => db.projects.delete(id) },
	habit_completions: { delete: (id) => db.habitCompletions.delete(id) }
};

/** First retry delay; doubles each attempt, capped at one hour. */
export const RETRY_BASE_MS = 30_000;
export const RETRY_MAX_MS = 60 * 60 * 1000;

/**
 * Capped exponential backoff for a transient sync failure. Retries continue
 * indefinitely (the cap keeps a long outage cheap — one attempt per hour).
 */
export function retryDelayMs(retries: number): number {
	const attempt = Math.max(0, retries);
	return Math.min(RETRY_BASE_MS * Math.pow(2, attempt), RETRY_MAX_MS);
}

export const syncQueue = {
	async enqueue(op: Omit<SyncQueueItem, 'id' | 'retries' | 'status'>): Promise<number> {
		return db.syncQueue.add({
			...op,
			retries: 0,
			status: 'pending'
		});
	},

	/**
	 * Items ready to send: pending and past their backoff window. `now` is
	 * injectable for tests.
	 */
	async getPending(now: number = Date.now()): Promise<SyncQueueItem[]> {
		const items = await db.syncQueue.where('status').equals('pending').toArray();
		return items
			.filter((item) => (item.nextAttemptAt ?? 0) <= now)
			.sort((a, b) => a.timestamp - b.timestamp);
	},

	/**
	 * Make waiting items due now: the connection came back (`online`), the app
	 * returned to the foreground, or the user tapped retry. Without this a
	 * recovered connection still waits out its backoff (up to an hour).
	 *
	 * `jitterMs` delays each woken item by a random 0..jitterMs so every client
	 * that was offline at once does not hit the server in the same instant.
	 * Failed items are left alone — they still need the user.
	 */
	async wakeWaiting(jitterMs = 0, now: number = Date.now()): Promise<number> {
		const items = await db.syncQueue.where('status').equals('pending').toArray();
		let woken = 0;
		for (const item of items) {
			if ((item.nextAttemptAt ?? 0) <= now) continue;
			const delay = jitterMs > 0 ? Math.floor(Math.random() * jitterMs) : 0;
			await db.syncQueue.update(item.id!, { nextAttemptAt: now + delay });
			woken++;
		}
		return woken;
	},

	/**
	 * Every pending item, oldest first — including the ones still waiting out a
	 * backoff. The drain walks this list so a waiting item can hold the later
	 * changes to the same record instead of letting them overtake it (SYNC-8).
	 */
	async getPendingInOrder(): Promise<SyncQueueItem[]> {
		const items = await db.syncQueue.where('status').equals('pending').toArray();
		return items.sort((a, b) => a.timestamp - b.timestamp || (a.id ?? 0) - (b.id ?? 0));
	},

	async markSynced(id: number): Promise<void> {
		await db.syncQueue.update(id, { status: 'synced' });
	},

	/**
	 * Transient failure (network, 408, 429, 5xx): keep the item pending and
	 * schedule the next attempt with capped exponential backoff.
	 */
	async scheduleRetry(id: number, error: string, now: number = Date.now()): Promise<number> {
		const item = await db.syncQueue.get(id);
		if (!item) return now;
		const retries = (item.retries || 0) + 1;
		const nextAttemptAt = now + retryDelayMs(retries);
		await db.syncQueue.update(id, {
			status: 'pending',
			error,
			retries,
			nextAttemptAt
		});
		return nextAttemptAt;
	},

	/**
	 * Permanent failure (validation/permission error): the item stops retrying
	 * and waits for the user to retry or discard it. `errorKind` is the
	 * classified reason (`classifySyncError`) so the UI can say what went wrong
	 * instead of echoing PocketBase's "Failed to create record."
	 */
	async markFailed(id: number, error: string, errorKind?: SyncFailureKind): Promise<void> {
		const item = await db.syncQueue.get(id);
		if (!item) return;
		await db.syncQueue.update(id, {
			status: 'failed',
			permanent: true,
			error,
			errorKind,
			retries: (item.retries || 0) + 1
		});
	},

	/** Put a permanent-failure item back in the queue (user tapped "retry"). */
	async retryItem(id: number): Promise<void> {
		await db.syncQueue.update(id, {
			status: 'pending',
			permanent: false,
			error: undefined,
			errorKind: undefined,
			retries: 0,
			nextAttemptAt: 0
		});
	},

	/**
	 * Drop a permanent-failure item (user tapped "discard").
	 *
	 * A `create` never reached the server — the local row exists only on this
	 * device — so it goes with the queue entry; otherwise the app would keep
	 * showing a habit/completion that can never sync and never re-queue it.
	 * Updates and deletes describe the local row itself, so the row stays.
	 */
	async discardItem(id: number): Promise<void> {
		const item = await db.syncQueue.get(id);
		await db.syncQueue.delete(id);
		if (item?.op === 'create') {
			// The record only ever existed on this device. Its later changes and the
			// children that reference it can never succeed now, so they go too —
			// otherwise they would sit in the queue and fail on a missing relation.
			for (const dep of await this.dependentsOf(item)) {
				await db.syncQueue.delete(dep.id!);
				if (dep.op === 'create') {
					const childTable = LOCAL_TABLE[dep.table];
					if (childTable) await childTable.delete(dep.recordId);
				}
			}
			const table = LOCAL_TABLE[item.table];
			if (table) await table.delete(item.recordId);
		}
	},

	/** Queued changes that cannot land without `item`'s record: later ops on it, and children referencing it. */
	async dependentsOf(item: SyncQueueItem): Promise<SyncQueueItem[]> {
		const all = await db.syncQueue.toArray();
		return all.filter((other) => {
			if (other.id === item.id) return false;
			if (other.table === item.table && other.recordId === item.recordId) return true;
			const payload = (other.payload ?? {}) as Record<string, unknown>;
			if (item.table === 'habits' && other.table === 'habit_completions') {
				return String(payload.habitId ?? '') === item.recordId;
			}
			if (item.table === 'projects' && (other.table === 'habits' || other.table === 'tasks')) {
				return String(payload.projectId ?? '') === item.recordId;
			}
			return false;
		});
	},

	/**
	 * Items left in `syncing` were interrupted by a crash or app close. Nothing
	 * is in flight at startup, so they go back to pending.
	 */
	async resetSyncing(): Promise<number> {
		const stuck = await db.syncQueue.where('status').equals('syncing').toArray();
		for (const item of stuck) {
			await db.syncQueue.update(item.id!, { status: 'pending', nextAttemptAt: 0 });
		}
		return stuck.length;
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

import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { db } from './schema';
import { syncQueue, retryDelayMs, RETRY_MAX_MS } from './sync-queue';

describe('syncQueue', () => {
	beforeEach(async () => {
		await db.syncQueue.clear();
		await db.syncMeta.clear();
		await db.habits.clear();
		await db.habitCompletions.clear();
	});

	it('exports a syncQueue object', () => {
		expect(syncQueue).toBeDefined();
		expect(syncQueue.enqueue).toBeInstanceOf(Function);
		expect(syncQueue.getPending).toBeInstanceOf(Function);
		expect(syncQueue.markSynced).toBeInstanceOf(Function);
		expect(syncQueue.markFailed).toBeInstanceOf(Function);
		expect(syncQueue.getStats).toBeInstanceOf(Function);
		expect(syncQueue.clearSynced).toBeInstanceOf(Function);
		expect(syncQueue.requeueFailed).toBeInstanceOf(Function);
	});

	describe('enqueue', () => {
		it('adds an item to the sync queue with pending status and 0 retries', async () => {
			const id = await syncQueue.enqueue({
				op: 'create',
				table: 'habits',
				recordId: 'h1',
				payload: { name: 'Test' },
				timestamp: 1000
			});

			expect(id).toBe(1);
			const item = await db.syncQueue.get(id);
			expect(item).toMatchObject({
				id: 1,
				op: 'create',
				table: 'habits',
				recordId: 'h1',
				payload: { name: 'Test' },
				timestamp: 1000,
				retries: 0,
				status: 'pending'
			});
		});

		it('auto-increments ids', async () => {
			const id1 = await syncQueue.enqueue({
				op: 'create',
				table: 'habits',
				recordId: 'h1',
				payload: {},
				timestamp: 1
			});
			const id2 = await syncQueue.enqueue({
				op: 'update',
				table: 'tasks',
				recordId: 't1',
				payload: {},
				timestamp: 2
			});
			expect(id2).toBe(id1 + 1);
		});
	});

	describe('getPending', () => {
		it('returns pending items ordered by timestamp', async () => {
			await syncQueue.enqueue({
				op: 'create',
				table: 'habits',
				recordId: 'h1',
				payload: {},
				timestamp: 3000
			});
			await syncQueue.enqueue({
				op: 'create',
				table: 'tasks',
				recordId: 't1',
				payload: {},
				timestamp: 1000
			});
			await syncQueue.enqueue({
				op: 'create',
				table: 'projects',
				recordId: 'p1',
				payload: {},
				timestamp: 2000
			});

			const pending = await syncQueue.getPending();

			expect(pending).toHaveLength(3);
			expect(pending[0].recordId).toBe('t1');
			expect(pending[1].recordId).toBe('p1');
			expect(pending[2].recordId).toBe('h1');
		});

		it('does not return synced or failed items', async () => {
			await syncQueue.enqueue({
				op: 'create',
				table: 'habits',
				recordId: 'h1',
				payload: {},
				timestamp: 1000
			});
			const id2 = await syncQueue.enqueue({
				op: 'create',
				table: 'tasks',
				recordId: 't1',
				payload: {},
				timestamp: 2000
			});
			await syncQueue.enqueue({
				op: 'create',
				table: 'projects',
				recordId: 'p1',
				payload: {},
				timestamp: 3000
			});

			await syncQueue.markSynced(id2);

			const pending = await syncQueue.getPending();
			expect(pending).toHaveLength(2);
			expect(pending.every((i) => i.status === 'pending')).toBe(true);
		});

		it('returns empty array when no pending items', async () => {
			const pending = await syncQueue.getPending();
			expect(pending).toEqual([]);
		});
	});

	describe('wakeWaiting', () => {
		it('makes pending items that are waiting out a backoff due immediately', async () => {
			const id = await syncQueue.enqueue({
				op: 'create',
				table: 'habits',
				recordId: 'h1',
				payload: {},
				timestamp: 1000
			});
			const now = 1_000_000;
			await db.syncQueue.update(id, { retries: 6, nextAttemptAt: now + 3_600_000 });

			// Not due yet at `now` …
			expect(await syncQueue.getPending(now)).toHaveLength(0);

			const woken = await syncQueue.wakeWaiting(0, now);
			expect(woken).toBe(1);
			expect(await syncQueue.getPending(now)).toHaveLength(1);
		});

		it('leaves failed items and already-due items alone', async () => {
			const failedId = await syncQueue.enqueue({
				op: 'update',
				table: 'tasks',
				recordId: 't1',
				payload: {},
				timestamp: 1000
			});
			await db.syncQueue.update(failedId, { status: 'failed', nextAttemptAt: 9_999_999 });

			const dueId = await syncQueue.enqueue({
				op: 'create',
				table: 'habits',
				recordId: 'h2',
				payload: {},
				timestamp: 2000
			});
			await db.syncQueue.update(dueId, { nextAttemptAt: 0 });

			const now = 5000;
			const woken = await syncQueue.wakeWaiting(0, now);
			expect(woken).toBe(0);
			const failed = await db.syncQueue.get(failedId);
			expect(failed!.nextAttemptAt).toBe(9_999_999);
			expect((await db.syncQueue.get(dueId))!.nextAttemptAt).toBe(0);
		});

		it('spreads woken items over the jitter window (0..jitterMs)', async () => {
			const id = await syncQueue.enqueue({
				op: 'create',
				table: 'habits',
				recordId: 'h3',
				payload: {},
				timestamp: 1000
			});
			const now = 10_000;
			await db.syncQueue.update(id, { retries: 3, nextAttemptAt: now + 120_000 });

			await syncQueue.wakeWaiting(1000, now);
			const item = await db.syncQueue.get(id);
			expect(item!.nextAttemptAt).toBeGreaterThanOrEqual(now);
			expect(item!.nextAttemptAt).toBeLessThan(now + 1000);
		});
	});

	describe('discardItem', () => {
		it('discarding a create also drops its later changes and the children that need it', async () => {
			await db.habits.add({ id: 'h1', name: 'Habit', userId: 'u1' } as any);
			await db.habitCompletions.add({ id: 'c1', habitId: 'h1', userId: 'u1' } as any);

			const createId = await syncQueue.enqueue({
				op: 'create',
				table: 'habits',
				recordId: 'h1',
				payload: { id: 'h1', name: 'Habit' },
				timestamp: 1
			});
			await syncQueue.enqueue({
				op: 'update',
				table: 'habits',
				recordId: 'h1',
				payload: { name: 'Renamed' },
				timestamp: 2
			});
			await syncQueue.enqueue({
				op: 'create',
				table: 'habit_completions',
				recordId: 'c1',
				payload: { habitId: 'h1', localDate: '2026-12-30' },
				timestamp: 3
			});
			// An unrelated record must survive the discard.
			const unrelated = await syncQueue.enqueue({
				op: 'create',
				table: 'habits',
				recordId: 'h2',
				payload: { id: 'h2' },
				timestamp: 4
			});

			await syncQueue.discardItem(createId);

			const left = await db.syncQueue.toArray();
			expect(left.map((i) => i.id)).toEqual([unrelated]);
			expect(await db.habits.get('h1')).toBeUndefined();
			expect(await db.habitCompletions.get('c1')).toBeUndefined();
		});
	});

	describe('getPendingInOrder', () => {
		it('returns every pending item oldest first, including ones still in backoff', async () => {
			const now = Date.now();
			const later = await syncQueue.enqueue({
				op: 'update',
				table: 'habits',
				recordId: 'h1',
				payload: {},
				timestamp: 2000
			});
			const earlier = await syncQueue.enqueue({
				op: 'create',
				table: 'habits',
				recordId: 'h1',
				payload: {},
				timestamp: 1000
			});
			await db.syncQueue.update(earlier, { nextAttemptAt: now + 600_000 });
			const failed = await syncQueue.enqueue({
				op: 'update',
				table: 'tasks',
				recordId: 't1',
				payload: {},
				timestamp: 500
			});
			await db.syncQueue.update(failed, { status: 'failed' });

			const list = await syncQueue.getPendingInOrder();
			expect(list.map((i) => i.id)).toEqual([earlier, later]);
		});
	});

	describe('markSynced', () => {
		it('marks an item as synced', async () => {
			const id = await syncQueue.enqueue({
				op: 'create',
				table: 'habits',
				recordId: 'h1',
				payload: {},
				timestamp: 1000
			});

			await syncQueue.markSynced(id);

			const item = await db.syncQueue.get(id);
			expect(item?.status).toBe('synced');
		});
	});

	describe('markFailed', () => {
		it('marks an item as failed, increments retries, sets error', async () => {
			const id = await syncQueue.enqueue({
				op: 'create',
				table: 'habits',
				recordId: 'h1',
				payload: {},
				timestamp: 1000
			});

			await syncQueue.markFailed(id, 'Network error');

			const item = await db.syncQueue.get(id);
			expect(item?.status).toBe('failed');
			expect(item?.retries).toBe(1);
			expect(item?.error).toBe('Network error');
		});

		it('increments retries on repeated failures', async () => {
			const id = await syncQueue.enqueue({
				op: 'create',
				table: 'habits',
				recordId: 'h1',
				payload: {},
				timestamp: 1000
			});

			await syncQueue.markFailed(id, 'Error 1');
			await syncQueue.markFailed(id, 'Error 2');

			const item = await db.syncQueue.get(id);
			expect(item?.retries).toBe(2);
			expect(item?.error).toBe('Error 2');
		});

		it('does nothing if item does not exist', async () => {
			await expect(syncQueue.markFailed(999, 'error')).resolves.toBeUndefined();
		});
	});

	describe('getStats', () => {
		it('returns counts of pending, synced, and failed items', async () => {
			const id1 = await syncQueue.enqueue({
				op: 'create',
				table: 'habits',
				recordId: 'h1',
				payload: {},
				timestamp: 1000
			});
			await syncQueue.enqueue({
				op: 'create',
				table: 'tasks',
				recordId: 't1',
				payload: {},
				timestamp: 2000
			});
			const id3 = await syncQueue.enqueue({
				op: 'create',
				table: 'projects',
				recordId: 'p1',
				payload: {},
				timestamp: 3000
			});

			await syncQueue.markSynced(id1);
			await syncQueue.markFailed(id3, 'error');

			const stats = await syncQueue.getStats();
			expect(stats).toEqual({ pending: 1, synced: 1, failed: 1 });
		});

		it('returns zeroes when queue is empty', async () => {
			const stats = await syncQueue.getStats();
			expect(stats).toEqual({ pending: 0, synced: 0, failed: 0 });
		});
	});

	describe('clearSynced', () => {
		it('removes all synced items from the queue', async () => {
			await syncQueue.enqueue({
				op: 'create',
				table: 'habits',
				recordId: 'h1',
				payload: {},
				timestamp: 1000
			});
			const id2 = await syncQueue.enqueue({
				op: 'create',
				table: 'tasks',
				recordId: 't1',
				payload: {},
				timestamp: 2000
			});
			await syncQueue.enqueue({
				op: 'create',
				table: 'projects',
				recordId: 'p1',
				payload: {},
				timestamp: 3000
			});

			await syncQueue.markSynced(id2);
			await syncQueue.clearSynced();

			const all = await db.syncQueue.toArray();
			expect(all).toHaveLength(2);
			expect(all.every((i) => i.status !== 'synced')).toBe(true);
		});

		it('does nothing when no synced items exist', async () => {
			await syncQueue.enqueue({
				op: 'create',
				table: 'habits',
				recordId: 'h1',
				payload: {},
				timestamp: 1000
			});

			await syncQueue.clearSynced();

			const all = await db.syncQueue.toArray();
			expect(all).toHaveLength(1);
		});
	});

	describe('requeueFailed', () => {
		it('respects maxRetries limit', async () => {
			const id1 = await syncQueue.enqueue({
				op: 'create',
				table: 'habits',
				recordId: 'h1',
				payload: {},
				timestamp: 1000
			});
			const id2 = await syncQueue.enqueue({
				op: 'create',
				table: 'tasks',
				recordId: 't1',
				payload: {},
				timestamp: 2000
			});
			const id3 = await syncQueue.enqueue({
				op: 'create',
				table: 'projects',
				recordId: 'p1',
				payload: {},
				timestamp: 3000
			});

			await syncQueue.markFailed(id1, 'err');
			await syncQueue.markFailed(id2, 'err');
			await syncQueue.markFailed(id3, 'err');

			// Manually set retries: id1 = 0, id2 = 1, id3 = 5
			await db.syncQueue.update(id1, { retries: 0 });
			await db.syncQueue.update(id2, { retries: 1 });
			await db.syncQueue.update(id3, { retries: 5 });

			await syncQueue.requeueFailed(3);

			const item1 = await db.syncQueue.get(id1);
			const item2 = await db.syncQueue.get(id2);
			const item3 = await db.syncQueue.get(id3);
			expect(item1?.status).toBe('pending'); // retries 0 < 3
			expect(item2?.status).toBe('pending'); // retries 1 < 3
			expect(item3?.status).toBe('failed'); // retries 5 >= 3, stays failed
		});

		it('resets failed items back to pending', async () => {
			const id1 = await syncQueue.enqueue({
				op: 'create',
				table: 'habits',
				recordId: 'h1',
				payload: {},
				timestamp: 1000
			});
			const id2 = await syncQueue.enqueue({
				op: 'create',
				table: 'tasks',
				recordId: 't1',
				payload: {},
				timestamp: 2000
			});

			await syncQueue.markFailed(id1, 'error');
			await syncQueue.markFailed(id2, 'error');
			await syncQueue.requeueFailed();

			const item1 = await db.syncQueue.get(id1);
			const item2 = await db.syncQueue.get(id2);
			expect(item1?.status).toBe('pending');
			expect(item1?.retries).toBe(1);
			expect(item2?.status).toBe('pending');
			expect(item2?.retries).toBe(1);
		});

		it('does not affect non-failed items', async () => {
			const id1 = await syncQueue.enqueue({
				op: 'create',
				table: 'habits',
				recordId: 'h1',
				payload: {},
				timestamp: 1000
			});
			const id2 = await syncQueue.enqueue({
				op: 'create',
				table: 'tasks',
				recordId: 't1',
				payload: {},
				timestamp: 2000
			});

			await syncQueue.markFailed(id1, 'error');
			await syncQueue.markSynced(id2);
			await syncQueue.requeueFailed();

			const item2 = await db.syncQueue.get(id2);
			expect(item2?.status).toBe('synced');
		});

		it('does nothing when no failed items exist', async () => {
			await syncQueue.enqueue({
				op: 'create',
				table: 'habits',
				recordId: 'h1',
				payload: {},
				timestamp: 1000
			});

			await syncQueue.requeueFailed();

			const all = await db.syncQueue.toArray();
			expect(all).toHaveLength(1);
		});
	});

	describe('backoff and retry policy', () => {
		it('doubles the delay per attempt and caps at one hour', () => {
			expect(retryDelayMs(1)).toBe(60_000);
			expect(retryDelayMs(2)).toBe(120_000);
			expect(retryDelayMs(5)).toBe(960_000);
			expect(retryDelayMs(20)).toBe(RETRY_MAX_MS);
			expect(RETRY_MAX_MS).toBe(60 * 60 * 1000);
		});

		it('keeps a transient failure pending with a future nextAttemptAt', async () => {
			const id = await syncQueue.enqueue({
				op: 'update',
				table: 'tasks',
				recordId: 't1',
				payload: {},
				timestamp: 1000
			});
			const now = 1_000_000;
			const next = await syncQueue.scheduleRetry(id, '503', now);
			expect(next).toBe(now + 60_000);

			const item = await db.syncQueue.get(id);
			expect(item?.status).toBe('pending');
			expect(item?.retries).toBe(1);
			expect(item?.nextAttemptAt).toBe(now + 60_000);
			// not due yet
			expect(await syncQueue.getPending(now)).toHaveLength(0);
			expect(await syncQueue.getPending(now + 60_000)).toHaveLength(1);
		});

		it('survives a one-hour outage: the item is still queued and never dropped', async () => {
			const id = await syncQueue.enqueue({
				op: 'create',
				table: 'habits',
				recordId: 'h1',
				payload: {},
				timestamp: 1000
			});
			let now = 10_000_000;
			// One attempt every 30 s for an hour = 120 failed attempts.
			for (let attempt = 0; attempt < 120; attempt++) {
				await syncQueue.scheduleRetry(id, 'network error', now);
				now += 30_000;
			}
			const item = await db.syncQueue.get(id);
			expect(item?.status).toBe('pending');
			expect(item?.retries).toBe(120);
			expect(item?.nextAttemptAt).toBeLessThanOrEqual(now + RETRY_MAX_MS);
			// still deliverable once its (capped, one hour) backoff window passes
			expect(await syncQueue.getPending(now + RETRY_MAX_MS)).toHaveLength(1);
		});

		it('marks a permanent failure and can retry or discard it', async () => {
			const id = await syncQueue.enqueue({
				op: 'update',
				table: 'tasks',
				recordId: 't1',
				payload: {},
				timestamp: 1000
			});
			await syncQueue.markFailed(id, '400 validation');
			let item = await db.syncQueue.get(id);
			expect(item?.status).toBe('failed');
			expect(item?.permanent).toBe(true);
			expect(await syncQueue.getPending(Number.MAX_SAFE_INTEGER)).toHaveLength(0);

			await syncQueue.retryItem(id);
			item = await db.syncQueue.get(id);
			expect(item?.status).toBe('pending');
			expect(item?.permanent).toBe(false);
			expect(item?.retries).toBe(0);

			await syncQueue.discardItem(id);
			expect(await db.syncQueue.get(id)).toBeUndefined();
		});

		it('keeps the classified failure kind on the item', async () => {
			const id = await syncQueue.enqueue({
				op: 'create',
				table: 'habit_completions',
				recordId: 'c1',
				payload: {},
				timestamp: 1000
			});
			await syncQueue.markFailed(id, 'Failed to create record.', 'missing_relation');
			let item = await db.syncQueue.get(id);
			expect(item?.errorKind).toBe('missing_relation');

			await syncQueue.retryItem(id);
			item = await db.syncQueue.get(id);
			expect(item?.errorKind).toBeUndefined();
		});

		it('discarding a create removes the local row that only exists on this device', async () => {
			await db.habitCompletions.add({
				id: 'comp1',
				habitId: 'h1',
				localDate: '2026-12-29',
				count: 1
			} as any);
			const id = await syncQueue.enqueue({
				op: 'create',
				table: 'habit_completions',
				recordId: 'comp1',
				payload: { id: 'comp1' },
				timestamp: 1000
			});
			await syncQueue.markFailed(id, 'Failed to create record.', 'not_allowed');

			await syncQueue.discardItem(id);

			expect(await db.syncQueue.get(id)).toBeUndefined();
			expect(await db.habitCompletions.get('comp1')).toBeUndefined();
		});

		it('discarding an update leaves the local row alone', async () => {
			await db.habits.add({ id: 'h1', name: 'Read' } as any);
			const id = await syncQueue.enqueue({
				op: 'update',
				table: 'habits',
				recordId: 'h1',
				payload: { name: 'Read' },
				timestamp: 1000
			});
			await syncQueue.markFailed(id, 'Failed to update record.');

			await syncQueue.discardItem(id);

			expect(await db.syncQueue.get(id)).toBeUndefined();
			expect(await db.habits.get('h1')).toBeDefined();
		});

		it('puts items left in syncing back to pending at startup', async () => {
			const id = await syncQueue.enqueue({
				op: 'create',
				table: 'habits',
				recordId: 'h1',
				payload: {},
				timestamp: 1000
			});
			await db.syncQueue.update(id, { status: 'syncing', nextAttemptAt: 9_999_999_999 });

			const reset = await syncQueue.resetSyncing();

			expect(reset).toBe(1);
			const item = await db.syncQueue.get(id);
			expect(item?.status).toBe('pending');
			expect(item?.nextAttemptAt).toBe(0);
			expect(await syncQueue.getPending()).toHaveLength(1);
		});
	});
});

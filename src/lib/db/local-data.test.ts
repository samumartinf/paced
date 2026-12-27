import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('$app/environment', () => ({ browser: true }));

import { db } from './schema';
import { syncQueue } from './sync-queue';
import { clearLocalUserData, countUnsyncedChanges } from './local-data';

const localStore: Record<string, string> = {};
const removed: string[] = [];
vi.stubGlobal('localStorage', {
	getItem: (k: string) => (k in localStore ? localStore[k] : null),
	setItem: (k: string, v: string) => {
		localStore[k] = v;
	},
	removeItem: (k: string) => {
		removed.push(k);
		delete localStore[k];
	},
	key: (i: number) => Object.keys(localStore)[i] ?? null,
	get length() {
		return Object.keys(localStore).length;
	}
});

const deletedCaches: string[] = [];
vi.stubGlobal('caches', {
	keys: async () => ['cache-old-user', 'cache-abc'],
	delete: async (key: string) => {
		deletedCaches.push(key);
		return true;
	}
});

describe('local user data', () => {
	beforeEach(async () => {
		await db.tasks.clear();
		await db.habits.clear();
		await db.syncQueue.clear();
		await db.syncMeta.clear();
		removed.length = 0;
		deletedCaches.length = 0;
		for (const k of Object.keys(localStore)) delete localStore[k];
	});

	it('counts queued, failed and syncing changes but not synced ones', async () => {
		await syncQueue.enqueue({
			op: 'create',
			table: 'tasks',
			recordId: 't1',
			payload: {},
			timestamp: 1
		});
		const id2 = await syncQueue.enqueue({
			op: 'update',
			table: 'tasks',
			recordId: 't2',
			payload: {},
			timestamp: 2
		});
		await syncQueue.markFailed(id2, '400');
		const id3 = await syncQueue.enqueue({
			op: 'update',
			table: 'tasks',
			recordId: 't3',
			payload: {},
			timestamp: 3
		});
		await syncQueue.markSynced(id3);

		expect(await countUnsyncedChanges()).toBe(2);
	});

	it('wipes Dexie, caches and personal localStorage keys but keeps device prefs', async () => {
		await db.tasks.put({ id: 't1', title: 'Private task' } as never);
		await db.habits.put({ id: 'h1', name: 'Private habit' } as never);
		await syncQueue.enqueue({
			op: 'create',
			table: 'tasks',
			recordId: 't1',
			payload: {},
			timestamp: 1
		});
		await db.syncMeta.put({ key: 'last_sync_token:tasks', value: '2026-01-01 00:00:00.000Z' });
		localStore['paced_onboarding_complete'] = 'u1';
		localStore['paced_tip_completed_tasks'] = '30';
		localStore['theme'] = 'dark';

		await clearLocalUserData();

		expect(await db.tasks.count()).toBe(0);
		expect(await db.habits.count()).toBe(0);
		expect(await db.syncQueue.count()).toBe(0);
		expect(await db.syncMeta.count()).toBe(0);
		expect(deletedCaches.sort()).toEqual(['cache-abc', 'cache-old-user']);
		expect(localStore['paced_onboarding_complete']).toBeUndefined();
		expect(localStore['paced_tip_completed_tasks']).toBeUndefined();
		expect(localStore['theme']).toBe('dark');
	});
});

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { pb } from '$lib/pocketbase';

// Client-generated PocketBase ids: 15 chars of [a-z0-9].
const TEST_UUID_LOCAL1 = 'aaaaaaaaaaaaaaa';
const TEST_UUID_LOCAL2 = 'bbbbbbbbbbbbbbb';
const HABIT_SERVER_ID = 'server_1';
const COMPLETION_SERVER_ID = 'server_2';

const {
	mockDb,
	mockPb,
	mockGetUser,
	habitsStore,
	completionsStore,
	syncQueueStore,
	syncMetaStore,
	pbServerHabits,
	pbServerCompletions,
	pbServerDeletions,
	pbState,
	resetAllStores
} = vi.hoisted(() => {
	const habits = new Map<string, any>();
	const completions = new Map<string, any>();
	const syncQueue = new Map<number, any>();
	const syncMeta = new Map<string, any>();

	const pbHabits = new Map<string, any>();
	const pbCompletions = new Map<string, any>();
	const pbDeletions = new Map<string, any>();

	let pbOnline = true;
	let pbServerIdCounter = 0;
	let syncQueueAutoId = 0;

	function makeTable(store: Map<string, any>) {
		return {
			add: vi.fn((r: any) => {
				store.set(r.id, { ...r });
				return Promise.resolve(r.id);
			}),
			put: vi.fn((r: any) => {
				store.set(r.id, { ...r });
				return Promise.resolve();
			}),
			update: vi.fn((id: any, changes: any) => {
				const e = store.get(id);
				if (e) {
					store.set(id, { ...e, ...changes });
					return Promise.resolve(1);
				}
				return Promise.resolve(0);
			}),
			get: vi.fn((id: any) => Promise.resolve(store.get(id) || undefined)),
			delete: vi.fn((id: any) => {
				store.delete(id);
				return Promise.resolve();
			}),
			toArray: vi.fn(() => Promise.resolve(Array.from(store.values()))),
			where: vi.fn((field: string) => ({
				equals: vi.fn((val: any) => ({
					toArray: vi.fn(() =>
						Promise.resolve(Array.from(store.values()).filter((r: any) => r[field] === val))
					),
					modify: vi.fn((changes: any) => {
						for (const [k, r] of store) {
							if ((r as any)[field] === val) {
								store.set(k, {
									...(r as any),
									...(typeof changes === 'function' ? changes(r) : changes)
								});
							}
						}
						return Promise.resolve();
					})
				}))
			})),
			bulkPut: vi.fn((records: any[]) => {
				for (const r of records) store.set(r.id, { ...r });
				return Promise.resolve();
			}),
			bulkDelete: vi.fn((ids: any[]) => {
				for (const id of ids) store.delete(id);
				return Promise.resolve();
			})
		};
	}

	function makeQueueTable() {
		return {
			add: vi.fn((r: any) => {
				const id = ++syncQueueAutoId;
				syncQueue.set(id, { ...r, id });
				return Promise.resolve(id);
			}),
			update: vi.fn((id: number, changes: any) => {
				const e = syncQueue.get(id);
				if (e) {
					syncQueue.set(id, { ...e, ...changes });
					return Promise.resolve(1);
				}
				return Promise.resolve(0);
			}),
			get: vi.fn((id: number) => Promise.resolve(syncQueue.get(id) || undefined)),
			delete: vi.fn((id: number) => {
				syncQueue.delete(id);
				return Promise.resolve();
			}),
			toArray: vi.fn(() => Promise.resolve(Array.from(syncQueue.values()))),
			where: vi.fn((field: string) => ({
				equals: vi.fn((val: any) => ({
					toArray: vi.fn(() =>
						Promise.resolve(Array.from(syncQueue.values()).filter((r: any) => r[field] === val))
					)
				}))
			})),
			bulkDelete: vi.fn((ids: number[]) => {
				for (const id of ids) syncQueue.delete(id);
				return Promise.resolve();
			})
		};
	}

	const tables = { habits, completions, syncQueue, syncMeta };

	return {
		mockDb: {
			transaction: vi.fn((_mode: string, _tables: any[], fn: () => void) => fn()),
			habits: makeTable(habits),
			tasks: makeTable(new Map()),
			projects: makeTable(new Map()),
			habitCompletions: makeTable(completions),
			syncQueue: makeQueueTable(),
			syncMeta: {
				get: vi.fn((key: string) => Promise.resolve(syncMeta.get(key) || undefined)),
				put: vi.fn((e: any) => {
					syncMeta.set(e.key, e);
					return Promise.resolve();
				})
			},
			delete: vi.fn(async () => {
				habits.clear();
				completions.clear();
				syncQueue.clear();
				syncMeta.clear();
			}),
			open: vi.fn(async () => {})
		},
		mockPb: {
			collection: vi.fn(),
			authStore: { record: { id: 'u1' } }
		},
		mockGetUser: vi.fn().mockReturnValue({ id: 'u1' }),
		habitsStore: habits,
		completionsStore: completions,
		syncQueueStore: syncQueue,
		syncMetaStore: syncMeta,
		pbServerHabits: pbHabits,
		pbServerCompletions: pbCompletions,
		pbServerDeletions: pbDeletions,
		pbState: {
			setOnline(v: boolean) {
				pbOnline = v;
			},
			getOnline: () => pbOnline
		},
		resetAllStores() {
			habits.clear();
			completions.clear();
			syncQueue.clear();
			syncMeta.clear();
			pbHabits.clear();
			pbCompletions.clear();
			pbDeletions.clear();
			pbOnline = true;
			pbServerIdCounter = 0;
			syncQueueAutoId = 0;
			mockGetUser.mockReturnValue({ id: 'u1' });
			mockPb.authStore.record = { id: 'u1' };
		}
	};
});

const { mockGenerateId } = vi.hoisted(() => ({ mockGenerateId: vi.fn() }));

vi.mock('$lib/utils/record-id', async (importOriginal) => {
	const actual = await importOriginal<typeof import('$lib/utils/record-id')>();
	return { ...actual, generateRecordId: mockGenerateId };
});
vi.mock('$lib/db/schema', () => ({ db: mockDb }));
vi.mock('$lib/pocketbase', () => ({ pb: mockPb }));
vi.mock('$lib/stores/auth-pocketbase.svelte', () => ({ getUser: mockGetUser }));
vi.mock('$lib/utils/date-utils', () => ({ getLocalDateString: vi.fn(() => '2024-01-15') }));
// These scenarios drive the engine by hand (new SyncEngine() per test), so the
// write-time drain trigger is a no-op here.
vi.mock('$lib/db/sync-trigger', () => ({
	triggerDrain: vi.fn().mockResolvedValue(undefined),
	registerDrain: vi.fn()
}));

const { dataLayer } = await import('./data-layer');
const { SyncEngine } = await import('./sync-engine');
const { bootstrap } = await import('./bootstrap');

const HABIT_INPUT = {
	name: 'Read',
	userId: 'u1',
	icon: '📚',
	color: 'blue',
	dailyCompletionGoal: 1,
	weeklyCompletionGoal: 5,
	description: '',
	isInverse: false,
	archived: false
};

function makePbCollection(name: string) {
	const serverStores: Record<string, Map<string, any>> = {
		habits: pbServerHabits,
		tasks: new Map(),
		projects: new Map(),
		habit_completions: pbServerCompletions,
		deletions: pbServerDeletions
	};
	const store = serverStores[name] || new Map();
	let serverIdCounter = 1;
	let lastCounter = 0;

	const mockImpl = {
		create: vi.fn(async (data: any) => {
			if (!pbState.getOnline()) throw new Error('Network error');
			// PocketBase uses the id sent by the client when there is one.
			const id = data?.id ?? `server_${++lastCounter}`;
			serverIdCounter = lastCounter;
			const record = {
				id,
				...data,
				updatedAt: new Date(Date.now() + 100000).toISOString()
			};
			store.set(id, record);
			return record;
		}),
		update: vi.fn(async (id: string, data: any) => {
			if (!pbState.getOnline()) throw new Error('Network error');
			const existing = store.get(id);
			if (!existing) throw new Error('Not found');
			const updated = {
				...existing,
				...data,
				updatedAt: new Date(Date.now() + 200000).toISOString()
			};
			store.set(id, updated);
			return updated;
		}),
		delete: vi.fn(async (id: string) => {
			if (!pbState.getOnline()) throw new Error('Network error');
			store.delete(id);
		}),
		getFullList: vi.fn(async (options?: any) => {
			if (!pbState.getOnline()) throw new Error('Network error');
			const all = Array.from(store.values());
			if (options?.filter) {
				const m = options.filter.match(/^(\w+)\s*>\s*"(.+)"$/);
				if (m) return all.filter((r: any) => r[m[1]] > m[2]);
			}
			return all;
		}),
		getList: vi.fn()
	};
	lastCounter = 0;
	return mockImpl;
}

describe('Offline E2E simulation', () => {
	let engine: InstanceType<typeof SyncEngine>;

	beforeEach(() => {
		resetAllStores();
		const seq = [TEST_UUID_LOCAL1, TEST_UUID_LOCAL2];
		let n = 0;
		mockGenerateId.mockReset().mockImplementation(() => {
			if (n < seq.length) return seq[n++];
			// any further id: deterministic 15-char value
			n++;
			return `c${String(n).padStart(14, '0')}`;
		});
		engine = new SyncEngine();
	});

	describe('Scenario 1: Offline create → reconnect → drain', () => {
		it('creates habit and completion offline, then syncs when back online', async () => {
			pbState.setOnline(false);
			(pb.collection as any).mockImplementation((name: string) => makePbCollection(name));

			const habit = await dataLayer.createHabit(HABIT_INPUT);
			expect(habit._synced).toBe(false);
			expect(habit.id).toBe(TEST_UUID_LOCAL1);

			const completion = await dataLayer.completeHabit(TEST_UUID_LOCAL1, '2024-01-15', 'u1');
			expect(completion._synced).toBe(false);
			expect(completion.id).toBe(TEST_UUID_LOCAL2);
			expect(completion.habitId).toBe(TEST_UUID_LOCAL1);

			const dexieHabit = habitsStore.get(TEST_UUID_LOCAL1);
			expect(dexieHabit).toBeDefined();
			expect(dexieHabit._synced).toBe(false);
			expect(dexieHabit.name).toBe('Read');

			const dexieCompletion = completionsStore.get(TEST_UUID_LOCAL2);
			expect(dexieCompletion).toBeDefined();
			expect(dexieCompletion._synced).toBe(false);
			expect(dexieCompletion.count).toBe(1);

			const pending = Array.from(syncQueueStore.values()).filter(
				(i: any) => i.status === 'pending'
			);
			expect(pending).toHaveLength(2);
			expect(pending[0].table).toBe('habits');
			expect(pending[0].op).toBe('create');
			expect(pending[1].table).toBe('habit_completions');
			expect(pending[1].op).toBe('create');

			pbState.setOnline(true);

			const mockCreate = vi.fn(async (data: any) => {
				const id = data?.id ?? `server_${Date.now()}`;
				const record = { id, ...data, updatedAt: new Date().toISOString() };
				pbServerHabits.set(id, record);
				return record;
			});
			const mockCompCreate = vi.fn(async (data: any) => {
				const id = data?.id ?? `server_${Date.now() + 1}`;
				const record = { id, ...data, updatedAt: new Date().toISOString() };
				pbServerCompletions.set(id, record);
				return record;
			});

			vi.mocked(pb.collection).mockImplementation((name: string) => {
				if (name === 'habits') {
					return {
						create: mockCreate,
						update: vi.fn(),
						delete: vi.fn(),
						getFullList: vi.fn().mockResolvedValue(Array.from(pbServerHabits.values())),
						getList: vi.fn()
					} as any;
				}
				if (name === 'habit_completions') {
					return {
						create: mockCompCreate,
						update: vi.fn(),
						delete: vi.fn(),
						getFullList: vi.fn().mockResolvedValue(Array.from(pbServerCompletions.values())),
						getList: vi.fn()
					} as any;
				}
				return {
					create: vi.fn(),
					update: vi.fn(),
					delete: vi.fn(),
					getFullList: vi.fn().mockResolvedValue([]),
					getList: vi.fn()
				} as any;
			});

			await engine.sync();

			expect(vi.mocked(pb.collection)).toHaveBeenCalledWith('habits');
			expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({ name: 'Read' }));

			const syncedHabit = Array.from(habitsStore.values()).find((h: any) => h.name === 'Read');
			expect(syncedHabit).toBeDefined();
			expect(syncedHabit._synced).toBe(true);
			// Client id is the record id: no remap.
			expect(syncedHabit.id).toBe(TEST_UUID_LOCAL1);

			const syncedCompletion = Array.from(completionsStore.values()).find(
				(c: any) => c.count === 1
			);
			expect(syncedCompletion).toBeDefined();
			expect(syncedCompletion._synced).toBe(true);
			expect(syncedCompletion.id).toBe(TEST_UUID_LOCAL2);
			expect(syncedCompletion.habitId).toBe(syncedHabit.id);

			const remainingPending = Array.from(syncQueueStore.values()).filter(
				(i: any) => i.status === 'pending' || i.status === 'synced'
			);
			expect(remainingPending).toHaveLength(0);
		});
	});

	describe('Scenario 2: Offline edit + newer server edit → LWW', () => {
		it('preserves dirty local edit against newer remote, then pushes on reconnect', async () => {
			(pb.collection as any).mockImplementation((name: string) => makePbCollection(name));
			pbState.setOnline(true);

			const habit = await dataLayer.createHabit(HABIT_INPUT);
			await engine.sync();
			expect(habitsStore.get(habit.id)._synced).toBe(true);
			const serverId = habit.id;

			syncMetaStore.set('last_sync_token', {
				key: 'last_sync_token',
				value: '2024-01-01T00:00:00.000Z'
			});

			pbState.setOnline(false);

			const updated = await dataLayer.updateHabit(serverId, { name: 'Updated Read' });
			expect(updated._synced).toBe(false);
			expect(updated.name).toBe('Updated Read');

			const localRecord = habitsStore.get(serverId);
			expect(localRecord._synced).toBe(false);
			expect(localRecord.name).toBe('Updated Read');

			const pending = Array.from(syncQueueStore.values()).filter(
				(i: any) => i.status === 'pending'
			);
			expect(pending).toHaveLength(1);
			expect(pending[0].op).toBe('update');
			expect(pending[0].recordId).toBe(serverId);

			pbState.setOnline(true);

			const remoteData = {
				id: serverId,
				name: 'Original',
				userId: 'u1',
				icon: '📚',
				color: 'blue',
				dailyCompletionGoal: 1,
				weeklyCompletionGoal: 5,
				description: '',
				isInverse: false,
				archived: false,
				updatedAt: '2099-06-01T00:00:00.000Z'
			};
			pbServerHabits.set(serverId, remoteData);

			vi.mocked(pb.collection).mockImplementation((name: string) => {
				if (name === 'habits') {
					return {
						create: vi.fn(),
						update: vi.fn(async (id: string, data: any) => {
							const existing = pbServerHabits.get(id);
							if (!existing) throw new Error('Not found');
							const updatedRecord = {
								...existing,
								...data,
								updatedAt: new Date().toISOString()
							};
							pbServerHabits.set(id, updatedRecord);
							return updatedRecord;
						}),
						delete: vi.fn(),
						getFullList: vi.fn().mockResolvedValue(Array.from(pbServerHabits.values())),
						getList: vi.fn()
					} as any;
				}
				return {
					create: vi.fn(),
					update: vi.fn(),
					delete: vi.fn(),
					getFullList: vi.fn().mockResolvedValue([]),
					getList: vi.fn()
				} as any;
			});

			await engine.pullChanges();

			const afterPull = habitsStore.get(serverId);
			expect(afterPull._synced).toBe(false);
			expect(afterPull.name).toBe('Updated Read');

			await engine.drainOutbox();

			const afterDrain = habitsStore.get(serverId);
			expect(afterDrain._synced).toBe(true);
			expect(afterDrain.name).toBe('Updated Read');

			const pbRecord = pbServerHabits.get(serverId);
			expect(pbRecord.name).toBe('Updated Read');

			const finalPending = Array.from(syncQueueStore.values()).filter(
				(i: any) => i.status === 'pending' || i.status === 'synced'
			);
			expect(finalPending).toHaveLength(0);
		});
	});

	describe('Scenario 3: Remote delete while offline → tombstone', () => {
		it('deletes local habit when tombstone is pulled from server', async () => {
			(pb.collection as any).mockImplementation((name: string) => makePbCollection(name));
			pbState.setOnline(true);

			const habit = await dataLayer.createHabit(HABIT_INPUT);
			await engine.sync();
			expect(habitsStore.get(habit.id)._synced).toBe(true);
			const serverId = habit.id;

			syncMetaStore.set('last_sync_token', {
				key: 'last_sync_token',
				value: '2024-01-01T00:00:00.000Z'
			});

			pbState.setOnline(false);

			pbServerDeletions.set('t1', {
				id: 't1',
				recordId: serverId,
				table: 'habits',
				userId: 'u1',
				created: new Date(Date.now() + 50000).toISOString()
			});

			pbState.setOnline(true);

			vi.mocked(pb.collection).mockImplementation((name: string) => {
				if (name === 'deletions') {
					return {
						getFullList: vi.fn().mockResolvedValue(Array.from(pbServerDeletions.values())),
						create: vi.fn(),
						update: vi.fn(),
						delete: vi.fn(),
						getList: vi.fn()
					} as any;
				}
				if (name === 'habits') {
					return {
						getFullList: vi.fn().mockResolvedValue([]),
						create: vi.fn(),
						update: vi.fn(),
						delete: vi.fn(),
						getList: vi.fn()
					} as any;
				}
				return {
					create: vi.fn(),
					update: vi.fn(),
					delete: vi.fn(),
					getFullList: vi.fn().mockResolvedValue([]),
					getList: vi.fn()
				} as any;
			});

			await engine.pullChanges();

			const dexieHabit = habitsStore.get(serverId);
			expect(dexieHabit).toBeUndefined();

			const allHabits = Array.from(habitsStore.values());
			expect(allHabits).toHaveLength(0);
		});
	});

	describe('Scenario 4: Account switch wipes local data', () => {
		it('wipes user A data and re-bootstraps with user B', async () => {
			const userAHabits = [
				{
					id: 'h_u1',
					userId: 'u1',
					name: 'UserA Habit',
					icon: '📚',
					color: 'blue',
					dailyCompletionGoal: 1,
					weeklyCompletionGoal: 5,
					description: '',
					isInverse: false,
					archived: false,
					updatedAt: '2024-06-01T00:00:00.000Z'
				}
			];
			const userBHabits = [
				{
					id: 'h_u2',
					userId: 'u2',
					name: 'UserB Habit',
					icon: '💪',
					color: 'green',
					dailyCompletionGoal: 1,
					weeklyCompletionGoal: 3,
					description: '',
					isInverse: false,
					archived: false,
					updatedAt: '2024-06-01T00:00:00.000Z'
				}
			];

			mockGetUser.mockReturnValue({ id: 'u1' });

			vi.mocked(pb.collection).mockImplementation((name: string) => {
				if (name === 'habits') {
					return {
						getFullList: vi.fn().mockResolvedValue(userAHabits),
						create: vi.fn(),
						update: vi.fn(),
						delete: vi.fn(),
						getList: vi.fn()
					} as any;
				}
				return {
					getFullList: vi.fn().mockResolvedValue([]),
					create: vi.fn(),
					update: vi.fn(),
					delete: vi.fn(),
					getList: vi.fn()
				} as any;
			});

			await bootstrap();

			const userAData = Array.from(habitsStore.values());
			expect(userAData).toHaveLength(1);
			expect(userAData[0].name).toBe('UserA Habit');
			expect(userAData[0].userId).toBe('u1');

			await mockDb.delete();

			mockGetUser.mockReturnValue({ id: 'u2' });
			mockPb.authStore.record = { id: 'u2' };

			vi.mocked(pb.collection).mockImplementation((name: string) => {
				if (name === 'habits') {
					return {
						getFullList: vi.fn().mockResolvedValue(userBHabits),
						create: vi.fn(),
						update: vi.fn(),
						delete: vi.fn(),
						getList: vi.fn()
					} as any;
				}
				return {
					getFullList: vi.fn().mockResolvedValue([]),
					create: vi.fn(),
					update: vi.fn(),
					delete: vi.fn(),
					getList: vi.fn()
				} as any;
			});

			await bootstrap();

			const userBData = Array.from(habitsStore.values());
			expect(userBData).toHaveLength(1);
			expect(userBData[0].name).toBe('UserB Habit');
			expect(userBData[0].userId).toBe('u2');

			const hasUserA = Array.from(habitsStore.values()).some((h: any) => h.userId === 'u1');
			expect(hasUserA).toBe(false);
		});
	});
});

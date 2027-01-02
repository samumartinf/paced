import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ClientResponseError } from 'pocketbase';
import { pb } from '$lib/pocketbase';

const TABLE_NAMES = ['habits', 'tasks', 'projects', 'habit_completions'];

const { mockSyncQueue } = vi.hoisted(() => ({
	mockSyncQueue: {
		enqueue: vi.fn(),
		getPending: vi.fn(),
		getPendingInOrder: vi.fn(),
		get: vi.fn(),
		markSynced: vi.fn(),
		markFailed: vi.fn(),
		scheduleRetry: vi.fn(),
		retryItem: vi.fn(),
		discardItem: vi.fn(),
		resetSyncing: vi.fn().mockResolvedValue(0),
		getStats: vi.fn(),
		clearSynced: vi.fn(),
		requeueFailed: vi.fn(),
		wakeWaiting: vi.fn().mockResolvedValue(0)
	}
}));

const { mockDb } = vi.hoisted(() => {
	const makeTable = () => ({
		update: vi.fn(),
		put: vi.fn(),
		get: vi.fn(),
		delete: vi.fn(),
		where: vi.fn(() => ({ equals: vi.fn(() => ({ delete: vi.fn() })) }))
	});

	return {
		mockDb: {
			habits: makeTable(),
			tasks: makeTable(),
			projects: makeTable(),
			habitCompletions: makeTable(),
			syncQueue: {
				add: vi.fn(),
				get: vi.fn(),
				update: vi.fn(),
				where: vi.fn(),
				toArray: vi.fn(),
				bulkDelete: vi.fn()
			},
			syncMeta: {
				get: vi.fn(),
				put: vi.fn()
			}
		}
	};
});

vi.mock('$lib/db/sync-queue', () => ({ syncQueue: mockSyncQueue }));
vi.mock('$lib/db/data-layer', () => ({ replaceLocalId: vi.fn() }));
vi.mock('$lib/db/schema', () => ({ db: mockDb }));

const { SyncEngine } = await import('./sync-engine');
const { replaceLocalId } = await import('$lib/db/data-layer');

describe('SyncEngine', () => {
	let engine: InstanceType<typeof SyncEngine>;

	beforeEach(() => {
		vi.clearAllMocks();
		engine = new SyncEngine();
	});

	afterEach(() => {
		engine.stop();
	});

	describe('drainOutbox', () => {
		it('resets items stuck in syncing before draining (mid-sync crash)', async () => {
			mockSyncQueue.getPendingInOrder.mockResolvedValue([]);

			await engine.drainOutbox();

			expect(mockSyncQueue.resetSyncing).toHaveBeenCalledOnce();
			// Transient failures are no longer capped at 5 retries.
			expect(mockSyncQueue.requeueFailed).not.toHaveBeenCalled();
		});

		it('processes all pending items in order', async () => {
			const items = [
				{
					id: 1,
					op: 'create',
					table: 'habits',
					recordId: 'h1',
					payload: { name: 'Habit 1' },
					timestamp: 1000,
					retries: 0,
					status: 'pending'
				},
				{
					id: 2,
					op: 'update',
					table: 'tasks',
					recordId: 't1',
					payload: { title: 'Updated' },
					timestamp: 2000,
					retries: 0,
					status: 'pending'
				},
				{
					id: 3,
					op: 'delete',
					table: 'projects',
					recordId: 'p1',
					payload: { id: 'p1' },
					timestamp: 3000,
					retries: 0,
					status: 'pending'
				}
			];
			mockSyncQueue.getPendingInOrder.mockResolvedValue(items);

			const mockCreate = vi.fn().mockResolvedValue({ id: 'h1' });
			const mockUpdate = vi.fn().mockResolvedValue({});
			const mockDelete = vi.fn().mockResolvedValue(undefined);
			vi.mocked(pb.collection).mockImplementation(
				(name: string) =>
					({
						create: mockCreate,
						update: mockUpdate,
						delete: mockDelete,
						getFullList: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			await engine.drainOutbox();

			expect(mockCreate).toHaveBeenCalledWith(items[0].payload);
			expect(mockUpdate).toHaveBeenCalledWith('t1', items[1].payload);
			expect(mockDelete).toHaveBeenCalledWith('p1');
			expect(mockSyncQueue.markSynced).toHaveBeenCalledWith(1);
			expect(mockSyncQueue.markSynced).toHaveBeenCalledWith(2);
			expect(mockSyncQueue.markSynced).toHaveBeenCalledWith(3);
		});

		it('increments a habit completion through the atomic endpoint', async () => {
			const item = {
				id: 7,
				op: 'increment',
				table: 'habit_completions',
				recordId: 'c1',
				payload: { habitId: 'h1', localDate: '2026-12-27' },
				timestamp: 1000,
				retries: 0,
				status: 'pending'
			};
			mockSyncQueue.getPendingInOrder.mockResolvedValue([item]);
			mockSyncQueue.get.mockResolvedValue(item);
			const serverRecord = {
				id: 'c1',
				habitId: 'h1',
				userId: 'u1',
				localDate: '2026-12-27 00:00:00.000Z',
				completionCount: 2,
				completedAt: '2026-12-27 09:00:00.000Z'
			};
			const sendSpy = vi.mocked(pb.send);
			sendSpy.mockResolvedValue(serverRecord as any);

			await engine.drainOutbox();

			expect(sendSpy).toHaveBeenCalledWith('/api/paced/habits/h1/complete', {
				method: 'POST',
				body: { localDate: '2026-12-27' }
			});
			expect(mockDb.habitCompletions.put).toHaveBeenCalledWith(
				expect.objectContaining({ id: 'c1', count: 2 })
			);
			expect(mockSyncQueue.markSynced).toHaveBeenCalledWith(7);
		});

		it('sends the tick opId so a retried increment is idempotent (SYNC-9)', async () => {
			const item = {
				id: 9,
				op: 'increment',
				table: 'habit_completions',
				recordId: 'c1',
				payload: { habitId: 'h1', localDate: '2026-12-27', opId: 'op-abc' },
				timestamp: 1000,
				retries: 0,
				status: 'pending'
			};
			mockSyncQueue.getPendingInOrder.mockResolvedValue([item]);
			mockSyncQueue.get.mockResolvedValue(item);
			const sendSpy = vi.mocked(pb.send);
			sendSpy.mockClear();
			sendSpy.mockResolvedValue({
				id: 'c1',
				habitId: 'h1',
				userId: 'u1',
				localDate: '2026-12-27 00:00:00.000Z',
				completionCount: 1
			} as any);

			await engine.drainOutbox();

			expect(sendSpy).toHaveBeenCalledWith('/api/paced/habits/h1/complete', {
				method: 'POST',
				body: { localDate: '2026-12-27', opId: 'op-abc' }
			});
		});

		it('a tick from an older queue item (no opId) still posts just the date', async () => {
			const item = {
				id: 10,
				op: 'increment',
				table: 'habit_completions',
				recordId: 'c1',
				payload: { habitId: 'h1', localDate: '2026-12-27' },
				timestamp: 1000,
				retries: 0,
				status: 'pending'
			};
			mockSyncQueue.getPendingInOrder.mockResolvedValue([item]);
			mockSyncQueue.get.mockResolvedValue(item);
			const sendSpy = vi.mocked(pb.send);
			sendSpy.mockClear();
			sendSpy.mockResolvedValue({
				id: 'c1',
				habitId: 'h1',
				userId: 'u1',
				localDate: '2026-12-27 00:00:00.000Z',
				completionCount: 1
			} as any);

			await engine.drainOutbox();

			expect(sendSpy).toHaveBeenCalledWith('/api/paced/habits/h1/complete', {
				method: 'POST',
				body: { localDate: '2026-12-27' }
			});
		});

		it('a completion created offline gets its server id when incremented', async () => {
			const item = {
				id: 8,
				op: 'increment',
				table: 'habit_completions',
				recordId: 'local-uuid',
				payload: { habitId: 'h1', localDate: '2026-12-27' },
				timestamp: 1000,
				retries: 0,
				status: 'pending'
			};
			mockSyncQueue.getPendingInOrder.mockResolvedValue([item]);
			mockSyncQueue.get.mockResolvedValue(item);
			vi.mocked(pb.send).mockResolvedValue({
				id: 'server-id',
				habitId: 'h1',
				userId: 'u1',
				localDate: '2026-12-27 00:00:00.000Z',
				completionCount: 1,
				completedAt: '2026-12-27 09:00:00.000Z'
			} as any);
			const { replaceLocalId } = await import('$lib/db/data-layer');

			await engine.drainOutbox();

			expect(replaceLocalId).toHaveBeenCalledWith('habit_completions', 'local-uuid', 'server-id');
			expect(mockDb.habitCompletions.put).toHaveBeenCalledWith(
				expect.objectContaining({ id: 'server-id', count: 1 })
			);
		});

		it('create sends the client-generated id (15 chars) so a retry is idempotent', async () => {
			const item = {
				id: 11,
				op: 'create',
				table: 'habits',
				recordId: 'abcdefghij12345',
				payload: { id: 'abcdefghij12345', name: 'Read', userId: 'test-user' },
				timestamp: 1000,
				retries: 0,
				status: 'pending'
			};
			mockSyncQueue.getPendingInOrder.mockResolvedValue([item]);
			mockSyncQueue.get.mockResolvedValue(item);
			const mockCreate = vi.fn().mockResolvedValue({ id: 'abcdefghij12345' });
			vi.mocked(pb.collection).mockImplementation(
				() =>
					({
						create: mockCreate,
						update: vi.fn(),
						delete: vi.fn(),
						getOne: vi.fn(),
						getFullList: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			await engine.drainOutbox();

			expect(mockCreate).toHaveBeenCalledWith({
				id: 'abcdefghij12345',
				name: 'Read',
				userId: 'test-user'
			});
			expect(mockSyncQueue.markSynced).toHaveBeenCalledWith(11);
			// Same id on both sides: no local id remap needed.
			expect(replaceLocalId).not.toHaveBeenCalled();
		});

		it('a create whose first response was lost is done when the id already exists and is ours', async () => {
			const item = {
				id: 12,
				op: 'create',
				table: 'tasks',
				recordId: 'abcdefghij12345',
				payload: { id: 'abcdefghij12345', title: 'Write', userId: 'test-user' },
				timestamp: 1000,
				retries: 0,
				status: 'pending'
			};
			mockSyncQueue.getPendingInOrder.mockResolvedValue([item]);
			mockSyncQueue.get.mockResolvedValue(item);
			// The real SDK shape: ClientResponseError.data is the whole response body,
			// so the field map sits one level down (data.data.id).
			const dupError = new ClientResponseError({
				url: 'http://pb.test/api/collections/tasks/records',
				status: 400,
				data: {
					status: 400,
					message: 'Failed to create record.',
					data: { id: { code: 'validation_not_unique', message: 'Value must be unique.' } }
				}
			});
			const mockCreate = vi.fn().mockRejectedValue(dupError);
			const mockGetOne = vi.fn().mockResolvedValue({ id: 'abcdefghij12345', userId: 'test-user' });
			vi.mocked(pb.collection).mockImplementation(
				() =>
					({
						create: mockCreate,
						update: vi.fn(),
						delete: vi.fn(),
						getOne: mockGetOne,
						getFullList: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			await engine.drainOutbox();

			expect(mockCreate).toHaveBeenCalledTimes(1);
			expect(mockGetOne).toHaveBeenCalledWith('abcdefghij12345');
			expect(mockSyncQueue.markSynced).toHaveBeenCalledWith(12);
			expect(mockSyncQueue.markFailed).not.toHaveBeenCalled();
		});

		it('a duplicate id that belongs to someone else is a permanent failure', async () => {
			const item = {
				id: 13,
				op: 'create',
				table: 'tasks',
				recordId: 'abcdefghij12345',
				payload: { id: 'abcdefghij12345', title: 'Write', userId: 'test-user' },
				timestamp: 1000,
				retries: 0,
				status: 'pending'
			};
			mockSyncQueue.getPendingInOrder.mockResolvedValue([item]);
			mockSyncQueue.get.mockResolvedValue(item);
			const dupError = new ClientResponseError({
				url: 'http://pb.test/api/collections/tasks/records',
				status: 400,
				data: {
					status: 400,
					message: 'Failed to create record.',
					data: { id: { code: 'validation_not_unique', message: 'Value must be unique.' } }
				}
			});
			vi.mocked(pb.collection).mockImplementation(
				() =>
					({
						create: vi.fn().mockRejectedValue(dupError),
						update: vi.fn(),
						delete: vi.fn(),
						getOne: vi.fn().mockResolvedValue({ id: 'abcdefghij12345', userId: 'someone-else' }),
						getFullList: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			await engine.drainOutbox();

			expect(mockSyncQueue.markFailed).toHaveBeenCalledWith(
				13,
				'Failed to create record.',
				'duplicate'
			);
			expect(mockSyncQueue.markSynced).not.toHaveBeenCalled();
		});

		it('a legacy uuid create still lets the server pick the id and remaps the local row', async () => {
			const item = {
				id: 14,
				op: 'create',
				table: 'habits',
				recordId: '550e8400-e29b-41d4-a716-446655440000',
				payload: { id: '550e8400-e29b-41d4-a716-446655440000', name: 'Old', userId: 'test-user' },
				timestamp: 1000,
				retries: 0,
				status: 'pending'
			};
			mockSyncQueue.getPendingInOrder.mockResolvedValue([item]);
			mockSyncQueue.get.mockResolvedValue(item);
			const mockCreate = vi.fn().mockResolvedValue({ id: 'zzzzzzzzzzzzzzz' });
			vi.mocked(pb.collection).mockImplementation(
				() =>
					({
						create: mockCreate,
						update: vi.fn(),
						delete: vi.fn(),
						getOne: vi.fn(),
						getFullList: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			await engine.drainOutbox();

			// The uuid is not a valid PocketBase id: not sent, server assigns one.
			expect(mockCreate).toHaveBeenCalledWith({ name: 'Old', userId: 'test-user' });
			expect(replaceLocalId).toHaveBeenCalledWith(
				'habits',
				'550e8400-e29b-41d4-a716-446655440000',
				'zzzzzzzzzzzzzzz'
			);
			expect(mockSyncQueue.markSynced).toHaveBeenCalledWith(14);
		});

		it('marks items as syncing before processing', async () => {
			const items = [
				{
					id: 1,
					op: 'create',
					table: 'habits',
					recordId: 'h1',
					payload: {},
					timestamp: 1000,
					retries: 0,
					status: 'pending'
				}
			];
			mockSyncQueue.getPendingInOrder.mockResolvedValue(items);
			vi.mocked(pb.collection).mockImplementation(
				() =>
					({
						create: vi.fn().mockResolvedValue({ id: 'h1' }),
						update: vi.fn(),
						delete: vi.fn(),
						getFullList: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			await engine.drainOutbox();

			expect(mockDb.syncQueue.update).toHaveBeenCalledWith(1, { status: 'syncing' });
		});

		it('schedules a retry on a transient failure (network) instead of failing it', async () => {
			const items = [
				{
					id: 1,
					op: 'create',
					table: 'habits',
					recordId: 'h1',
					payload: {},
					timestamp: 1000,
					retries: 0,
					status: 'pending'
				}
			];
			mockSyncQueue.getPendingInOrder.mockResolvedValue(items);
			const error = new Error('Network error');
			vi.mocked(pb.collection).mockImplementation(
				() =>
					({
						create: vi.fn().mockRejectedValue(error),
						update: vi.fn(),
						delete: vi.fn(),
						getFullList: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			await engine.drainOutbox();

			expect(mockSyncQueue.scheduleRetry).toHaveBeenCalledWith(1, 'Network error');
			expect(mockSyncQueue.markFailed).not.toHaveBeenCalled();
			expect(mockSyncQueue.markSynced).not.toHaveBeenCalled();
		});

		it('retries a 5xx outage forever — the item is never marked failed', async () => {
			const items = [
				{
					id: 1,
					op: 'update',
					table: 'tasks',
					recordId: 't1',
					payload: {},
					timestamp: 1000,
					retries: 0,
					status: 'pending'
				}
			];
			mockSyncQueue.getPendingInOrder.mockResolvedValue(items);
			const outage = Object.assign(new Error('503 Service Unavailable'), { status: 503 });
			vi.mocked(pb.collection).mockImplementation(
				() =>
					({
						create: vi.fn(),
						update: vi.fn().mockRejectedValue(outage),
						delete: vi.fn(),
						getFullList: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			await engine.drainOutbox();

			expect(mockSyncQueue.scheduleRetry).toHaveBeenCalledWith(1, '503 Service Unavailable');
			expect(mockSyncQueue.markFailed).not.toHaveBeenCalled();
		});

		it('marks a rejected edit (400) as a permanent failure', async () => {
			const items = [
				{
					id: 1,
					op: 'update',
					table: 'tasks',
					recordId: 't1',
					payload: {},
					timestamp: 1000,
					retries: 0,
					status: 'pending'
				}
			];
			mockSyncQueue.getPendingInOrder.mockResolvedValue(items);
			const rejected = Object.assign(new Error('Failed to update record.'), { status: 400 });
			vi.mocked(pb.collection).mockImplementation(
				() =>
					({
						create: vi.fn(),
						update: vi.fn().mockRejectedValue(rejected),
						delete: vi.fn(),
						getFullList: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			await engine.drainOutbox();

			expect(mockSyncQueue.markFailed).toHaveBeenCalledWith(
				1,
				'Failed to update record.',
				'not_allowed'
			);
			expect(mockSyncQueue.scheduleRetry).not.toHaveBeenCalled();
		});

		it('classifies a create rejected for a missing reference as missing_relation', async () => {
			const item = {
				id: 1,
				op: 'create',
				table: 'habit_completions',
				recordId: 'abcdefghij12345',
				payload: { id: 'abcdefghij12345', habitId: 'gonehabit123456' },
				timestamp: 1000,
				retries: 0,
				status: 'pending'
			};
			mockSyncQueue.getPendingInOrder.mockResolvedValue([item]);
			mockSyncQueue.get.mockResolvedValue(item);
			const missingRel = Object.assign(new Error('Failed to create record.'), {
				status: 400,
				data: { habitId: { code: 'validation_missing_rel_records' } }
			});
			vi.mocked(pb.collection).mockImplementation(
				() =>
					({
						create: vi.fn().mockRejectedValue(missingRel),
						update: vi.fn(),
						delete: vi.fn(),
						getOne: vi.fn(),
						getFullList: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			await engine.drainOutbox();

			expect(mockSyncQueue.markFailed).toHaveBeenCalledWith(
				1,
				'Failed to create record.',
				'missing_relation'
			);
			expect(mockSyncQueue.scheduleRetry).not.toHaveBeenCalled();
		});

		it('marks Dexie record as _synced on success', async () => {
			const items = [
				{
					id: 1,
					op: 'create',
					table: 'habits',
					recordId: 'h1',
					payload: {},
					timestamp: 1000,
					retries: 0,
					status: 'pending'
				}
			];
			mockSyncQueue.getPendingInOrder.mockResolvedValue(items);
			vi.mocked(pb.collection).mockImplementation(
				() =>
					({
						create: vi.fn().mockResolvedValue({ id: 'h1' }),
						update: vi.fn(),
						delete: vi.fn(),
						getFullList: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			await engine.drainOutbox();

			expect(mockDb.habits.update).toHaveBeenCalledWith('h1', { _synced: true });
		});

		it('calls clearSynced after drain completes', async () => {
			mockSyncQueue.getPendingInOrder.mockResolvedValue([]);

			await engine.drainOutbox();

			expect(mockSyncQueue.clearSynced).toHaveBeenCalledOnce();
		});

		it('does nothing if already syncing', async () => {
			engine['isSyncing'] = true;
			await engine.drainOutbox();

			expect(mockSyncQueue.getPendingInOrder).not.toHaveBeenCalled();
		});

		it('handles empty queue gracefully', async () => {
			mockSyncQueue.getPendingInOrder.mockResolvedValue([]);

			await engine.drainOutbox();

			expect(mockSyncQueue.clearSynced).toHaveBeenCalled();
			expect(mockDb.habits.update).not.toHaveBeenCalled();
		});
	});

	describe('ordering (SYNC-8)', () => {
		const item = (over: Record<string, unknown>) => ({
			id: 1,
			op: 'create',
			table: 'habits',
			recordId: 'h1',
			payload: { id: 'h1', name: 'Habit', userId: 'test-user' },
			timestamp: 1000,
			retries: 0,
			status: 'pending',
			...over
		});
		const queueOf = (items: any[]) => {
			mockSyncQueue.getPendingInOrder.mockResolvedValue(items);
			mockSyncQueue.get.mockImplementation(async (id: number) => items.find((i) => i.id === id));
		};
		const outage = () => Object.assign(new Error('503 Service Unavailable'), { status: 503 });

		it('holds a later edit while the create it needs is retrying', async () => {
			const create = item({ id: 1, timestamp: 1000 });
			const edit = item({ id: 2, op: 'update', timestamp: 2000, payload: { name: 'Renamed' } });
			queueOf([create, edit]);
			const mockCreate = vi.fn().mockRejectedValue(outage());
			const mockUpdate = vi.fn();
			vi.mocked(pb.collection).mockImplementation(
				() =>
					({
						create: mockCreate,
						update: mockUpdate,
						delete: vi.fn(),
						getOne: vi.fn(),
						getFullList: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			await engine.drainOutbox();

			// The edit would 404 (record not on the server yet) and be lost.
			expect(mockUpdate).not.toHaveBeenCalled();
			expect(mockDb.syncQueue.update).not.toHaveBeenCalledWith(2, { status: 'syncing' });
			expect(mockSyncQueue.scheduleRetry).toHaveBeenCalledWith(1, '503 Service Unavailable');
		});

		it('holds a delete behind a create that has not synced', async () => {
			const create = item({ id: 1, timestamp: 1000 });
			const del = item({ id: 2, op: 'delete', timestamp: 2000, payload: { id: 'h1' } });
			queueOf([create, del]);
			const mockDelete = vi.fn();
			vi.mocked(pb.collection).mockImplementation(
				() =>
					({
						create: vi.fn().mockRejectedValue(outage()),
						update: vi.fn(),
						delete: mockDelete,
						getOne: vi.fn(),
						getFullList: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			await engine.drainOutbox();

			// Otherwise the delete 404s and is marked synced, then the create lands
			// and the deleted record comes back from the dead.
			expect(mockDelete).not.toHaveBeenCalled();
			expect(mockSyncQueue.markSynced).not.toHaveBeenCalled();
		});

		it('holds the next edit while the previous edit waits out its backoff', async () => {
			const first = item({
				id: 1,
				op: 'update',
				timestamp: 1000,
				nextAttemptAt: Date.now() + 600_000
			});
			const second = item({ id: 2, op: 'update', timestamp: 2000, payload: { name: 'Newest' } });
			queueOf([first, second]);
			const mockUpdate = vi.fn();
			vi.mocked(pb.collection).mockImplementation(
				() =>
					({
						create: vi.fn(),
						update: mockUpdate,
						delete: vi.fn(),
						getOne: vi.fn(),
						getFullList: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			await engine.drainOutbox();

			// Sending the newer edit first would let the older retry overwrite it later.
			expect(mockUpdate).not.toHaveBeenCalled();
		});

		it('holds a habit tick until its habit create has synced', async () => {
			const habit = item({ id: 1, timestamp: 1000 });
			const tick = item({
				id: 2,
				op: 'increment',
				table: 'habit_completions',
				recordId: 'c1',
				timestamp: 2000,
				payload: { habitId: 'h1', localDate: '2026-12-30' }
			});
			queueOf([habit, tick]);
			vi.mocked(pb.collection).mockImplementation(
				() =>
					({
						create: vi.fn().mockRejectedValue(outage()),
						update: vi.fn(),
						delete: vi.fn(),
						getOne: vi.fn(),
						getFullList: vi.fn(),
						getList: vi.fn()
					}) as any
			);
			const sendSpy = vi.mocked(pb.send);
			sendSpy.mockClear();

			await engine.drainOutbox();

			// Sending it now would fail with "missing relation" — a permanent error.
			expect(sendSpy).not.toHaveBeenCalled();
			expect(mockSyncQueue.markFailed).not.toHaveBeenCalled();
		});

		it('still syncs unrelated records while one record is held', async () => {
			const habit = item({ id: 1, table: 'habits', recordId: 'h1', timestamp: 1000 });
			const task = item({
				id: 2,
				table: 'tasks',
				recordId: 't1',
				timestamp: 2000,
				payload: { id: 't1', title: 'Task', userId: 'test-user' }
			});
			queueOf([habit, task]);
			const taskCreate = vi.fn().mockResolvedValue({ id: 't1' });
			vi.mocked(pb.collection).mockImplementation(
				(name: string) =>
					({
						create: name === 'habits' ? vi.fn().mockRejectedValue(outage()) : taskCreate,
						update: vi.fn(),
						delete: vi.fn(),
						getOne: vi.fn(),
						getFullList: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			await engine.drainOutbox();

			expect(taskCreate).toHaveBeenCalled();
			expect(mockSyncQueue.markSynced).toHaveBeenCalledWith(2);
		});

		it('sends the held edit once the create has synced, in order', async () => {
			const calls: string[] = [];
			const create = item({ id: 1, timestamp: 1000 });
			const edit = item({ id: 2, op: 'update', timestamp: 2000, payload: { name: 'Renamed' } });
			queueOf([create, edit]);
			const mockCreate = vi.fn(async () => {
				calls.push('create');
				return { id: 'h1' };
			});
			const mockUpdate = vi.fn(async () => {
				calls.push('update');
			});
			vi.mocked(pb.collection).mockImplementation(
				() =>
					({
						create: mockCreate,
						update: mockUpdate,
						delete: vi.fn(),
						getOne: vi.fn(),
						getFullList: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			await engine.drainOutbox();

			expect(calls).toEqual(['create', 'update']);
		});

		it('does not hold a child when the parent create is not in the queue (already synced)', async () => {
			const tick = item({
				id: 2,
				op: 'increment',
				table: 'habit_completions',
				recordId: 'c1',
				payload: { habitId: 'h1', localDate: '2026-12-30' }
			});
			queueOf([tick]);
			const sendSpy = vi.mocked(pb.send);
			sendSpy.mockClear();
			sendSpy.mockResolvedValue({
				id: 'c1',
				habitId: 'h1',
				userId: 'u1',
				localDate: '2026-12-30',
				completionCount: 1
			} as any);

			await engine.drainOutbox();

			expect(sendSpy).toHaveBeenCalled();
			expect(mockSyncQueue.markSynced).toHaveBeenCalledWith(2);
		});
	});

	describe('pullChanges', () => {
		it('fetches all records when no sync token exists', async () => {
			mockDb.syncMeta.get.mockResolvedValue(null);

			vi.mocked(pb.collection).mockImplementation(
				() =>
					({
						getFullList: vi.fn().mockResolvedValue([]),
						create: vi.fn(),
						update: vi.fn(),
						delete: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			await engine.pullChanges();

			for (const table of TABLE_NAMES) {
				expect(pb.collection).toHaveBeenCalledWith(table);
			}
		});

		it('fetches records from PB and upserts into Dexie', async () => {
			const token = '2024-01-01T00:00:00.000Z';
			const records = [
				{
					id: 'h1',
					name: 'Read',
					userId: 'u1',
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
			mockDb.syncMeta.get.mockResolvedValue({ key: 'last_sync_token', value: token });

			vi.mocked(pb.collection).mockImplementation(
				(name: string) =>
					({
						getFullList: vi.fn().mockResolvedValue(name === 'habits' ? records : []),
						create: vi.fn(),
						update: vi.fn(),
						delete: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			await engine.pullChanges();

			expect(pb.collection).toHaveBeenCalledWith('habits');
			expect(mockDb.habits.put).toHaveBeenCalledWith(
				expect.objectContaining({
					id: 'h1',
					_synced: true,
					_updatedAt: new Date('2024-06-01T00:00:00.000Z').getTime()
				})
			);
		});

		it('does not update token when no records received', async () => {
			mockDb.syncMeta.get.mockResolvedValue({
				key: 'last_sync_token',
				value: '2024-01-01T00:00:00.000Z'
			});
			vi.mocked(pb.collection).mockImplementation(
				() =>
					({
						getFullList: vi.fn().mockResolvedValue([]),
						create: vi.fn(),
						update: vi.fn(),
						delete: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			await engine.pullChanges();

			expect(mockDb.syncMeta.put).not.toHaveBeenCalledWith(
				expect.objectContaining({ key: 'last_sync_token' })
			);
		});

		it('falls back to client-side filter when PB filter fails', async () => {
			const token = '2024-01-01T00:00:00.000Z';
			const oldRecord = {
				id: 'h1',
				name: 'Old',
				userId: 'u1',
				updatedAt: '2023-01-01T00:00:00.000Z'
			};
			const newRecord = {
				id: 'h2',
				name: 'New',
				userId: 'u1',
				updatedAt: '2024-06-01T00:00:00.000Z'
			};
			mockDb.syncMeta.get.mockResolvedValue({ key: 'last_sync_token', value: token });

			vi.mocked(pb.collection).mockImplementation(
				(name: string) =>
					({
						getFullList: vi.fn((options?: any) => {
							if (options?.filter) {
								throw new Error('Filter not supported');
							}
							if (name === 'habits') {
								return [oldRecord, newRecord];
							}
							return [];
						}),
						create: vi.fn(),
						update: vi.fn(),
						delete: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			await engine.pullChanges();

			expect(mockDb.habits.put).toHaveBeenCalledWith(expect.objectContaining({ id: 'h2' }));
			expect(mockDb.habits.put).not.toHaveBeenCalledWith(expect.objectContaining({ id: 'h1' }));
		});

		it('handles PB errors gracefully for individual tables', async () => {
			mockDb.syncMeta.get.mockResolvedValue({
				key: 'last_sync_token',
				value: '2024-01-01T00:00:00.000Z'
			});

			vi.mocked(pb.collection).mockImplementation(
				() =>
					({
						getFullList: vi.fn().mockRejectedValue(new Error('Server error')),
						create: vi.fn(),
						update: vi.fn(),
						delete: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

			await expect(engine.pullChanges()).resolves.toBeUndefined();

			expect(mockDb.syncMeta.put).not.toHaveBeenCalledWith(
				expect.objectContaining({ key: 'last_sync_token' })
			);
			consoleSpy.mockRestore();
		});

		it('skips tables with no new records', async () => {
			mockDb.syncMeta.get.mockResolvedValue({
				key: 'last_sync_token',
				value: '2024-01-01T00:00:00.000Z'
			});
			vi.mocked(pb.collection).mockImplementation(
				() =>
					({
						getFullList: vi.fn().mockResolvedValue([]),
						create: vi.fn(),
						update: vi.fn(),
						delete: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			await engine.pullChanges();

			for (const table of ['habits', 'tasks', 'projects', 'habit_completions']) {
				expect(pb.collection).toHaveBeenCalledWith(table);
			}
			expect(mockDb.habits.put).not.toHaveBeenCalled();
		});
	});

	describe('LWW guard', () => {
		it('preserves dirty local record when remote is older', async () => {
			const token = '2024-01-01T00:00:00.000Z';
			const record = {
				id: 'h1',
				name: 'Remote Old',
				userId: 'u1',
				updatedAt: '2024-01-15T00:00:00.000Z'
			};

			mockDb.syncMeta.get.mockResolvedValue({ key: 'last_sync_token', value: token });
			mockDb.habits.get.mockResolvedValue({
				id: 'h1',
				name: 'Local Dirty',
				_synced: false,
				_updatedAt: 2000
			});

			vi.mocked(pb.collection).mockImplementation(
				(name: string) =>
					({
						getFullList: vi.fn().mockResolvedValue(name === 'habits' ? [record] : []),
						create: vi.fn(),
						update: vi.fn(),
						delete: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			await engine.pullChanges();

			expect(mockDb.habits.put).not.toHaveBeenCalled();
		});

		it('overwrites clean local record with newer remote', async () => {
			const token = '2024-01-01T00:00:00.000Z';
			const record = {
				id: 'h1',
				name: 'Remote New',
				userId: 'u1',
				updatedAt: '2024-06-01T00:00:00.000Z'
			};

			mockDb.syncMeta.get.mockResolvedValue({ key: 'last_sync_token', value: token });
			mockDb.habits.get.mockResolvedValue({
				id: 'h1',
				name: 'Local Clean',
				_synced: true,
				_updatedAt: 1000
			});

			vi.mocked(pb.collection).mockImplementation(
				(name: string) =>
					({
						getFullList: vi.fn().mockResolvedValue(name === 'habits' ? [record] : []),
						create: vi.fn(),
						update: vi.fn(),
						delete: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			await engine.pullChanges();

			expect(mockDb.habits.put).toHaveBeenCalledWith(
				expect.objectContaining({ id: 'h1', name: 'Remote New' })
			);
		});

		it('applies new remote record when no local exists', async () => {
			const token = '2024-01-01T00:00:00.000Z';
			const record = {
				id: 'h1',
				name: 'Brand New',
				userId: 'u1',
				updatedAt: '2024-06-01T00:00:00.000Z'
			};

			mockDb.syncMeta.get.mockResolvedValue({ key: 'last_sync_token', value: token });

			vi.mocked(pb.collection).mockImplementation(
				(name: string) =>
					({
						getFullList: vi.fn().mockResolvedValue(name === 'habits' ? [record] : []),
						create: vi.fn(),
						update: vi.fn(),
						delete: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			await engine.pullChanges();

			expect(mockDb.habits.put).toHaveBeenCalledWith(expect.objectContaining({ id: 'h1' }));
		});
	});

	describe('sync token', () => {
		it('uses max server timestamp, not client clock', async () => {
			const token = '2024-01-01T00:00:00.000Z';
			const record = {
				id: 'h1',
				name: 'Habit',
				userId: 'u1',
				updatedAt: '2024-06-15T12:30:00.000Z'
			};

			mockDb.syncMeta.get.mockResolvedValue({ key: 'last_sync_token', value: token });

			vi.mocked(pb.collection).mockImplementation(
				(name: string) =>
					({
						getFullList: vi.fn().mockResolvedValue(name === 'habits' ? [record] : []),
						create: vi.fn(),
						update: vi.fn(),
						delete: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			await engine.pullChanges();

			expect(mockDb.syncMeta.put).toHaveBeenCalledWith({
				key: 'last_sync_token:habits',
				// PB date format (space, not 'T') so filter comparisons work
				value: '2024-06-15 12:30:00.000Z'
			});
		});
	});

	it('handles deletions collection not existing (404)', async () => {
		mockDb.syncMeta.get.mockResolvedValue({
			key: 'last_sync_token',
			value: '2024-01-01T00:00:00.000Z'
		});
		const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

		let callCount = 0;
		vi.mocked(pb.collection).mockImplementation((name: string) => {
			if (name === 'deletions') {
				callCount++;
				const err = Object.assign(new Error('Not found'), { status: 404 });
				throw err;
			}
			return {
				getFullList: vi.fn().mockResolvedValue([]),
				create: vi.fn(),
				update: vi.fn(),
				delete: vi.fn(),
				getList: vi.fn()
			} as any;
		});

		await engine.pullChanges();

		expect(callCount).toBe(1);
		expect(consoleSpy).toHaveBeenCalledWith(
			'deletions collection not found — tombstones skipped (non-fatal)'
		);
		consoleSpy.mockRestore();
	});

	describe('tombstones', () => {
		it('removes local row when tombstone is pulled', async () => {
			const token = '2024-01-01T00:00:00.000Z';

			mockDb.syncMeta.get.mockResolvedValue({ key: 'last_sync_token', value: token });

			vi.mocked(pb.collection).mockImplementation((name: string) => {
				if (name === 'deletions') {
					return {
						getFullList: vi.fn().mockResolvedValue([
							{
								recordId: 'h1',
								table: 'habits',
								userId: 'u1',
								created: '2024-06-02T00:00:00.000Z'
							}
						])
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

			await engine.pullChanges();

			expect(mockDb.habits.delete).toHaveBeenCalledWith('h1');
		});
	});

	describe('sync', () => {
		it('calls drainOutbox then pullChanges', async () => {
			const drainSpy = vi.spyOn(engine, 'drainOutbox').mockResolvedValue(undefined);
			const pullSpy = vi.spyOn(engine, 'pullChanges').mockResolvedValue(undefined);

			await engine.sync();

			expect(drainSpy).toHaveBeenCalledOnce();
			expect(pullSpy).toHaveBeenCalledOnce();
		});

		it('serializes concurrent sync calls via Web Locks', async () => {
			const order: string[] = [];
			const drainSpy = vi.spyOn(engine, 'drainOutbox').mockImplementation(async () => {
				order.push('drain');
			});
			const pullSpy = vi.spyOn(engine, 'pullChanges').mockImplementation(async () => {
				order.push('pull');
			});

			await Promise.all([engine.sync(), engine.sync()]);

			expect(drainSpy).toHaveBeenCalledTimes(2);
			expect(pullSpy).toHaveBeenCalledTimes(2);
		});
	});

	describe('start / stop', () => {
		beforeEach(() => {
			vi.useFakeTimers();
		});

		afterEach(() => {
			vi.useRealTimers();
		});

		it('starts periodic pull interval', () => {
			const setIntervalSpy = vi.spyOn(globalThis, 'setInterval');

			engine.start();
			engine.stop();

			expect(setIntervalSpy).toHaveBeenCalledWith(expect.any(Function), 30000);
		});

		it('registers online event listener on start', () => {
			const addEventListenerSpy = vi.spyOn(window, 'addEventListener');
			const removeEventListenerSpy = vi.spyOn(window, 'removeEventListener');

			engine.start();
			engine.stop();

			expect(addEventListenerSpy).toHaveBeenCalledWith('online', expect.any(Function));
			expect(removeEventListenerSpy).toHaveBeenCalledWith('online', expect.any(Function));
		});

		it('registers visibilitychange listener on start', () => {
			const addEventListenerSpy = vi.spyOn(document, 'addEventListener');

			engine.start();
			engine.stop();

			expect(addEventListenerSpy).toHaveBeenCalledWith('visibilitychange', expect.any(Function));
		});

		it('calls sync on online event when navigator is online', async () => {
			Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
			const syncSpy = vi.spyOn(engine, 'sync').mockResolvedValue(undefined);

			engine.start();

			window.dispatchEvent(new Event('online'));
			// wakeAndSync() wakes waiting items (async) before syncing.
			await vi.advanceTimersByTimeAsync(0);

			expect(syncSpy).toHaveBeenCalled();
			expect(mockSyncQueue.wakeWaiting).toHaveBeenCalled();
			engine.stop();
		});

		it('coming back online wakes items that are waiting out a backoff', async () => {
			Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
			vi.spyOn(engine, 'sync').mockResolvedValue(undefined);

			engine.start();
			window.dispatchEvent(new Event('online'));
			await vi.advanceTimersByTimeAsync(0);

			// Jitter spreads clients that were offline together (0 < jitter <= 1000).
			expect(mockSyncQueue.wakeWaiting).toHaveBeenCalledWith(expect.any(Number));
			const jitter = mockSyncQueue.wakeWaiting.mock.calls[0][0];
			expect(jitter).toBeGreaterThan(0);
			engine.stop();
		});

		it('stops interval and removes listeners on stop', () => {
			const clearIntervalSpy = vi.spyOn(globalThis, 'clearInterval');
			const removeEventListenerSpy = vi.spyOn(window, 'removeEventListener');

			engine.start();
			engine.stop();

			expect(clearIntervalSpy).toHaveBeenCalled();
			expect(removeEventListenerSpy).toHaveBeenCalledWith('online', expect.any(Function));
		});

		it('is idempotent when stopped multiple times', () => {
			engine.start();
			engine.stop();
			expect(() => engine.stop()).not.toThrow();
		});
	});

	describe('per-table cursors', () => {
		it('does not advance a failed table and recovers its rows on the next pull', async () => {
			const store: Record<string, string> = {
				'last_sync_token:habits': '2024-06-15 12:30:00.000Z',
				'last_sync_token:tasks': '2024-06-14 08:00:00.000Z'
			};
			mockDb.syncMeta.get.mockImplementation(async (key: string) =>
				store[key] !== undefined ? { key, value: store[key] } : null
			);
			mockDb.syncMeta.put.mockImplementation(async (rec: { key: string; value: string }) => {
				store[rec.key] = rec.value;
			});

			let tasksDown = true;
			const missedTask = {
				id: 't1',
				title: 'Missed task',
				status: 'todo',
				priority: 'medium',
				size: 'M',
				userId: 'u1',
				updatedAt: '2024-06-14T09:00:00.000Z'
			};
			const newHabit = {
				id: 'h1',
				name: 'Habit',
				userId: 'u1',
				updatedAt: '2024-06-15T13:00:00.000Z'
			};

			vi.mocked(pb.collection).mockImplementation(
				(name: string) =>
					({
						getFullList: vi.fn().mockImplementation(async () => {
							if (name === 'habits') return [newHabit];
							if (name === 'tasks') {
								if (tasksDown) throw new Error('500 tasks down');
								return [missedTask];
							}
							return [];
						}),
						create: vi.fn(),
						update: vi.fn(),
						delete: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			// Pull 1: habits succeed, tasks fail twice (primary + fallback fetch).
			await engine.pullChanges();

			expect(store['last_sync_token:habits']).toBe('2024-06-15 13:00:00.000Z');
			expect(store['last_sync_token:tasks']).toBe('2024-06-14 08:00:00.000Z');
			expect(mockDb.tasks.put).not.toHaveBeenCalled();

			// Pull 2: tasks is back — its own (unchanged) cursor still reaches the missed row.
			tasksDown = false;
			mockDb.tasks.get.mockResolvedValue(undefined);
			const tasksList = vi.fn().mockResolvedValue([missedTask]);
			vi.mocked(pb.collection).mockImplementation(
				(name: string) =>
					({
						getFullList: name === 'tasks' ? tasksList : vi.fn().mockResolvedValue([]),
						create: vi.fn(),
						update: vi.fn(),
						delete: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			await engine.pullChanges();

			expect(tasksList).toHaveBeenCalledWith(
				expect.objectContaining({
					filter: expect.stringContaining('updatedAt >= "2024-06-14 07:55:00.000Z"')
				})
			);
			expect(mockDb.tasks.put).toHaveBeenCalledWith(expect.objectContaining({ id: 't1' }));
			expect(store['last_sync_token:tasks']).toBe('2024-06-14 09:00:00.000Z');
		});

		it('re-reads a 5 minute overlap window and asks for updatedAt,id order', async () => {
			mockDb.syncMeta.get.mockImplementation(async (key: string) =>
				key === 'last_sync_token:habits' ? { key, value: '2024-06-15 12:30:00.000Z' } : null
			);
			const habitsList = vi.fn().mockResolvedValue([]);
			vi.mocked(pb.collection).mockImplementation(
				(name: string) =>
					({
						getFullList: name === 'habits' ? habitsList : vi.fn().mockResolvedValue([]),
						create: vi.fn(),
						update: vi.fn(),
						delete: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			await engine.pullChanges();

			expect(habitsList).toHaveBeenCalledWith(
				expect.objectContaining({
					filter: 'updatedAt >= "2024-06-15 12:25:00.000Z"',
					sort: 'updatedAt,id'
				})
			);
			// nothing new: cursor stays put (never moves backwards)
			expect(mockDb.syncMeta.put).not.toHaveBeenCalledWith(
				expect.objectContaining({ key: 'last_sync_token:habits' })
			);
		});

		it('keeps tombstones on their own cursor', async () => {
			const store: Record<string, string> = {
				'last_sync_token:habits': '2024-06-15 12:30:00.000Z',
				'last_sync_token:tasks': '2024-06-15 12:30:00.000Z',
				'last_sync_token:projects': '2024-06-15 12:30:00.000Z',
				'last_sync_token:habit_completions': '2024-06-15 12:30:00.000Z'
			};
			mockDb.syncMeta.get.mockImplementation(async (key: string) =>
				store[key] !== undefined ? { key, value: store[key] } : null
			);
			mockDb.syncMeta.put.mockImplementation(async (rec: { key: string; value: string }) => {
				store[rec.key] = rec.value;
			});
			vi.mocked(pb.collection).mockImplementation(
				(name: string) =>
					({
						getFullList: vi
							.fn()
							.mockResolvedValue(
								name === 'deletions'
									? [{ table: 'habits', recordId: 'h9', created: '2024-06-15T14:00:00.000Z' }]
									: []
							),
						create: vi.fn(),
						update: vi.fn(),
						delete: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			await engine.pullChanges();

			expect(mockDb.habits.delete).toHaveBeenCalledWith('h9');
			expect(store['last_sync_token:deletions']).toBe('2024-06-15 14:00:00.000Z');
		});

		it('a project tombstone also removes its local tasks and habits', async () => {
			mockDb.syncMeta.get.mockResolvedValue(null);
			vi.mocked(pb.collection).mockImplementation(
				(name: string) =>
					({
						getFullList: vi
							.fn()
							.mockResolvedValue(
								name === 'deletions'
									? [{ table: 'projects', recordId: 'p1', created: '2024-06-15T14:00:00.000Z' }]
									: []
							),
						create: vi.fn(),
						update: vi.fn(),
						delete: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			await engine.pullChanges();

			expect(mockDb.projects.delete).toHaveBeenCalledWith('p1');
			// The server cascade deletes the project's tasks and habits; do the same
			// locally so members never keep orphans.
			expect(mockDb.tasks.where).toHaveBeenCalledWith('projectId');
			expect(mockDb.tasks.where.mock.results[0].value.equals).toHaveBeenCalledWith('p1');
			expect(
				mockDb.tasks.where.mock.results[0].value.equals.mock.results[0].value.delete
			).toHaveBeenCalled();
			expect(mockDb.habits.where.mock.results[0].value.equals).toHaveBeenCalledWith('p1');
		});

		it('a task tombstone leaves other projects alone', async () => {
			mockDb.syncMeta.get.mockResolvedValue(null);
			vi.mocked(pb.collection).mockImplementation(
				(name: string) =>
					({
						getFullList: vi
							.fn()
							.mockResolvedValue(
								name === 'deletions'
									? [{ table: 'tasks', recordId: 't9', created: '2024-06-15T14:00:00.000Z' }]
									: []
							),
						create: vi.fn(),
						update: vi.fn(),
						delete: vi.fn(),
						getList: vi.fn()
					}) as any
			);

			await engine.pullChanges();

			expect(mockDb.tasks.delete).toHaveBeenCalledWith('t9');
			expect(mockDb.tasks.where).not.toHaveBeenCalled();
			expect(mockDb.habits.where).not.toHaveBeenCalled();
		});
	});
});

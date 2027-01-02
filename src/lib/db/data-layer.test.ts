import { describe, it, expect, vi, beforeEach } from 'vitest';
import { pb } from '$lib/pocketbase';

const TEST_UUID = '550e8400-e29b-41d4-a716-446655440000';

const { mockDb, mockSyncQueue, mockGetUser, makeWhereChain } = vi.hoisted(() => {
	const mockGetUserFn = vi.fn().mockReturnValue({ id: 'u1' });

	function makeWhereChain() {
		return {
			equals: vi.fn().mockReturnValue({
				toArray: vi.fn().mockResolvedValue([]),
				modify: vi.fn().mockResolvedValue(undefined)
			})
		};
	}
	return {
		mockDb: {
			transaction: vi.fn((_mode: string, _tables: any[], fn: () => void) => fn()),
			habits: {
				toArray: vi.fn(),
				add: vi.fn(),
				put: vi.fn(),
				update: vi.fn(),
				delete: vi.fn(),
				get: vi.fn(),
				where: vi.fn(() => makeWhereChain())
			},
			tasks: {
				toArray: vi.fn(),
				add: vi.fn(),
				put: vi.fn(),
				update: vi.fn(),
				delete: vi.fn(),
				get: vi.fn(),
				where: vi.fn(() => makeWhereChain())
			},
			projects: {
				toArray: vi.fn(),
				add: vi.fn(),
				put: vi.fn(),
				update: vi.fn(),
				delete: vi.fn(),
				get: vi.fn(),
				where: vi.fn(() => makeWhereChain())
			},
			habitCompletions: {
				toArray: vi.fn(),
				add: vi.fn(),
				put: vi.fn(),
				update: vi.fn(),
				delete: vi.fn(),
				get: vi.fn(),
				where: vi.fn(() => makeWhereChain())
			},
			syncQueue: {
				add: vi.fn(),
				get: vi.fn(),
				update: vi.fn(),
				where: vi.fn(() => makeWhereChain()),
				toArray: vi.fn(),
				bulkDelete: vi.fn()
			},
			syncMeta: {
				get: vi.fn(),
				put: vi.fn()
			}
		},
		mockSyncQueue: {
			enqueue: vi.fn().mockResolvedValue(1),
			getPending: vi.fn(),
			markSynced: vi.fn(),
			markFailed: vi.fn(),
			getStats: vi.fn(),
			clearSynced: vi.fn(),
			requeueFailed: vi.fn()
		},
		mockGetUser: mockGetUserFn,
		makeWhereChain
	};
});

vi.mock('$lib/db/schema', () => ({ db: mockDb }));
vi.mock('$lib/db/sync-queue', () => ({ syncQueue: mockSyncQueue }));
vi.mock('$lib/db/sync-trigger', () => ({ triggerDrain: vi.fn().mockResolvedValue(undefined) }));
vi.mock('$lib/utils/record-id', () => ({
	generateRecordId: vi.fn(() => 'testid12345678a'),
	isValidRecordId: (id: unknown) => typeof id === 'string' && /^[a-z0-9]{15}$/.test(id)
}));
vi.mock('$lib/stores/auth-pocketbase.svelte', () => ({ getUser: mockGetUser }));

vi.mock('$lib/utils/date-utils', () => ({
	getLocalDateString: vi.fn(() => '2024-01-15')
}));

const { dataLayer, replaceLocalId } = await import('./data-layer');
const { triggerDrain } = await import('$lib/db/sync-trigger');

const CLIENT_ID = 'testid12345678a';

describe('dataLayer', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.stubGlobal('crypto', { randomUUID: () => TEST_UUID });
		mockDb.habits.where.mockReset().mockImplementation(() => makeWhereChain());
		mockDb.tasks.where.mockReset().mockImplementation(() => makeWhereChain());
		mockDb.projects.where.mockReset().mockImplementation(() => makeWhereChain());
		mockDb.habitCompletions.where.mockReset().mockImplementation(() => makeWhereChain());
		mockDb.syncQueue.where.mockReset().mockImplementation(() => makeWhereChain());
	});

	describe('getHabits', () => {
		it('returns habits for current user from Dexie', async () => {
			const mockHabits = [{ id: 'h1', name: 'Read', userId: 'u1', _synced: true, _updatedAt: 100 }];
			mockDb.habits.where.mockReturnValue({
				equals: vi.fn().mockReturnValue({ toArray: vi.fn().mockResolvedValue(mockHabits) })
			});

			const result = await dataLayer.getHabits();

			expect(mockDb.habits.where).toHaveBeenCalledWith('userId');
			expect(result).toEqual(mockHabits);
		});

		it('returns empty array when no habits exist for user', async () => {
			mockDb.habits.where.mockReturnValue({
				equals: vi.fn().mockReturnValue({ toArray: vi.fn().mockResolvedValue([]) })
			});

			const result = await dataLayer.getHabits();

			expect(result).toEqual([]);
		});

		it('excludes habits belonging to other users', async () => {
			const mockHabits = [
				{ id: 'h1', name: 'Mine', userId: 'u1', _synced: true, _updatedAt: 100 },
				{ id: 'h2', name: 'Theirs', userId: 'u2', _synced: true, _updatedAt: 100 }
			];
			mockDb.habits.where.mockReturnValue({
				equals: vi.fn().mockImplementation((uid: string) => ({
					toArray: vi.fn().mockResolvedValue(mockHabits.filter((h) => h.userId === uid))
				}))
			});

			const result = await dataLayer.getHabits();

			expect(result).toHaveLength(1);
			expect(result[0].id).toBe('h1');
		});

		it('returns empty array when no user is logged in', async () => {
			mockGetUser.mockReturnValueOnce(null);

			const result = await dataLayer.getHabits();

			expect(result).toEqual([]);
			expect(mockDb.habits.where).not.toHaveBeenCalled();
		});
	});

	describe('getTasks', () => {
		it('returns own tasks plus tasks in visible projects from Dexie', async () => {
			mockGetUser.mockReturnValueOnce({ id: 'u1', email: 'me@test.dev' });
			mockDb.tasks.toArray.mockResolvedValue([
				{ id: 't1', title: 'Mine', userId: 'u1', projectId: null, status: 'todo' },
				{
					id: 't2',
					title: 'In shared project',
					userId: 'u2',
					projectId: 'p-shared',
					status: 'todo'
				},
				{
					id: 't3',
					title: 'Other user private',
					userId: 'u2',
					projectId: 'p-other',
					status: 'todo'
				}
			]);
			mockDb.projects.toArray.mockResolvedValue([
				{ id: 'p-shared', name: 'Shared', userId: 'u2', sharedWith: ['ME@test.dev'] },
				{ id: 'p-other', name: 'Other', userId: 'u2', sharedWith: [] }
			]);

			const result = await dataLayer.getTasks();

			expect(result.map((t: any) => t.id)).toEqual(['t1', 't2']);
		});

		it('filters tasks by status when provided', async () => {
			mockDb.tasks.toArray.mockResolvedValue([
				{ id: 't1', title: 'Task 1', userId: 'u1', status: 'todo', projectId: null },
				{ id: 't2', title: 'Task 2', userId: 'u1', status: 'done', projectId: null }
			]);
			mockDb.projects.toArray.mockResolvedValue([]);

			const result = await dataLayer.getTasks('todo');

			expect(result.map((t: any) => t.id)).toEqual(['t1']);
		});

		it('returns empty array when no user is logged in', async () => {
			mockGetUser.mockReturnValueOnce(null);

			const result = await dataLayer.getTasks();

			expect(result).toEqual([]);
		});
	});

	describe('getProjects', () => {
		it('returns own projects and projects shared with the current user', async () => {
			mockGetUser.mockReturnValueOnce({ id: 'u1', email: 'me@test.dev' });
			mockDb.projects.toArray.mockResolvedValue([
				{ id: 'p1', name: 'Mine', userId: 'u1', sharedWith: [] },
				{ id: 'p2', name: 'Shared with me', userId: 'u2', sharedWith: ['ME@test.dev'] },
				{ id: 'p3', name: 'Not shared with me', userId: 'u2', sharedWith: ['someone@else.dev'] }
			]);

			const result = await dataLayer.getProjects();

			expect(result.map((p: any) => p.id)).toEqual(['p1', 'p2']);
		});

		it('returns empty array when no user is logged in', async () => {
			mockGetUser.mockReturnValueOnce(null);

			const result = await dataLayer.getProjects();

			expect(result).toEqual([]);
		});
	});

	describe('getCompletions', () => {
		it('returns all completions for a habit scoped to current user', async () => {
			const mockCompletions = [
				{ id: 'c1', habitId: 'h1', userId: 'u1', localDate: '2024-01-15', count: 1 },
				{ id: 'c2', habitId: 'h1', userId: 'u1', localDate: '2024-01-16', count: 1 }
			];
			mockDb.habitCompletions.where.mockReturnValue({
				equals: vi.fn().mockReturnValue({ toArray: vi.fn().mockResolvedValue(mockCompletions) })
			});

			const result = await dataLayer.getCompletions('h1');

			expect(mockDb.habitCompletions.where).toHaveBeenCalledWith('habitId');
			expect(result).toEqual(mockCompletions);
		});

		it('filters completions by date when provided', async () => {
			const mockAllCompletions = [
				{ id: 'c1', habitId: 'h1', userId: 'u1', localDate: '2024-01-15', count: 1 },
				{ id: 'c2', habitId: 'h1', userId: 'u1', localDate: '2024-01-16', count: 1 }
			];
			mockDb.habitCompletions.where.mockReturnValue({
				equals: vi.fn().mockReturnValue({ toArray: vi.fn().mockResolvedValue(mockAllCompletions) })
			});

			const result = await dataLayer.getCompletions('h1', '2024-01-15');

			expect(result).toHaveLength(1);
			expect(result[0].localDate).toBe('2024-01-15');
		});

		it('excludes completions belonging to other users', async () => {
			const mockAllCompletions = [
				{ id: 'c1', habitId: 'h1', userId: 'u1', localDate: '2024-01-15', count: 1 },
				{ id: 'c2', habitId: 'h1', userId: 'u2', localDate: '2024-01-15', count: 1 }
			];
			mockDb.habitCompletions.where.mockReturnValue({
				equals: vi.fn().mockReturnValue({ toArray: vi.fn().mockResolvedValue(mockAllCompletions) })
			});

			const result = await dataLayer.getCompletions('h1');

			expect(result).toHaveLength(1);
			expect(result[0].id).toBe('c1');
		});

		it('returns empty array when no user is logged in', async () => {
			mockGetUser.mockReturnValueOnce(null);

			const result = await dataLayer.getCompletions('h1');

			expect(result).toEqual([]);
		});
	});

	describe('getTodayProgress', () => {
		it('returns today completions grouped by habitId scoped to current user', async () => {
			const mockCompletions = [
				{ id: 'c1', habitId: 'h1', userId: 'u1', localDate: '2024-01-15', count: 1 },
				{ id: 'c2', habitId: 'h1', userId: 'u1', localDate: '2024-01-15', count: 1 },
				{ id: 'c3', habitId: 'h2', userId: 'u1', localDate: '2024-01-15', count: 1 }
			];
			mockDb.habitCompletions.where.mockReturnValue({
				equals: vi.fn().mockReturnValue({ toArray: vi.fn().mockResolvedValue(mockCompletions) })
			});

			const result = await dataLayer.getTodayProgress();

			expect(mockDb.habitCompletions.where).toHaveBeenCalledWith('userId');
			expect(result).toHaveLength(2);
			const h1Entry = result.find((r) => r.habitId === 'h1');
			expect(h1Entry?.completions).toHaveLength(2);
			const h2Entry = result.find((r) => r.habitId === 'h2');
			expect(h2Entry?.completions).toHaveLength(1);
		});

		it('excludes other users completions from today progress', async () => {
			const mockCompletions = [
				{ id: 'c1', habitId: 'h1', userId: 'u1', localDate: '2024-01-15', count: 1 },
				{ id: 'c2', habitId: 'h1', userId: 'u2', localDate: '2024-01-15', count: 1 }
			];
			mockDb.habitCompletions.where.mockReturnValue({
				equals: vi.fn().mockImplementation((uid: string) => ({
					toArray: vi.fn().mockResolvedValue(mockCompletions.filter((c) => c.userId === uid))
				}))
			});

			const result = await dataLayer.getTodayProgress();

			expect(result).toHaveLength(1);
			expect(result[0].completions).toHaveLength(1);
			expect(result[0].completions[0].id).toBe('c1');
		});

		it('returns empty array when no completions today', async () => {
			mockDb.habitCompletions.where.mockReturnValue({
				equals: vi.fn().mockReturnValue({ toArray: vi.fn().mockResolvedValue([]) })
			});

			const result = await dataLayer.getTodayProgress();

			expect(result).toEqual([]);
		});

		it('returns empty array when no user is logged in', async () => {
			mockGetUser.mockReturnValueOnce(null);

			const result = await dataLayer.getTodayProgress();

			expect(result).toEqual([]);
		});

		it('calls getLocalDateString to determine today date', async () => {
			mockDb.habitCompletions.where.mockReturnValue({
				equals: vi.fn().mockReturnValue({ toArray: vi.fn().mockResolvedValue([]) })
			});

			await dataLayer.getTodayProgress();

			const dateUtils = await import('$lib/utils/date-utils');
			expect(dateUtils.getLocalDateString).toHaveBeenCalled();
		});
	});

	describe('writes (queue-only, client ids)', () => {
		it('createHabit: local row under a client id, create queued with that id, then a drain', async () => {
			const data = {
				name: 'Read',
				userId: 'u1',
				icon: 'book',
				color: 'blue',
				dailyCompletionGoal: 1
			};
			mockDb.habits.add.mockResolvedValue(CLIENT_ID);
			mockDb.habits.get.mockResolvedValue({ id: CLIENT_ID, ...data, _synced: false } as any);

			const result = await dataLayer.createHabit(data);

			expect(mockDb.habits.add).toHaveBeenCalledWith(
				expect.objectContaining({ id: CLIENT_ID, name: 'Read', _synced: false })
			);
			expect(mockSyncQueue.enqueue).toHaveBeenCalledWith(
				expect.objectContaining({
					op: 'create',
					table: 'habits',
					recordId: CLIENT_ID,
					payload: expect.objectContaining({ id: CLIENT_ID, name: 'Read' })
				})
			);
			expect(triggerDrain).toHaveBeenCalledTimes(1);
			expect(pb.collection).not.toHaveBeenCalled();
			expect(result.id).toBe(CLIENT_ID);
		});

		it('createHabit: returns the local row when the drain has not synced it yet', async () => {
			mockDb.habits.add.mockResolvedValue(CLIENT_ID);
			mockDb.habits.get.mockResolvedValue(undefined);

			const result = await dataLayer.createHabit({ name: 'Read', userId: 'u1' });

			expect(result).toEqual(
				expect.objectContaining({ id: CLIENT_ID, name: 'Read', _synced: false })
			);
		});

		it('updateHabit: marks the row unsynced and queues only the changed fields', async () => {
			mockDb.habits.update.mockResolvedValue(1);
			mockDb.habits.get.mockResolvedValue({ id: 'h1', name: 'Updated', _synced: false } as any);

			const result = await dataLayer.updateHabit('h1', { name: 'Updated' });

			expect(mockDb.habits.update).toHaveBeenCalledWith(
				'h1',
				expect.objectContaining({ name: 'Updated', _synced: false })
			);
			expect(mockSyncQueue.enqueue).toHaveBeenCalledWith(
				expect.objectContaining({
					op: 'update',
					table: 'habits',
					recordId: 'h1',
					payload: { name: 'Updated' }
				})
			);
			expect(triggerDrain).toHaveBeenCalledTimes(1);
			expect(pb.collection).not.toHaveBeenCalled();
			expect(result._synced).toBe(false);
		});

		it('deleteHabit: deletes completions and the habit locally, queues every delete, one drain', async () => {
			mockDb.habitCompletions.where.mockReturnValue({
				equals: vi.fn().mockReturnValue({
					toArray: vi.fn().mockResolvedValue([{ id: 'c1' }, { id: 'c2' }])
				})
			} as any);

			await dataLayer.deleteHabit('h1');

			expect(mockDb.habitCompletions.delete).toHaveBeenCalledWith('c1');
			expect(mockDb.habitCompletions.delete).toHaveBeenCalledWith('c2');
			expect(mockDb.habits.delete).toHaveBeenCalledWith('h1');
			expect(mockSyncQueue.enqueue).toHaveBeenCalledWith(
				expect.objectContaining({ op: 'delete', table: 'habit_completions', recordId: 'c1' })
			);
			expect(mockSyncQueue.enqueue).toHaveBeenCalledWith(
				expect.objectContaining({ op: 'delete', table: 'habits', recordId: 'h1' })
			);
			expect(triggerDrain).toHaveBeenCalledTimes(1);
		});

		it('completeHabit (new day): local completion under a client id, create queued with it', async () => {
			mockDb.habitCompletions.add.mockResolvedValue(CLIENT_ID);
			mockDb.habitCompletions.get.mockResolvedValue({ id: CLIENT_ID, count: 1 } as any);

			await dataLayer.completeHabit('h1', '2024-01-15', 'u1');

			expect(mockDb.habitCompletions.add).toHaveBeenCalledWith(
				expect.objectContaining({
					id: CLIENT_ID,
					habitId: 'h1',
					localDate: '2024-01-15',
					count: 1
				})
			);
			expect(mockSyncQueue.enqueue).toHaveBeenCalledWith(
				expect.objectContaining({
					op: 'create',
					table: 'habit_completions',
					recordId: CLIENT_ID
				})
			);
			expect(triggerDrain).toHaveBeenCalledTimes(1);
		});

		it('createCompletion: adds the imported count as-is under a client id and queues a create', async () => {
			mockDb.habitCompletions.add.mockResolvedValue(CLIENT_ID);
			mockDb.habitCompletions.get.mockResolvedValue({ id: CLIENT_ID, count: 3 } as any);

			const result = await dataLayer.createCompletion({
				habitId: 'h1',
				localDate: '2024-01-15',
				count: 3,
				completedAt: '2024-01-15T07:40:00.000Z',
				timezoneOffsetInMinutes: 0,
				userId: 'u1'
			});

			expect(mockDb.habitCompletions.add).toHaveBeenCalledWith(
				expect.objectContaining({
					id: CLIENT_ID,
					habitId: 'h1',
					localDate: '2024-01-15',
					count: 3,
					completedAt: '2024-01-15T07:40:00.000Z',
					_synced: false
				})
			);
			expect(mockSyncQueue.enqueue).toHaveBeenCalledWith(
				expect.objectContaining({
					op: 'create',
					table: 'habit_completions',
					recordId: CLIENT_ID,
					payload: expect.objectContaining({ id: CLIENT_ID, count: 3 })
				})
			);
			expect(triggerDrain).toHaveBeenCalledTimes(1);
			expect(pb.collection).not.toHaveBeenCalled();
			expect(result.id).toBe(CLIENT_ID);
		});

		it('completeHabit (existing): bumps the local count and queues an atomic increment', async () => {
			mockDb.habitCompletions.where.mockReturnValue({
				equals: vi.fn().mockReturnValue({
					toArray: vi.fn().mockResolvedValue([{ id: 'c1', localDate: '2024-01-15', count: 1 }])
				})
			} as any);
			mockDb.habitCompletions.get.mockResolvedValue({ id: 'c1', count: 2 } as any);

			const result = await dataLayer.completeHabit('h1', '2024-01-15', 'u1');

			expect(mockDb.habitCompletions.update).toHaveBeenCalledWith(
				'c1',
				expect.objectContaining({ count: 2, _synced: false })
			);
			expect(mockSyncQueue.enqueue).toHaveBeenCalledWith(
				expect.objectContaining({
					op: 'increment',
					table: 'habit_completions',
					recordId: 'c1',
					// opId makes the tick idempotent on retry (SYNC-9)
					payload: { habitId: 'h1', localDate: '2024-01-15', opId: expect.any(String) }
				})
			);
			expect(triggerDrain).toHaveBeenCalledTimes(1);
			expect(result.count).toBe(2);
		});

		it('deleteCompletion: local delete + queued delete + drain', async () => {
			await dataLayer.deleteCompletion('c1');

			expect(mockDb.habitCompletions.delete).toHaveBeenCalledWith('c1');
			expect(mockSyncQueue.enqueue).toHaveBeenCalledWith(
				expect.objectContaining({ op: 'delete', table: 'habit_completions', recordId: 'c1' })
			);
			expect(triggerDrain).toHaveBeenCalledTimes(1);
		});

		it('deleteDailyCompletions: deletes each completion for that day and queues them', async () => {
			mockDb.habitCompletions.where.mockReturnValue({
				equals: vi.fn().mockReturnValue({
					toArray: vi.fn().mockResolvedValue([
						{ id: 'c1', localDate: '2024-01-15 00:00:00.000Z' },
						{ id: 'c2', localDate: '2024-01-14 00:00:00.000Z' }
					])
				})
			} as any);

			await dataLayer.deleteDailyCompletions('h1', '2024-01-15');

			expect(mockDb.habitCompletions.delete).toHaveBeenCalledWith('c1');
			expect(mockDb.habitCompletions.delete).not.toHaveBeenCalledWith('c2');
			expect(triggerDrain).toHaveBeenCalledTimes(1);
		});

		it('deleteDailyCompletions: nothing to delete → no queue item, no drain', async () => {
			mockDb.habitCompletions.where.mockReturnValue({
				equals: vi.fn().mockReturnValue({ toArray: vi.fn().mockResolvedValue([]) })
			} as any);

			await dataLayer.deleteDailyCompletions('h1', '2024-01-15');

			expect(mockSyncQueue.enqueue).not.toHaveBeenCalled();
			expect(triggerDrain).not.toHaveBeenCalled();
		});

		it('createTask: client id queued with the create', async () => {
			mockDb.tasks.add.mockResolvedValue(CLIENT_ID);
			mockDb.tasks.get.mockResolvedValue(undefined);

			const result = await dataLayer.createTask({ title: 'Write', userId: 'u1' });

			expect(mockSyncQueue.enqueue).toHaveBeenCalledWith(
				expect.objectContaining({
					op: 'create',
					table: 'tasks',
					recordId: CLIENT_ID,
					payload: expect.objectContaining({ id: CLIENT_ID })
				})
			);
			expect(triggerDrain).toHaveBeenCalledTimes(1);
			expect(result.id).toBe(CLIENT_ID);
		});

		it('updateTask: sets completedAt when the task becomes done', async () => {
			mockDb.tasks.update.mockResolvedValue(1);
			mockDb.tasks.get.mockResolvedValue({ id: 't1', status: 'todo' } as any);

			await dataLayer.updateTask('t1', { status: 'done' });

			const payload = mockSyncQueue.enqueue.mock.calls[0][0].payload;
			expect(payload.status).toBe('done');
			expect(typeof payload.completedAt).toBe('string');
			expect(Number.isNaN(Date.parse(payload.completedAt))).toBe(false);
		});

		it('updateTask: clears completedAt when a done task leaves done', async () => {
			mockDb.tasks.update.mockResolvedValue(1);
			mockDb.tasks.get.mockResolvedValue({ id: 't1', status: 'done' } as any);

			await dataLayer.updateTask('t1', { status: 'todo' });

			const payload = mockSyncQueue.enqueue.mock.calls[0][0].payload;
			expect(payload).toEqual({ status: 'todo', completedAt: null });
		});

		it('updateTask: leaves completedAt alone when the status does not change', async () => {
			mockDb.tasks.update.mockResolvedValue(1);
			mockDb.tasks.get.mockResolvedValue({ id: 't1', status: 'done', completedAt: 'x' } as any);

			await dataLayer.updateTask('t1', { status: 'done' });

			expect(mockSyncQueue.enqueue.mock.calls[0][0].payload).toEqual({ status: 'done' });
		});

		it('updateTask: queues the partial payload and returns the local row', async () => {
			mockDb.tasks.update.mockResolvedValue(1);
			mockDb.tasks.get.mockResolvedValue({ id: 't1', status: 'done' } as any);

			await dataLayer.updateTask('t1', { status: 'done' });

			expect(mockSyncQueue.enqueue).toHaveBeenCalledWith(
				expect.objectContaining({
					op: 'update',
					table: 'tasks',
					recordId: 't1',
					payload: { status: 'done' }
				})
			);
			expect(triggerDrain).toHaveBeenCalledTimes(1);
		});

		it('deleteTask: local delete + queued delete + drain', async () => {
			await dataLayer.deleteTask('t1');

			expect(mockDb.tasks.delete).toHaveBeenCalledWith('t1');
			expect(mockSyncQueue.enqueue).toHaveBeenCalledWith(
				expect.objectContaining({ op: 'delete', table: 'tasks', recordId: 't1' })
			);
			expect(triggerDrain).toHaveBeenCalledTimes(1);
		});

		it('createProject: client id queued; a Svelte Proxy payload is normalised for Dexie', async () => {
			mockDb.projects.add.mockResolvedValue(CLIENT_ID);
			mockDb.projects.get.mockResolvedValue(undefined);
			const proxied = new Proxy(
				{ name: 'Work', userId: 'u1' },
				{
					get(target, prop) {
						return target[prop as keyof typeof target];
					}
				}
			);

			await dataLayer.createProject(proxied);

			const added = mockDb.projects.add.mock.calls[0][0];
			expect(added.id).toBe(CLIENT_ID);
			expect(() => structuredClone(added)).not.toThrow();
		});

		it('updateProject / deleteProject: queue the write and drain', async () => {
			mockDb.projects.update.mockResolvedValue(1);
			mockDb.projects.get.mockResolvedValue({ id: 'p1' } as any);

			await dataLayer.updateProject('p1', { name: 'Renamed' });
			await dataLayer.deleteProject('p1');

			expect(mockSyncQueue.enqueue).toHaveBeenCalledWith(
				expect.objectContaining({ op: 'update', table: 'projects', recordId: 'p1' })
			);
			expect(mockSyncQueue.enqueue).toHaveBeenCalledWith(
				expect.objectContaining({ op: 'delete', table: 'projects', recordId: 'p1' })
			);
			expect(triggerDrain).toHaveBeenCalledTimes(2);
		});
	});

	describe('replaceLocalId', () => {
		it('remaps habitId in pending syncQueue payloads', async () => {
			const localId = 'temp-1';
			const serverId = 'abc-123';
			const habitRecord = {
				id: localId,
				name: 'Test',
				userId: 'u1',
				_synced: false,
				_updatedAt: 100
			};
			const queueItem = {
				id: 10,
				op: 'create' as const,
				table: 'habit_completions' as const,
				recordId: 'c-temp',
				payload: { id: 'c-temp', habitId: localId, count: 1, userId: 'u1' },
				timestamp: 2000,
				retries: 0,
				status: 'pending' as const
			};

			mockDb.habits.get.mockResolvedValue(habitRecord);
			mockDb.syncQueue.where.mockReturnValue({
				equals: vi.fn().mockReturnValue({
					toArray: vi.fn().mockResolvedValue([queueItem])
				})
			});

			await replaceLocalId('habits', localId, serverId);

			expect(mockDb.habits.delete).toHaveBeenCalledWith(localId);
			expect(mockDb.habits.put).toHaveBeenCalledWith(expect.objectContaining({ id: serverId }));
			expect(mockDb.syncQueue.update).toHaveBeenCalledWith(
				10,
				expect.objectContaining({
					payload: expect.objectContaining({ habitId: serverId })
				})
			);
		});

		it('remaps projectId in pending syncQueue payloads', async () => {
			const localId = 'proj-temp';
			const serverId = 'proj-abc';
			const projRecord = {
				id: localId,
				name: 'Test',
				userId: 'u1',
				_synced: false,
				_updatedAt: 100
			};
			const habitItem = {
				id: 11,
				op: 'create' as const,
				table: 'habits' as const,
				recordId: 'h-temp',
				payload: { id: 'h-temp', name: 'Habit', projectId: localId, userId: 'u1' },
				timestamp: 3000,
				retries: 0,
				status: 'pending' as const
			};

			mockDb.projects.get.mockResolvedValue(projRecord);
			mockDb.syncQueue.where.mockReturnValue({
				equals: vi.fn().mockReturnValue({
					toArray: vi.fn().mockResolvedValue([habitItem])
				})
			});

			await replaceLocalId('projects', localId, serverId);

			expect(mockDb.syncQueue.update).toHaveBeenCalledWith(
				11,
				expect.objectContaining({
					payload: expect.objectContaining({ projectId: serverId })
				})
			);
		});

		it('remaps recordId in syncQueue items for the same table', async () => {
			const localId = 'temp-1';
			const serverId = 'abc-123';
			const habitRecord = {
				id: localId,
				name: 'Test',
				userId: 'u1',
				_synced: false,
				_updatedAt: 100
			};
			const queueItem = {
				id: 12,
				op: 'create' as const,
				table: 'habits' as const,
				recordId: localId,
				payload: { id: localId, name: 'Test', userId: 'u1' },
				timestamp: 1000,
				retries: 0,
				status: 'pending' as const
			};

			mockDb.habits.get.mockResolvedValue(habitRecord);
			mockDb.syncQueue.where.mockReturnValue({
				equals: vi.fn().mockReturnValue({
					toArray: vi.fn().mockResolvedValue([queueItem])
				})
			});

			await replaceLocalId('habits', localId, serverId);

			expect(mockDb.syncQueue.update).toHaveBeenCalledWith(
				12,
				expect.objectContaining({
					recordId: serverId,
					payload: expect.objectContaining({ id: serverId })
				})
			);
		});
	});
});

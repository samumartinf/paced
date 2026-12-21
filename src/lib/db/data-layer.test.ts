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
vi.mock('$lib/stores/auth-pocketbase.svelte', () => ({ getUser: mockGetUser }));

vi.mock('$lib/utils/date-utils', () => ({
	getLocalDateString: vi.fn(() => '2024-01-15')
}));

const { dataLayer, replaceLocalId } = await import('./data-layer');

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

	describe('createHabit', () => {
		it('adds habit to Dexie with _synced: false, writes to PB, replaces ID, enqueues+marksSynced on success', async () => {
			const data = {
				name: 'Read',
				userId: 'u1',
				icon: '📚',
				color: 'blue',
				dailyCompletionGoal: 1,
				weeklyCompletionGoal: 5,
				description: 'Read daily',
				isInverse: false,
				archived: false
			};
			const pbResult = { id: 'server-uuid', ...data };
			const pbCollectionMock = {
				create: vi.fn().mockResolvedValue(pbResult),
				update: vi.fn(),
				delete: vi.fn(),
				getList: vi.fn()
			};
			vi.mocked(pb.collection).mockReturnValue(pbCollectionMock as any);
			mockDb.habits.add.mockResolvedValue(TEST_UUID);
			mockDb.habits.get.mockImplementation(async (id: string) => {
				if (id === TEST_UUID)
					return { id: TEST_UUID, ...data, _synced: false, _updatedAt: 100 } as any;
				if (id === 'server-uuid')
					return { id: 'server-uuid', ...data, _synced: true, _updatedAt: 200 } as any;
				return undefined;
			});

			const result = await dataLayer.createHabit(data);

			expect(mockDb.habits.add).toHaveBeenCalledWith(
				expect.objectContaining({ id: TEST_UUID, _synced: false })
			);
			expect(mockSyncQueue.enqueue).toHaveBeenCalledWith(
				expect.objectContaining({ op: 'create', table: 'habits', recordId: TEST_UUID })
			);
			expect(pb.collection).toHaveBeenCalledWith('habits');
			expect(pbCollectionMock.create).toHaveBeenCalledWith(data);
			expect(mockDb.transaction).toHaveBeenCalled();
			expect(mockDb.habits.put).toHaveBeenCalledWith(
				expect.objectContaining({ id: 'server-uuid' })
			);
			expect(mockDb.habits.put).toHaveBeenLastCalledWith(
				expect.objectContaining({ id: 'server-uuid', _synced: true })
			);
			expect(mockSyncQueue.markSynced).toHaveBeenCalledWith(1);
			expect(result._synced).toBe(true);
			expect(result.id).toBe('server-uuid');
		});

		it('keeps _synced: false and does not markSynced when PB write fails', async () => {
			const data = {
				name: 'Read',
				userId: 'u1',
				icon: '📚',
				color: 'blue',
				dailyCompletionGoal: 1,
				weeklyCompletionGoal: 5,
				description: 'Read daily',
				isInverse: false,
				archived: false
			};
			const pbCollectionMock = {
				create: vi.fn().mockRejectedValue(new Error('Network error')),
				update: vi.fn(),
				delete: vi.fn(),
				getList: vi.fn()
			};
			vi.mocked(pb.collection).mockReturnValue(pbCollectionMock as any);
			mockDb.habits.add.mockResolvedValue(TEST_UUID);

			const result = await dataLayer.createHabit(data);

			expect(mockDb.habits.add).toHaveBeenCalledWith(expect.objectContaining({ _synced: false }));
			expect(mockSyncQueue.markSynced).not.toHaveBeenCalled();
			expect(result._synced).toBe(false);
		});
	});

	describe('updateHabit', () => {
		it('updates habit in Dexie with _synced: false, then PB, marks _synced: true on success', async () => {
			const changes = { name: 'Updated Name' };
			const pbResult = { id: 'h1', ...changes };
			const pbCollectionMock = {
				update: vi.fn().mockResolvedValue(pbResult),
				create: vi.fn(),
				delete: vi.fn(),
				getList: vi.fn()
			};
			vi.mocked(pb.collection).mockReturnValue(pbCollectionMock as any);
			mockDb.habits.update.mockResolvedValue(1);

			const result = await dataLayer.updateHabit('h1', changes);

			expect(mockDb.habits.update).toHaveBeenCalledWith(
				'h1',
				expect.objectContaining({ ...changes, _synced: false })
			);
			expect(mockSyncQueue.enqueue).toHaveBeenCalledWith(
				expect.objectContaining({ op: 'update', table: 'habits', recordId: 'h1' })
			);
			expect(pb.collection).toHaveBeenCalledWith('habits');
			expect(pbCollectionMock.update).toHaveBeenCalledWith('h1', changes);
			expect(mockDb.habits.put).toHaveBeenCalledWith(
				expect.objectContaining({ id: 'h1', _synced: true })
			);
			expect(mockSyncQueue.markSynced).toHaveBeenCalledWith(1);
			expect(result._synced).toBe(true);
		});

		it('keeps _synced: false when PB update fails', async () => {
			const changes = { name: 'Updated Name' };
			const pbCollectionMock = {
				update: vi.fn().mockRejectedValue(new Error('Network error')),
				create: vi.fn(),
				delete: vi.fn(),
				getList: vi.fn()
			};
			vi.mocked(pb.collection).mockReturnValue(pbCollectionMock as any);
			mockDb.habits.update.mockResolvedValue(1);

			const result = await dataLayer.updateHabit('h1', changes);

			expect(mockDb.habits.update).toHaveBeenCalledWith(
				'h1',
				expect.objectContaining({ ...changes, _synced: false })
			);
			expect(mockDb.habits.update).not.toHaveBeenLastCalledWith('h1', { _synced: true });
			expect(mockSyncQueue.markSynced).not.toHaveBeenCalled();
			expect(result._synced).toBe(false);
		});
	});

	describe('deleteHabit', () => {
		it('deletes from Dexie and PB, cascades to completions', async () => {
			const completions = [
				{ id: 'c1', habitId: 'h1', localDate: '2024-01-15', count: 1 },
				{ id: 'c2', habitId: 'h1', localDate: '2024-01-16', count: 1 }
			];
			mockDb.habitCompletions.where.mockReturnValue({
				equals: vi.fn().mockReturnValue({ toArray: vi.fn().mockResolvedValue(completions) })
			});
			const pbCollectionMock = {
				delete: vi.fn().mockResolvedValue(undefined),
				create: vi.fn(),
				update: vi.fn(),
				getList: vi.fn()
			};
			vi.mocked(pb.collection).mockReturnValue(pbCollectionMock as any);
			mockDb.habits.delete.mockResolvedValue(undefined);

			await dataLayer.deleteHabit('h1');

			expect(mockDb.habitCompletions.delete).toHaveBeenCalledWith('c1');
			expect(mockDb.habitCompletions.delete).toHaveBeenCalledWith('c2');
			expect(mockDb.habits.delete).toHaveBeenCalledWith('h1');
			expect(mockSyncQueue.enqueue).toHaveBeenCalledWith(
				expect.objectContaining({ op: 'delete', table: 'habit_completions', recordId: 'c1' })
			);
			expect(mockSyncQueue.enqueue).toHaveBeenCalledWith(
				expect.objectContaining({ op: 'delete', table: 'habit_completions', recordId: 'c2' })
			);
			expect(mockSyncQueue.enqueue).toHaveBeenCalledWith(
				expect.objectContaining({ op: 'delete', table: 'habits', recordId: 'h1' })
			);
			expect(mockSyncQueue.markSynced).toHaveBeenCalledTimes(3);
			expect(pb.collection).toHaveBeenCalledWith('habit_completions');
			expect(pb.collection).toHaveBeenCalledWith('habits');
		});

		it('does not restore local record when PB delete fails (offline-tolerant)', async () => {
			mockDb.habitCompletions.where.mockReturnValue({
				equals: vi.fn().mockReturnValue({ toArray: vi.fn().mockResolvedValue([]) })
			});
			const pbCollectionMock = {
				delete: vi.fn().mockRejectedValue(new Error('Network error')),
				create: vi.fn(),
				update: vi.fn(),
				getList: vi.fn()
			};
			vi.mocked(pb.collection).mockReturnValue(pbCollectionMock as any);
			mockDb.habits.delete.mockResolvedValue(undefined);

			await dataLayer.deleteHabit('h1');

			expect(mockDb.habits.delete).toHaveBeenCalledWith('h1');
			expect(mockDb.habits.put).not.toHaveBeenCalled();
			expect(mockSyncQueue.markSynced).not.toHaveBeenCalled();
		});

		it('marks synced when PB delete returns 404 (idempotent)', async () => {
			mockDb.habitCompletions.where.mockReturnValue({
				equals: vi.fn().mockReturnValue({ toArray: vi.fn().mockResolvedValue([]) })
			});
			const pbError = Object.assign(new Error('Not found'), { status: 404 });
			const pbCollectionMock = {
				delete: vi.fn().mockRejectedValue(pbError),
				create: vi.fn(),
				update: vi.fn(),
				getList: vi.fn()
			};
			vi.mocked(pb.collection).mockReturnValue(pbCollectionMock as any);

			await dataLayer.deleteHabit('h1');

			expect(mockSyncQueue.markSynced).toHaveBeenCalled();
		});
	});

	describe('completeHabit', () => {
		it('creates a new completion when none exists, uses server-assigned ID, marksSynced', async () => {
			const habitId = 'h1';
			const date = '2024-01-15';
			mockDb.habitCompletions.where.mockReturnValue({
				equals: vi.fn().mockReturnValue({ toArray: vi.fn().mockResolvedValue([]) })
			});
			mockDb.habitCompletions.add.mockResolvedValue(TEST_UUID);
			mockDb.habitCompletions.get.mockImplementation(async (id: string) => {
				if (id === TEST_UUID)
					return {
						id: TEST_UUID,
						habitId,
						localDate: date,
						count: 1,
						userId: 'u1',
						_synced: false,
						_updatedAt: 100
					} as any;
				if (id === 'server-comp-id')
					return {
						id: 'server-comp-id',
						habitId,
						localDate: date,
						count: 1,
						userId: 'u1',
						_synced: true,
						_updatedAt: 200
					} as any;
				return undefined;
			});
			const pbResult = { id: 'server-comp-id', habitId, localDate: date, count: 1 };
			const pbCollectionMock = {
				create: vi.fn().mockResolvedValue(pbResult),
				update: vi.fn(),
				delete: vi.fn(),
				getList: vi.fn()
			};
			vi.mocked(pb.collection).mockReturnValue(pbCollectionMock as any);

			const result = await dataLayer.completeHabit(habitId, date, 'u1');

			expect(mockDb.habitCompletions.add).toHaveBeenCalledWith(
				expect.objectContaining({ habitId, localDate: date, count: 1, _synced: false })
			);
			expect(mockSyncQueue.enqueue).toHaveBeenCalledWith(
				expect.objectContaining({ op: 'create', table: 'habit_completions', recordId: TEST_UUID })
			);
			expect(pb.collection).toHaveBeenCalledWith('habit_completions');
			expect(pbCollectionMock.create).toHaveBeenCalledWith(
				expect.objectContaining({
					habitId,
					localDate: date,
					completionCount: 1,
					completedAt: expect.any(String),
					timezoneOffsetInMinutes: new Date().getTimezoneOffset()
				})
			);
			expect(mockDb.habitCompletions.put).toHaveBeenCalledWith(
				expect.objectContaining({ id: 'server-comp-id' })
			);
			expect(mockDb.habitCompletions.put).toHaveBeenLastCalledWith(
				expect.objectContaining({ id: 'server-comp-id', _synced: true })
			);
			expect(mockSyncQueue.markSynced).toHaveBeenCalledWith(1);
			expect(result._synced).toBe(true);
			expect(result.id).toBe('server-comp-id');
		});

		it('increments count when a completion already exists for habit+date, marksSynced', async () => {
			const habitId = 'h1';
			const date = '2024-01-15';
			const existing = { id: 'c1', habitId, localDate: date, count: 1, _synced: true };
			mockDb.habitCompletions.where.mockReturnValue({
				equals: vi.fn().mockReturnValue({ toArray: vi.fn().mockResolvedValue([existing]) })
			});
			const pbResult = { id: 'c1', habitId, localDate: date, count: 2 };
			const pbCollectionMock = {
				update: vi.fn().mockResolvedValue(pbResult),
				create: vi.fn(),
				delete: vi.fn(),
				getList: vi.fn()
			};
			vi.mocked(pb.collection).mockReturnValue(pbCollectionMock as any);

			const result = await dataLayer.completeHabit(habitId, date, 'u1');

			expect(mockDb.habitCompletions.update).toHaveBeenCalledWith(
				'c1',
				expect.objectContaining({ count: 2, _synced: false })
			);
			expect(mockSyncQueue.enqueue).toHaveBeenCalledWith(
				expect.objectContaining({ op: 'update', table: 'habit_completions', recordId: 'c1' })
			);
			expect(pb.collection).toHaveBeenCalledWith('habit_completions');
			expect(pbCollectionMock.update).toHaveBeenCalledWith(
				'c1',
				expect.objectContaining({ completionCount: 2 })
			);
			expect(mockDb.habitCompletions.put).toHaveBeenCalledWith(
				expect.objectContaining({ id: 'c1', _synced: true })
			);
			expect(mockSyncQueue.markSynced).toHaveBeenCalledWith(1);
			expect(result._synced).toBe(true);
		});

		it('keeps _synced: false when PB create fails', async () => {
			const habitId = 'h1';
			const date = '2024-01-15';
			mockDb.habitCompletions.where.mockReturnValue({
				equals: vi.fn().mockReturnValue({ toArray: vi.fn().mockResolvedValue([]) })
			});
			mockDb.habitCompletions.add.mockResolvedValue(TEST_UUID);
			const pbCollectionMock = {
				create: vi.fn().mockRejectedValue(new Error('Network error')),
				update: vi.fn(),
				delete: vi.fn(),
				getList: vi.fn()
			};
			vi.mocked(pb.collection).mockReturnValue(pbCollectionMock as any);

			const result = await dataLayer.completeHabit(habitId, date, 'u1');

			expect(mockDb.habitCompletions.add).toHaveBeenCalledWith(
				expect.objectContaining({ _synced: false })
			);
			expect(mockSyncQueue.markSynced).not.toHaveBeenCalled();
			expect(result._synced).toBe(false);
		});
	});

	describe('deleteCompletion', () => {
		it('deletes from Dexie and PB, marksSynced on success', async () => {
			const pbCollectionMock = {
				delete: vi.fn().mockResolvedValue(undefined),
				create: vi.fn(),
				update: vi.fn(),
				getList: vi.fn()
			};
			vi.mocked(pb.collection).mockReturnValue(pbCollectionMock as any);
			mockDb.habitCompletions.delete.mockResolvedValue(undefined);

			await dataLayer.deleteCompletion('c1');

			expect(mockDb.habitCompletions.delete).toHaveBeenCalledWith('c1');
			expect(mockSyncQueue.enqueue).toHaveBeenCalledWith(
				expect.objectContaining({ op: 'delete', table: 'habit_completions', recordId: 'c1' })
			);
			expect(pb.collection).toHaveBeenCalledWith('habit_completions');
			expect(pbCollectionMock.delete).toHaveBeenCalledWith('c1');
			expect(mockSyncQueue.markSynced).toHaveBeenCalledWith(1);
		});

		it('does not restore local record when PB delete fails', async () => {
			const pbCollectionMock = {
				delete: vi.fn().mockRejectedValue(new Error('Network error')),
				create: vi.fn(),
				update: vi.fn(),
				getList: vi.fn()
			};
			vi.mocked(pb.collection).mockReturnValue(pbCollectionMock as any);
			mockDb.habitCompletions.delete.mockResolvedValue(undefined);

			await dataLayer.deleteCompletion('c1');

			expect(mockDb.habitCompletions.delete).toHaveBeenCalledWith('c1');
			expect(mockDb.habitCompletions.add).not.toHaveBeenCalled();
			expect(mockSyncQueue.markSynced).not.toHaveBeenCalled();
		});
	});

	describe('deleteDailyCompletions', () => {
		it('deletes completions for habit+date from Dexie and PB, marksSynced', async () => {
			const habitId = 'h1';
			const date = '2024-01-15';
			const completions = [
				{ id: 'c1', habitId, localDate: date, count: 1 },
				{ id: 'c2', habitId, localDate: date, count: 2 }
			];
			mockDb.habitCompletions.where.mockReturnValue({
				equals: vi.fn().mockReturnValue({ toArray: vi.fn().mockResolvedValue(completions) })
			});
			const pbCollectionMock = {
				delete: vi.fn().mockResolvedValue(undefined),
				create: vi.fn(),
				update: vi.fn(),
				getList: vi.fn()
			};
			vi.mocked(pb.collection).mockReturnValue(pbCollectionMock as any);

			await dataLayer.deleteDailyCompletions(habitId, date);

			expect(mockDb.habitCompletions.delete).toHaveBeenCalledWith('c1');
			expect(mockDb.habitCompletions.delete).toHaveBeenCalledWith('c2');
			expect(mockSyncQueue.enqueue).toHaveBeenCalledWith(
				expect.objectContaining({ op: 'delete', table: 'habit_completions', recordId: 'c1' })
			);
			expect(mockSyncQueue.enqueue).toHaveBeenCalledWith(
				expect.objectContaining({ op: 'delete', table: 'habit_completions', recordId: 'c2' })
			);
			expect(pb.collection).toHaveBeenCalledWith('habit_completions');
			expect(pbCollectionMock.delete).toHaveBeenCalledWith('c1');
			expect(pbCollectionMock.delete).toHaveBeenCalledWith('c2');
			expect(mockSyncQueue.markSynced).toHaveBeenCalledTimes(2);
		});

		it('does nothing when no completions exist for habit+date', async () => {
			mockDb.habitCompletions.where.mockReturnValue({
				equals: vi.fn().mockReturnValue({ toArray: vi.fn().mockResolvedValue([]) })
			});

			await dataLayer.deleteDailyCompletions('h1', '2024-01-15');

			expect(mockDb.habitCompletions.delete).not.toHaveBeenCalled();
			expect(mockSyncQueue.enqueue).not.toHaveBeenCalled();
		});
	});

	describe('createTask', () => {
		it('adds task to Dexie with _synced: false, writes to PB, replaces ID, marksSynced on success', async () => {
			const data = {
				title: 'Test Task',
				userId: 'u1',
				status: 'todo',
				priority: 'medium',
				size: 'M',
				description: '',
				projectId: null,
				dueDate: null,
				reminderDateTime: null,
				reminderEnabled: false
			};
			const pbResult = { id: 'server-task-id', ...data };
			const pbCollectionMock = {
				create: vi.fn().mockResolvedValue(pbResult),
				update: vi.fn(),
				delete: vi.fn(),
				getList: vi.fn()
			};
			vi.mocked(pb.collection).mockReturnValue(pbCollectionMock as any);
			mockDb.tasks.add.mockResolvedValue(TEST_UUID);
			mockDb.tasks.get.mockImplementation(async (id: string) => {
				if (id === TEST_UUID)
					return { id: TEST_UUID, ...data, _synced: false, _updatedAt: 100 } as any;
				if (id === 'server-task-id')
					return { id: 'server-task-id', ...data, _synced: true, _updatedAt: 200 } as any;
				return undefined;
			});

			const result = await dataLayer.createTask(data);

			expect(mockDb.tasks.add).toHaveBeenCalledWith(
				expect.objectContaining({ id: TEST_UUID, _synced: false })
			);
			expect(mockSyncQueue.enqueue).toHaveBeenCalledWith(
				expect.objectContaining({ op: 'create', table: 'tasks', recordId: TEST_UUID })
			);
			expect(pb.collection).toHaveBeenCalledWith('tasks');
			expect(pbCollectionMock.create).toHaveBeenCalledWith(data);
			expect(mockDb.tasks.put).toHaveBeenCalledWith(
				expect.objectContaining({ id: 'server-task-id' })
			);
			expect(mockDb.tasks.put).toHaveBeenLastCalledWith(
				expect.objectContaining({ id: 'server-task-id', _synced: true })
			);
			expect(mockSyncQueue.markSynced).toHaveBeenCalledWith(1);
			expect(result._synced).toBe(true);
			expect(result.id).toBe('server-task-id');
		});
	});

	describe('updateTask', () => {
		it('updates task in Dexie with _synced: false, then PB, marks _synced: true, marksSynced', async () => {
			const changes = { title: 'Updated' };
			const pbResult = { id: 't1', ...changes };
			const pbCollectionMock = {
				update: vi.fn().mockResolvedValue(pbResult),
				create: vi.fn(),
				delete: vi.fn(),
				getList: vi.fn()
			};
			vi.mocked(pb.collection).mockReturnValue(pbCollectionMock as any);
			mockDb.tasks.update.mockResolvedValue(1);

			const result = await dataLayer.updateTask('t1', changes);

			expect(mockDb.tasks.update).toHaveBeenCalledWith(
				't1',
				expect.objectContaining({ ...changes, _synced: false })
			);
			expect(mockSyncQueue.enqueue).toHaveBeenCalledWith(
				expect.objectContaining({ op: 'update', table: 'tasks', recordId: 't1' })
			);
			expect(pb.collection).toHaveBeenCalledWith('tasks');
			expect(pbCollectionMock.update).toHaveBeenCalledWith('t1', changes);
			expect(mockDb.tasks.put).toHaveBeenCalledWith(
				expect.objectContaining({ id: 't1', _synced: true })
			);
			expect(mockSyncQueue.markSynced).toHaveBeenCalledWith(1);
			expect(result._synced).toBe(true);
		});
	});

	describe('deleteTask', () => {
		it('deletes from Dexie and PB, marksSynced on success', async () => {
			const pbCollectionMock = {
				delete: vi.fn().mockResolvedValue(undefined),
				create: vi.fn(),
				update: vi.fn(),
				getList: vi.fn()
			};
			vi.mocked(pb.collection).mockReturnValue(pbCollectionMock as any);
			mockDb.tasks.delete.mockResolvedValue(undefined);

			await dataLayer.deleteTask('t1');

			expect(mockDb.tasks.delete).toHaveBeenCalledWith('t1');
			expect(mockSyncQueue.enqueue).toHaveBeenCalledWith(
				expect.objectContaining({ op: 'delete', table: 'tasks', recordId: 't1' })
			);
			expect(pb.collection).toHaveBeenCalledWith('tasks');
			expect(pbCollectionMock.delete).toHaveBeenCalledWith('t1');
			expect(mockSyncQueue.markSynced).toHaveBeenCalledWith(1);
		});

		it('does not restore local record when PB delete fails (offline-tolerant)', async () => {
			const pbCollectionMock = {
				delete: vi.fn().mockRejectedValue(new Error('Network error')),
				create: vi.fn(),
				update: vi.fn(),
				getList: vi.fn()
			};
			vi.mocked(pb.collection).mockReturnValue(pbCollectionMock as any);
			mockDb.tasks.delete.mockResolvedValue(undefined);

			await dataLayer.deleteTask('t1');

			expect(mockDb.tasks.delete).toHaveBeenCalledWith('t1');
			expect(mockDb.tasks.put).not.toHaveBeenCalled();
			expect(mockSyncQueue.markSynced).not.toHaveBeenCalled();
		});
	});

	describe('createProject', () => {
		it('adds project to Dexie with _synced: false, then PB, replaces ID, marksSynced on success', async () => {
			const data = { name: 'Work', userId: 'u1', description: '', color: 'blue', status: 'active' };
			const pbResult = { id: 'server-proj-id', ...data };
			const pbCollectionMock = {
				create: vi.fn().mockResolvedValue(pbResult),
				update: vi.fn(),
				delete: vi.fn(),
				getList: vi.fn()
			};
			vi.mocked(pb.collection).mockReturnValue(pbCollectionMock as any);
			mockDb.projects.add.mockResolvedValue(TEST_UUID);
			mockDb.projects.get.mockImplementation(async (id: string) => {
				if (id === TEST_UUID)
					return { id: TEST_UUID, ...data, _synced: false, _updatedAt: 100 } as any;
				if (id === 'server-proj-id')
					return { id: 'server-proj-id', ...data, _synced: true, _updatedAt: 200 } as any;
				return undefined;
			});

			const result = await dataLayer.createProject(data);

			expect(mockDb.projects.add).toHaveBeenCalledWith(
				expect.objectContaining({ id: TEST_UUID, _synced: false })
			);
			expect(mockSyncQueue.enqueue).toHaveBeenCalledWith(
				expect.objectContaining({ op: 'create', table: 'projects', recordId: TEST_UUID })
			);
			expect(pb.collection).toHaveBeenCalledWith('projects');
			expect(pbCollectionMock.create).toHaveBeenCalledWith(data);
			expect(mockDb.projects.put).toHaveBeenCalledWith(
				expect.objectContaining({ id: 'server-proj-id' })
			);
			expect(mockDb.projects.put).toHaveBeenLastCalledWith(
				expect.objectContaining({ id: 'server-proj-id', _synced: true })
			);
			expect(mockSyncQueue.markSynced).toHaveBeenCalledWith(1);
			expect(result._synced).toBe(true);
			expect(result.id).toBe('server-proj-id');
		});

		it('normalises a Proxy payload (Svelte $state) so Dexie can structured-clone it', async () => {
			// Regression: CreateProjectModal passed its `$state` sharedEmails array
			// (a Proxy) straight into createProject; IndexedDB.add then threw
			// DataCloneError and the project was never created.
			const sharedWith = new Proxy(['mate@example.com'], {});
			const data = new Proxy({ name: 'Shared', userId: 'u1', sharedWith }, {}) as unknown as Record<
				string,
				unknown
			>;
			const pbCollectionMock = {
				create: vi.fn().mockResolvedValue({
					id: 'server-proj-id',
					name: 'Shared',
					userId: 'u1',
					sharedWith: ['mate@example.com']
				}),
				update: vi.fn(),
				delete: vi.fn(),
				getList: vi.fn()
			};
			vi.mocked(pb.collection).mockReturnValue(pbCollectionMock as any);
			mockDb.projects.add.mockResolvedValue(TEST_UUID);
			mockDb.projects.get.mockResolvedValue(undefined);

			await dataLayer.createProject(data);

			const stored = mockDb.projects.add.mock.calls[0][0];
			expect(() => structuredClone(stored)).not.toThrow();
			expect(stored.sharedWith).toEqual(['mate@example.com']);
			const queued = mockSyncQueue.enqueue.mock.calls[0][0];
			expect(() => structuredClone(queued)).not.toThrow();
		});
	});

	describe('updateProject', () => {
		it('updates project in Dexie with _synced: false, then PB, marks _synced: true, marksSynced', async () => {
			const changes = { name: 'Updated Project' };
			const pbResult = { id: 'p1', ...changes };
			const pbCollectionMock = {
				update: vi.fn().mockResolvedValue(pbResult),
				create: vi.fn(),
				delete: vi.fn(),
				getList: vi.fn()
			};
			vi.mocked(pb.collection).mockReturnValue(pbCollectionMock as any);
			mockDb.projects.update.mockResolvedValue(1);

			const result = await dataLayer.updateProject('p1', changes);

			expect(mockDb.projects.update).toHaveBeenCalledWith(
				'p1',
				expect.objectContaining({ ...changes, _synced: false })
			);
			expect(mockSyncQueue.enqueue).toHaveBeenCalledWith(
				expect.objectContaining({ op: 'update', table: 'projects', recordId: 'p1' })
			);
			expect(pb.collection).toHaveBeenCalledWith('projects');
			expect(pbCollectionMock.update).toHaveBeenCalledWith('p1', changes);
			expect(mockDb.projects.put).toHaveBeenCalledWith(
				expect.objectContaining({ id: 'p1', _synced: true })
			);
			expect(mockSyncQueue.markSynced).toHaveBeenCalledWith(1);
			expect(result._synced).toBe(true);
		});
	});

	describe('deleteProject', () => {
		it('deletes from Dexie and PB, marksSynced on success', async () => {
			const pbCollectionMock = {
				delete: vi.fn().mockResolvedValue(undefined),
				create: vi.fn(),
				update: vi.fn(),
				getList: vi.fn()
			};
			vi.mocked(pb.collection).mockReturnValue(pbCollectionMock as any);
			mockDb.projects.delete.mockResolvedValue(undefined);

			await dataLayer.deleteProject('p1');

			expect(mockDb.projects.delete).toHaveBeenCalledWith('p1');
			expect(mockSyncQueue.enqueue).toHaveBeenCalledWith(
				expect.objectContaining({ op: 'delete', table: 'projects', recordId: 'p1' })
			);
			expect(pb.collection).toHaveBeenCalledWith('projects');
			expect(pbCollectionMock.delete).toHaveBeenCalledWith('p1');
			expect(mockSyncQueue.markSynced).toHaveBeenCalledWith(1);
		});

		it('does not restore local record when PB delete fails (offline-tolerant)', async () => {
			const pbCollectionMock = {
				delete: vi.fn().mockRejectedValue(new Error('Network error')),
				create: vi.fn(),
				update: vi.fn(),
				getList: vi.fn()
			};
			vi.mocked(pb.collection).mockReturnValue(pbCollectionMock as any);
			mockDb.projects.delete.mockResolvedValue(undefined);

			await dataLayer.deleteProject('p1');

			expect(mockDb.projects.delete).toHaveBeenCalledWith('p1');
			expect(mockDb.projects.put).not.toHaveBeenCalled();
			expect(mockSyncQueue.markSynced).not.toHaveBeenCalled();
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

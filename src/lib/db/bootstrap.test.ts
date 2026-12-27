import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockDb, mockPb, tableRows } = vi.hoisted(() => {
	const mockCollection = vi.fn();
	const tableRows = {
		habits: new Map<string, Record<string, unknown>>(),
		tasks: new Map<string, Record<string, unknown>>(),
		projects: new Map<string, Record<string, unknown>>(),
		habitCompletions: new Map<string, Record<string, unknown>>()
	};
	const bulkPutInto = (rows: Map<string, Record<string, unknown>>) =>
		vi.fn(async (items: Record<string, unknown>[]) => {
			for (const item of items) rows.set(item.id as string, item);
		});
	return {
		tableRows,
		mockDb: {
			habits: { bulkPut: bulkPutInto(tableRows.habits) },
			tasks: { bulkPut: bulkPutInto(tableRows.tasks) },
			projects: { bulkPut: bulkPutInto(tableRows.projects) },
			habitCompletions: { bulkPut: bulkPutInto(tableRows.habitCompletions) },
			syncMeta: {
				get: vi.fn(),
				put: vi.fn()
			},
			delete: vi.fn(),
			open: vi.fn()
		},
		mockPb: {
			collection: mockCollection,
			authStore: {
				record: { id: 'u1' }
			}
		}
	};
});

vi.mock('$lib/db/schema', () => ({ db: mockDb }));
vi.mock('$lib/pocketbase', () => ({ pb: mockPb }));

const { bootstrap } = await import('./bootstrap');

describe('bootstrap', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		for (const rows of Object.values(tableRows)) rows.clear();
	});

	it('skips bootstrap if already bootstrapped for current user', async () => {
		mockDb.syncMeta.get
			.mockResolvedValueOnce(undefined)
			.mockResolvedValue({ key: 'bootstrapped:u1', value: 'true' });

		await bootstrap();

		expect(mockDb.syncMeta.get).toHaveBeenCalledWith('lastUserId');
		expect(mockDb.syncMeta.get).toHaveBeenCalledWith('bootstrapped:u1');
		expect(mockPb.collection).not.toHaveBeenCalled();
		expect(mockDb.habits.bulkPut).not.toHaveBeenCalled();
	});

	it('wipes Dexie when logged-in user differs from lastUserId', async () => {
		mockDb.syncMeta.get
			.mockResolvedValueOnce({ key: 'lastUserId', value: 'u2' })
			.mockResolvedValue(undefined);

		const mockHabits = [
			{
				id: 'h1',
				userId: 'u1',
				name: 'Read',
				icon: '📚',
				color: 'blue',
				dailyCompletionGoal: 1,
				weeklyCompletionGoal: 5,
				description: '',
				isInverse: false,
				archived: false,
				updatedAt: '2024-01-15T00:00:00.000Z'
			}
		];
		mockPb.collection.mockImplementation(() => ({
			getFullList: vi.fn().mockResolvedValue(mockHabits)
		}));

		await bootstrap();

		expect(mockDb.delete).toHaveBeenCalledOnce();
		expect(mockDb.open).toHaveBeenCalledOnce();
		expect(mockDb.habits.bulkPut).toHaveBeenCalledOnce();
	});

	it('does not wipe when lastUserId matches current user', async () => {
		mockDb.syncMeta.get
			.mockResolvedValueOnce({ key: 'lastUserId', value: 'u1' })
			.mockResolvedValue(undefined);

		const mockHabits = [
			{
				id: 'h1',
				userId: 'u1',
				name: 'Read',
				icon: '📚',
				color: 'blue',
				dailyCompletionGoal: 1,
				weeklyCompletionGoal: 5,
				description: '',
				isInverse: false,
				archived: false,
				updatedAt: '2024-01-15T00:00:00.000Z'
			}
		];
		mockPb.collection.mockImplementation(() => ({
			getFullList: vi.fn().mockResolvedValue(mockHabits)
		}));

		await bootstrap();

		expect(mockDb.delete).not.toHaveBeenCalled();
		expect(mockDb.habits.bulkPut).toHaveBeenCalledOnce();
	});

	it('does not skip bootstrap when a different user is bootstrapped', async () => {
		mockDb.syncMeta.get.mockResolvedValue(undefined);

		const mockHabits = [
			{
				id: 'h1',
				userId: 'u1',
				name: 'Read',
				icon: '📚',
				color: 'blue',
				dailyCompletionGoal: 1,
				weeklyCompletionGoal: 5,
				description: '',
				isInverse: false,
				archived: false,
				updatedAt: '2024-01-15T00:00:00.000Z'
			}
		];

		mockPb.collection.mockImplementation(() => ({
			getFullList: vi.fn().mockResolvedValue(mockHabits)
		}));

		await bootstrap();

		expect(mockDb.syncMeta.get).toHaveBeenCalledWith('bootstrapped:u1');
		expect(mockDb.habits.bulkPut).toHaveBeenCalledOnce();
	});

	it('fetches all data from PocketBase and writes to Dexie', async () => {
		mockDb.syncMeta.get.mockResolvedValue(undefined);

		const mockHabits = [
			{
				id: 'h1',
				userId: 'u1',
				name: 'Read',
				icon: '📚',
				color: 'blue',
				dailyCompletionGoal: 1,
				weeklyCompletionGoal: 5,
				description: '',
				isInverse: false,
				archived: false,
				updatedAt: '2024-01-15T00:00:00.000Z'
			}
		];
		const mockTasks = [
			{
				id: 't1',
				userId: 'u1',
				title: 'Write',
				description: '',
				status: 'todo',
				priority: 'medium',
				size: 'M',
				projectId: null,
				dueDate: null,
				reminderDateTime: null,
				reminderEnabled: false,
				updatedAt: '2024-01-15T00:00:00.000Z'
			}
		];
		const mockProjects = [
			{
				id: 'p1',
				userId: 'u1',
				name: 'Health',
				description: '',
				color: 'green',
				status: 'active',
				updatedAt: '2024-01-15T00:00:00.000Z'
			}
		];
		const mockCompletions = [
			{
				id: 'c1',
				habitId: 'h1',
				userId: 'u1',
				localDate: '2024-01-15',
				completionCount: 1,
				updatedAt: '2024-01-15T00:00:00.000Z'
			}
		];

		mockPb.collection.mockImplementation((name: string) => ({
			getFullList: vi
				.fn()
				.mockResolvedValue(
					name === 'habits'
						? mockHabits
						: name === 'tasks'
							? mockTasks
							: name === 'projects'
								? mockProjects
								: name === 'habit_completions'
									? mockCompletions
									: []
				)
		}));

		await bootstrap();

		expect(mockPb.collection).toHaveBeenCalledWith('habits');
		expect(mockPb.collection).toHaveBeenCalledWith('tasks');
		expect(mockPb.collection).toHaveBeenCalledWith('projects');
		expect(mockPb.collection).toHaveBeenCalledWith('habit_completions');

		expect(mockDb.habits.bulkPut).toHaveBeenCalledOnce();
		expect(mockDb.tasks.bulkPut).toHaveBeenCalledOnce();
		expect(mockDb.projects.bulkPut).toHaveBeenCalledOnce();
		expect(mockDb.habitCompletions.bulkPut).toHaveBeenCalledOnce();

		expect(mockDb.syncMeta.put).toHaveBeenCalledWith({ key: 'bootstrapped:u1', value: 'true' });
		expect(mockDb.syncMeta.put).not.toHaveBeenCalledWith(
			expect.objectContaining({ key: 'last_sync_token' })
		);
	});

	it('maps PocketBase fields to Dexie records correctly', async () => {
		mockDb.syncMeta.get.mockResolvedValue(undefined);

		const mockHabits = [
			{
				id: 'h1',
				userId: 'u1',
				name: 'Read',
				icon: '📚',
				color: 'blue',
				dailyCompletionGoal: 1,
				weeklyCompletionGoal: 5,
				description: 'A habit',
				isInverse: false,
				archived: false,
				updatedAt: '2024-06-01T00:00:00.000Z'
			}
		];

		mockPb.collection.mockImplementation(() => ({
			getFullList: vi.fn().mockResolvedValue(mockHabits)
		}));

		await bootstrap();

		const writtenHabit = mockDb.habits.bulkPut.mock.calls[0][0][0];
		expect(writtenHabit).toMatchObject({
			id: 'h1',
			userId: 'u1',
			name: 'Read',
			icon: '📚',
			color: 'blue',
			dailyCompletionGoal: 1,
			weeklyCompletionGoal: 5,
			description: 'A habit',
			isInverse: false,
			archived: false,
			_synced: true
		});
		expect(writtenHabit._updatedAt).toBe(new Date('2024-06-01T00:00:00.000Z').getTime());
	});

	it('overwrites existing rows when bootstrap runs again', async () => {
		mockDb.syncMeta.get.mockResolvedValue(undefined);

		const habit = {
			id: 'h1',
			userId: 'u1',
			name: 'Read',
			icon: '📚',
			color: 'blue',
			dailyCompletionGoal: 1,
			weeklyCompletionGoal: 5,
			description: '',
			isInverse: false,
			archived: false,
			updatedAt: '2024-01-15T00:00:00.000Z'
		};
		mockPb.collection.mockImplementation(() => ({
			getFullList: vi.fn().mockResolvedValue([habit])
		}));

		await expect(bootstrap()).resolves.toBeUndefined();
		expect(tableRows.habits.get('h1')).toMatchObject({ id: 'h1', name: 'Read' });

		mockPb.collection.mockImplementation(() => ({
			getFullList: vi
				.fn()
				.mockResolvedValue([{ ...habit, name: 'Read more', updatedAt: '2024-06-01T00:00:00.000Z' }])
		}));

		await expect(bootstrap()).resolves.toBeUndefined();
		expect(mockDb.habits.bulkPut).toHaveBeenCalledTimes(2);
		expect(tableRows.habits.get('h1')).toMatchObject({ id: 'h1', name: 'Read more' });
	});

	it('handles PocketBase being unreachable gracefully', async () => {
		mockDb.syncMeta.get.mockResolvedValue(undefined);

		mockPb.collection.mockImplementation(() => ({
			getFullList: vi.fn().mockRejectedValue(new Error('Network error'))
		}));

		const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

		await bootstrap();

		expect(consoleSpy).toHaveBeenCalledWith(
			'Bootstrap: PocketBase unreachable, will sync later',
			expect.any(Error)
		);
		expect(mockDb.habits.bulkPut).not.toHaveBeenCalled();

		consoleSpy.mockRestore();
	});
});

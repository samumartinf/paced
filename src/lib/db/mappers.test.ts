import { describe, it, expect, vi } from 'vitest';
import { pbToHabit, pbToTask, pbToProject, pbToCompletion, recordToPBPayload } from './mappers';
import type { HabitRecord, TaskRecord, ProjectRecord, HabitCompletionRecord } from './schema';

describe('pbToHabit', () => {
	const pbRecord = {
		id: 'h1',
		userId: 'u1',
		name: 'Read',
		icon: '📚',
		color: 'blue',
		dailyCompletionGoal: 3,
		weeklyCompletionGoal: 10,
		description: 'Read daily',
		isInverse: false,
		archived: false,
		createdAt: '2024-01-01T00:00:00.000Z',
		updatedAt: '2024-06-15T12:00:00.000Z',
		orderIndex: 2,
		streak: 5,
		lastCompletedAt: '2024-06-14T10:00:00.000Z',
		startDate: '2024-01-01',
		endDate: '2024-12-31',
		reminderEnabled: true,
		reminderTime: '08:00',
		reminderTimezone: 'America/New_York',
		projectId: 'proj1',
		lastNotificationId: 42
	};

	it('maps all fields from PB record', () => {
		const result = pbToHabit(pbRecord);

		expect(result.id).toBe('h1');
		expect(result.userId).toBe('u1');
		expect(result.name).toBe('Read');
		expect(result.icon).toBe('📚');
		expect(result.color).toBe('blue');
		expect(result.dailyCompletionGoal).toBe(3);
		expect(result.weeklyCompletionGoal).toBe(10);
		expect(result.description).toBe('Read daily');
		expect(result.isInverse).toBe(false);
		expect(result.archived).toBe(false);
		expect(result.createdAt).toBe('2024-01-01T00:00:00.000Z');
		expect(result.updatedAt).toBe('2024-06-15T12:00:00.000Z');
		expect(result.orderIndex).toBe(2);
		expect(result.streak).toBe(5);
		expect(result.lastCompletedAt).toBe('2024-06-14T10:00:00.000Z');
		expect(result.startDate).toBe('2024-01-01');
		expect(result.endDate).toBe('2024-12-31');
		expect(result.reminderEnabled).toBe(true);
		expect(result.reminderTime).toBe('08:00');
		expect(result.reminderTimezone).toBe('America/New_York');
		expect(result.projectId).toBe('proj1');
		expect(result.lastNotificationId).toBe(42);
	});

	it('sets _synced to true', () => {
		const result = pbToHabit(pbRecord);
		expect(result._synced).toBe(true);
	});

	it('derives _updatedAt from record.updatedAt', () => {
		const result = pbToHabit(pbRecord);
		expect(result._updatedAt).toBe(new Date('2024-06-15T12:00:00.000Z').getTime());
	});

	it('derives _updatedAt from record.updated when updatedAt missing', () => {
		const { updatedAt, ...rest } = pbRecord;
		const result = pbToHabit({ ...rest, updated: '2024-06-15T12:00:00.000Z' } as any);
		expect(result._updatedAt).toBe(new Date('2024-06-15T12:00:00.000Z').getTime());
	});

	it('has all HabitRecord interface keys', () => {
		const result = pbToHabit(pbRecord);
		const habitKeys: (keyof HabitRecord)[] = [
			'id',
			'userId',
			'name',
			'icon',
			'color',
			'dailyCompletionGoal',
			'weeklyCompletionGoal',
			'description',
			'isInverse',
			'archived',
			'createdAt',
			'updatedAt',
			'orderIndex',
			'streak',
			'lastCompletedAt',
			'startDate',
			'endDate',
			'reminderEnabled',
			'reminderTime',
			'reminderTimezone',
			'projectId',
			'lastNotificationId',
			'_synced',
			'_updatedAt'
		];
		for (const key of habitKeys) {
			expect(result).toHaveProperty(key);
		}
	});
});

describe('pbToTask', () => {
	const pbRecord = {
		id: 't1',
		userId: 'u1',
		title: 'Write docs',
		description: 'Document the API',
		status: 'in-progress',
		priority: 'high',
		size: 'M',
		projectId: 'proj1',
		dueDate: '2024-07-01',
		reminderDateTime: '2024-06-30T09:00:00.000Z',
		reminderEnabled: true,
		createdAt: '2024-01-01T00:00:00.000Z',
		updatedAt: '2024-06-15T12:00:00.000Z',
		labels: 'docs,api',
		effortCount: 3,
		reminderType: 'day_before',
		lastNotificationId: 7
	};

	it('maps all fields from PB record', () => {
		const result = pbToTask(pbRecord);

		expect(result.id).toBe('t1');
		expect(result.userId).toBe('u1');
		expect(result.title).toBe('Write docs');
		expect(result.description).toBe('Document the API');
		expect(result.status).toBe('in-progress');
		expect(result.priority).toBe('high');
		expect(result.size).toBe('M');
		expect(result.projectId).toBe('proj1');
		expect(result.dueDate).toBe('2024-07-01');
		expect(result.reminderDateTime).toBe('2024-06-30T09:00:00.000Z');
		expect(result.reminderEnabled).toBe(true);
		expect(result.createdAt).toBe('2024-01-01T00:00:00.000Z');
		expect(result.updatedAt).toBe('2024-06-15T12:00:00.000Z');
		expect(result.labels).toBe('docs,api');
		expect(result.effortCount).toBe(3);
		expect(result.reminderType).toBe('day_before');
		expect(result.lastNotificationId).toBe(7);
	});

	it('sets defaults for missing fields', () => {
		const minimal = {
			id: 't1',
			userId: 'u1',
			title: 'Task',
			updatedAt: '2024-06-15T12:00:00.000Z'
		};
		const result = pbToTask(minimal);
		expect(result.status).toBe('todo');
		expect(result.priority).toBe('medium');
		expect(result.projectId).toBe(null);
		expect(result.dueDate).toBe(null);
		expect(result.reminderDateTime).toBe(null);
		expect(result.reminderEnabled).toBe(false);
		expect(result.lastNotificationId).toBe(null);
	});

	it('derives _updatedAt from record.updatedAt', () => {
		const result = pbToTask(pbRecord);
		expect(result._updatedAt).toBe(new Date('2024-06-15T12:00:00.000Z').getTime());
	});

	it('has all TaskRecord interface keys', () => {
		const result = pbToTask(pbRecord);
		const taskKeys: (keyof TaskRecord)[] = [
			'id',
			'userId',
			'title',
			'description',
			'status',
			'priority',
			'size',
			'projectId',
			'dueDate',
			'reminderDateTime',
			'reminderEnabled',
			'completedAt',
			'createdAt',
			'updatedAt',
			'labels',
			'effortCount',
			'reminderType',
			'lastNotificationId',
			'_synced',
			'_updatedAt'
		];
		for (const key of taskKeys) {
			expect(result).toHaveProperty(key);
		}
	});
});

describe('pbToProject', () => {
	const pbRecord = {
		id: 'p1',
		userId: 'u1',
		name: 'Work',
		description: 'Work-related tasks',
		color: 'blue',
		status: 'active',
		createdAt: '2024-01-01T00:00:00.000Z',
		updatedAt: '2024-06-15T12:00:00.000Z',
		sharedWith: ['u2', 'u3'],
		startDate: '2024-01-01',
		endDate: '2024-12-31',
		effortCount: 42
	};

	it('maps all fields from PB record', () => {
		const result = pbToProject(pbRecord);

		expect(result.id).toBe('p1');
		expect(result.userId).toBe('u1');
		expect(result.name).toBe('Work');
		expect(result.description).toBe('Work-related tasks');
		expect(result.color).toBe('blue');
		expect(result.status).toBe('active');
		expect(result.createdAt).toBe('2024-01-01T00:00:00.000Z');
		expect(result.updatedAt).toBe('2024-06-15T12:00:00.000Z');
		expect(result.sharedWith).toEqual(['u2', 'u3']);
		expect(result.startDate).toBe('2024-01-01');
		expect(result.endDate).toBe('2024-12-31');
		expect(result.effortCount).toBe(42);
	});

	it('sets defaults for missing fields', () => {
		const minimal = {
			id: 'p1',
			userId: 'u1',
			name: 'Project',
			updatedAt: '2024-06-15T12:00:00.000Z'
		};
		const result = pbToProject(minimal);
		expect(result.color).toBe('');
		expect(result.status).toBe('active');
	});

	it('derives _updatedAt from record.updatedAt', () => {
		const result = pbToProject(pbRecord);
		expect(result._updatedAt).toBe(new Date('2024-06-15T12:00:00.000Z').getTime());
	});

	it('has all ProjectRecord interface keys', () => {
		const result = pbToProject(pbRecord);
		const projectKeys: (keyof ProjectRecord)[] = [
			'id',
			'userId',
			'name',
			'description',
			'color',
			'status',
			'createdAt',
			'updatedAt',
			'sharedWith',
			'startDate',
			'endDate',
			'effortCount',
			'_synced',
			'_updatedAt'
		];
		for (const key of projectKeys) {
			expect(result).toHaveProperty(key);
		}
	});
});

describe('pbToCompletion', () => {
	const pbRecord = {
		id: 'c1',
		habitId: 'h1',
		userId: 'u1',
		localDate: '2026-06-11 00:00:00.000Z',
		completionCount: 3,
		completedAt: '2026-06-11T10:00:00.000Z',
		timezoneOffsetInMinutes: -240,
		createdAt: '2026-06-11T00:00:00.000Z',
		updatedAt: '2026-06-11T12:00:00.000Z'
	};

	it('maps completionCount to count', () => {
		const result = pbToCompletion(pbRecord);
		expect(result.count).toBe(3);
		expect((result as any).completionCount).toBeUndefined();
	});

	it('normalizes localDate to date-only', () => {
		const result = pbToCompletion(pbRecord);
		expect(result.localDate).toBe('2026-06-11');
	});

	it('maps all fields from PB record', () => {
		const result = pbToCompletion(pbRecord);

		expect(result.id).toBe('c1');
		expect(result.habitId).toBe('h1');
		expect(result.userId).toBe('u1');
		expect(result.completedAt).toBe('2026-06-11T10:00:00.000Z');
		expect(result.timezoneOffsetInMinutes).toBe(-240);
		expect(result.createdAt).toBe('2026-06-11T00:00:00.000Z');
		expect(result.updatedAt).toBe('2026-06-11T12:00:00.000Z');
	});

	it('falls back to record.count when completionCount missing', () => {
		const result = pbToCompletion({ ...pbRecord, completionCount: undefined, count: 3 });
		expect(result.count).toBe(3);
	});

	it('defaults count to 1 when neither completionCount nor count present', () => {
		const result = pbToCompletion({
			id: 'c1',
			habitId: 'h1',
			userId: 'u1',
			localDate: '2026-06-11',
			updatedAt: '2026-06-11T12:00:00.000Z'
		});
		expect(result.count).toBe(1);
	});

	it('derives _updatedAt from record.updatedAt', () => {
		const result = pbToCompletion(pbRecord);
		expect(result._updatedAt).toBe(new Date('2026-06-11T12:00:00.000Z').getTime());
	});

	it('has all HabitCompletionRecord interface keys', () => {
		const result = pbToCompletion(pbRecord);
		const completionKeys: (keyof HabitCompletionRecord)[] = [
			'id',
			'habitId',
			'userId',
			'localDate',
			'count',
			'completedAt',
			'timezoneOffsetInMinutes',
			'createdAt',
			'updatedAt',
			'_synced',
			'_updatedAt'
		];
		for (const key of completionKeys) {
			expect(result).toHaveProperty(key);
		}
	});
});

describe('recordToPBPayload', () => {
	it('strips id, _synced, _updatedAt', () => {
		const payload = recordToPBPayload('habits', {
			id: 'h1',
			name: 'Read',
			_synced: true,
			_updatedAt: 12345
		});
		expect(payload.id).toBeUndefined();
		expect(payload._synced).toBeUndefined();
		expect(payload._updatedAt).toBeUndefined();
		expect(payload.name).toBe('Read');
	});

	it('maps count to completionCount for habit_completions', () => {
		const payload = recordToPBPayload('habit_completions', {
			id: 'c1',
			habitId: 'h1',
			localDate: '2026-06-11',
			count: 3,
			completedAt: '2026-06-11T10:00:00.000Z',
			timezoneOffsetInMinutes: 0,
			_synced: true,
			_updatedAt: 12345
		});
		expect(payload.completionCount).toBe(3);
		expect((payload as any).count).toBeUndefined();
	});

	it('adds completedAt if missing for habit_completions', () => {
		vi.useFakeTimers();
		const now = new Date('2026-06-11T12:00:00.000Z');
		vi.setSystemTime(now);

		const payload = recordToPBPayload('habit_completions', {
			habitId: 'h1',
			localDate: '2026-06-11',
			count: 1,
			timezoneOffsetInMinutes: 0
		});
		expect(payload.completedAt).toBe('2026-06-11T12:00:00.000Z');

		vi.useRealTimers();
	});

	it('adds timezoneOffsetInMinutes if missing for habit_completions', () => {
		const payload = recordToPBPayload('habit_completions', {
			habitId: 'h1',
			localDate: '2026-06-11',
			count: 1,
			completedAt: '2026-06-11T10:00:00.000Z'
		});
		expect(payload.timezoneOffsetInMinutes).toBe(0);
	});

	it('does not add completedAt if already present for habit_completions', () => {
		const payload = recordToPBPayload('habit_completions', {
			habitId: 'h1',
			localDate: '2026-06-11',
			count: 1,
			completedAt: '2026-06-11T08:00:00.000Z',
			timezoneOffsetInMinutes: 0
		});
		expect(payload.completedAt).toBe('2026-06-11T08:00:00.000Z');
	});

	it('does not modify payload for non-completion tables', () => {
		const payload = recordToPBPayload('habits', {
			id: 'h1',
			name: 'Read',
			_synced: true,
			_updatedAt: 12345
		});
		expect(payload).toEqual({ name: 'Read' });
	});
});

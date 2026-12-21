import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import {
	PacedDB,
	db,
	type HabitRecord,
	type TaskRecord,
	type ProjectRecord,
	type HabitCompletionRecord,
	type SyncMeta
} from './schema';

describe('PacedDB Schema', () => {
	let testDb: PacedDB;

	beforeEach(async () => {
		testDb = new PacedDB('TestPacedDB');
		await testDb.open();
	});

	it('exports a PacedDB class', () => {
		expect(PacedDB).toBeDefined();
		expect(testDb).toBeInstanceOf(PacedDB);
	});

	it('exports a db singleton instance', () => {
		expect(db).toBeDefined();
		expect(db).toBeInstanceOf(PacedDB);
	});

	it('defines all required tables', () => {
		expect(testDb.tables).toHaveLength(6);
		const tableNames = testDb.tables.map((t) => t.name).sort();
		expect(tableNames).toEqual([
			'habitCompletions',
			'habits',
			'projects',
			'syncMeta',
			'syncQueue',
			'tasks'
		]);
	});

	it('habits table has correct schema fields', async () => {
		const record: HabitRecord = {
			id: 'test-id',
			userId: 'user-1',
			name: 'Test Habit',
			icon: '🧘',
			color: 'blue',
			dailyCompletionGoal: 1,
			weeklyCompletionGoal: 5,
			description: 'A test habit',
			isInverse: false,
			archived: false,
			_synced: true,
			_updatedAt: Date.now()
		};
		await testDb.habits.put(record);
		const retrieved = await testDb.habits.get('test-id');
		expect(retrieved).toEqual(record);
	});

	it('tasks table has correct schema fields', async () => {
		const record: TaskRecord = {
			id: 'task-1',
			userId: 'user-1',
			title: 'Test Task',
			description: 'A test task',
			status: 'todo',
			priority: 'medium',
			size: 'M',
			projectId: null,
			dueDate: null,
			reminderDateTime: null,
			reminderEnabled: false,
			_synced: true,
			_updatedAt: Date.now()
		};
		await testDb.tasks.put(record);
		const retrieved = await testDb.tasks.get('task-1');
		expect(retrieved).toEqual(record);
	});

	it('projects table has correct schema fields', async () => {
		const record: ProjectRecord = {
			id: 'proj-1',
			userId: 'user-1',
			name: 'Test Project',
			description: 'A test project',
			color: 'blue',
			status: 'active',
			_synced: true,
			_updatedAt: Date.now()
		};
		await testDb.projects.put(record);
		const retrieved = await testDb.projects.get('proj-1');
		expect(retrieved).toEqual(record);
	});

	it('habitCompletions table has correct schema fields', async () => {
		const record: HabitCompletionRecord = {
			id: 'comp-1',
			habitId: 'habit-1',
			userId: 'user-1',
			localDate: '2024-01-15',
			count: 1,
			_synced: true,
			_updatedAt: Date.now()
		};
		await testDb.habitCompletions.put(record);
		const retrieved = await testDb.habitCompletions.get('comp-1');
		expect(retrieved).toEqual(record);
	});

	it('syncMeta table supports key-value operations', async () => {
		await testDb.syncMeta.put({ key: 'bootstrapped', value: 'true' });
		await testDb.syncMeta.put({ key: 'last_sync_token', value: '2024-01-15T00:00:00Z' });
		const bootstrapped = await testDb.syncMeta.get('bootstrapped');
		expect(bootstrapped?.value).toBe('true');
		const token = await testDb.syncMeta.get('last_sync_token');
		expect(token?.value).toBe('2024-01-15T00:00:00Z');
	});

	it('syncQueue table supports auto-incrementing ids', async () => {
		const item1 = await testDb.syncQueue.add({
			op: 'create',
			table: 'habits',
			recordId: 'habit-1',
			payload: { name: 'Test' },
			timestamp: Date.now(),
			retries: 0,
			status: 'pending'
		});
		const item2 = await testDb.syncQueue.add({
			op: 'update',
			table: 'tasks',
			recordId: 'task-1',
			payload: { title: 'Updated' },
			timestamp: Date.now(),
			retries: 0,
			status: 'pending'
		});
		expect(item1).toBe(1);
		expect(item2).toBe(2);
		const all = await testDb.syncQueue.toArray();
		expect(all).toHaveLength(2);
	});
});

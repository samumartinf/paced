import { describe, it, expect } from 'vitest';
import {
	EXPORT_FORMAT,
	EXPORT_VERSION,
	buildExport,
	countsOf,
	exportFileName,
	planImport,
	plannedCounts,
	serialiseExport,
	type ExportSource,
	type PacedExport
} from './export-import';
import type { HabitRecord, TaskRecord, ProjectRecord, HabitCompletionRecord } from '$lib/db/schema';

const HABIT = {
	id: 'habit0000000001',
	userId: 'user00000000001',
	name: 'Meditate',
	icon: 'activity',
	color: 'purple',
	dailyCompletionGoal: 1,
	weeklyCompletionGoal: 5,
	schedule: { freq: 'weekly', days: [1, 2, 3, 4, 5] },
	description: '',
	isInverse: false,
	archived: false,
	orderIndex: 0,
	streak: 3,
	lastCompletedAt: '2026-01-05T07:40:00.000Z',
	reminderEnabled: true,
	reminderTime: '07:30',
	reminderTimezone: 'Europe/London',
	projectId: 'project000000001',
	lastNotificationId: 42,
	createdAt: '2026-01-04T08:10:00.000Z',
	updatedAt: '2026-01-05T07:40:00.000Z',
	_synced: true,
	_updatedAt: 1769750000000
} satisfies HabitRecord;

const PROJECT = {
	id: 'project000000001',
	userId: 'user00000000001',
	name: 'Health',
	description: '',
	color: 'emerald',
	status: 'active',
	sharedWith: ['other@example.com'],
	effortCount: 2,
	createdAt: '2026-01-04T08:10:00.000Z',
	updatedAt: '2026-01-04T08:10:00.000Z',
	_synced: true,
	_updatedAt: 1769750000000
} satisfies ProjectRecord;

const TASK = {
	id: 'task00000000001',
	userId: 'user00000000001',
	title: 'Book dentist',
	description: '',
	status: 'todo',
	priority: 'medium',
	size: 'S',
	projectId: 'project000000001',
	dueDate: '2026-01-08T00:00:00.000Z',
	reminderEnabled: true,
	reminderDateTime: '2026-01-07T09:00:00.000Z',
	reminderType: 'day_before',
	effortCount: 1,
	completedAt: null,
	lastNotificationId: 7,
	createdAt: '2026-01-04T08:12:00.000Z',
	updatedAt: '2026-01-04T08:12:00.000Z',
	_synced: true,
	_updatedAt: 1769750000000
} satisfies TaskRecord;

const COMPLETION = {
	id: 'completion0000001',
	habitId: 'habit0000000001',
	userId: 'user00000000001',
	localDate: '2026-01-05',
	count: 1,
	completedAt: '2026-01-05T07:40:00.000Z',
	timezoneOffsetInMinutes: 0,
	createdAt: '2026-01-05T07:40:00.000Z',
	updatedAt: '2026-01-05T07:40:00.000Z',
	_synced: true,
	_updatedAt: 1769750000000
} satisfies HabitCompletionRecord;

const SOURCE: ExportSource = {
	projects: [PROJECT],
	habits: [HABIT],
	tasks: [TASK],
	completions: [COMPLETION]
};

describe('buildExport', () => {
	const exp = buildExport(SOURCE, { app: '0.1.44', now: new Date('2026-12-28T20:15:04.221Z') });

	it('writes the envelope and the counts', () => {
		expect(exp.format).toBe(EXPORT_FORMAT);
		expect(exp.version).toBe(EXPORT_VERSION);
		expect(exp.app).toBe('0.1.44');
		expect(exp.exportedAt).toBe('2026-12-28T20:15:04.221Z');
		expect(exp.counts).toEqual({ projects: 1, habits: 1, habitCompletions: 1, tasks: 1 });
	});

	it('never exports account, device or sharing fields', () => {
		const text = serialiseExport(exp);
		for (const field of [
			'userId',
			'_synced',
			'_updatedAt',
			'lastNotificationId',
			'sharedWith',
			'streak',
			'lastCompletedAt'
		]) {
			expect(text).not.toContain(`"${field}"`);
		}
		expect(text).not.toContain('user00000000001');
		expect(text).not.toContain('other@example.com');
	});

	it('keeps the ids and the fields the app needs', () => {
		expect(exp.data.habits[0]).toMatchObject({
			id: 'habit0000000001',
			name: 'Meditate',
			color: 'purple',
			dailyCompletionGoal: 1,
			schedule: { freq: 'weekly', days: [1, 2, 3, 4, 5] },
			projectId: 'project000000001'
		});
		expect(exp.data.tasks[0]).toMatchObject({
			id: 'task00000000001',
			title: 'Book dentist',
			status: 'todo',
			priority: 'medium',
			size: 'S',
			projectId: 'project000000001'
		});
		expect(exp.data.habitCompletions[0]).toMatchObject({
			id: 'completion0000001',
			habitId: 'habit0000000001',
			localDate: '2026-01-05',
			count: 1
		});
		expect(exp.data.projects[0]).toMatchObject({ id: 'project000000001', name: 'Health' });
	});

	it('orders records oldest first so creation order survives the import', () => {
		const late = {
			...HABIT,
			id: 'habit0000000002',
			name: 'Late',
			createdAt: '2026-02-01T00:00:00.000Z'
		};
		const early = {
			...HABIT,
			id: 'habit0000000003',
			name: 'Early',
			createdAt: '2025-12-01T00:00:00.000Z'
		};
		const sorted = buildExport({ ...SOURCE, habits: [late, early] });
		expect(sorted.data.habits.map((h) => h.name)).toEqual(['Early', 'Late']);
	});

	it('builds the file name from the date', () => {
		expect(exportFileName(new Date(2026, 11, 28))).toBe('paced-export-2026-12-28.json');
	});

	it('countsOf matches the arrays', () => {
		expect(countsOf(exp.data)).toEqual(exp.counts);
	});
});

describe('planImport', () => {
	const exp = buildExport(SOURCE, { app: '0.1.44', now: new Date('2026-12-28T20:15:04.221Z') });

	it('accepts its own export and round-trips counts', () => {
		const plan = planImport(JSON.parse(JSON.stringify(exp)));
		expect(plan.ok).toBe(true);
		expect(plan.error).toBeUndefined();
		expect(plan.app).toBe('0.1.44');
		expect(plan.exportedAt).toBe('2026-12-28T20:15:04.221Z');
		expect(plan.counts).toEqual({ projects: 1, habits: 1, habitCompletions: 1, tasks: 1 });
		expect(plannedCounts(plan)).toEqual(plan.counts);
		expect(plan.skipped).toEqual([]);
	});

	it('carries completedAt only for done tasks', () => {
		const done = JSON.parse(JSON.stringify(exp));
		done.data.tasks[0].status = 'done';
		done.data.tasks[0].completedAt = '2026-01-06T09:30:00.000Z';
		const planDone = planImport(done);
		expect(planDone.ok).toBe(true);
		expect(planDone.tasks[0].payload.completedAt).toBe('2026-01-06T09:30:00.000Z');

		const open = JSON.parse(JSON.stringify(exp));
		open.data.tasks[0].status = 'todo';
		open.data.tasks[0].completedAt = '2026-01-06T09:30:00.000Z';
		const planOpen = planImport(open);
		expect(planOpen.ok).toBe(true);
		expect(planOpen.tasks[0].payload.completedAt).toBeUndefined();
	});

	it('keeps source ids aside and builds payloads without ids or account fields', () => {
		const plan = planImport(exp);
		expect(plan.projects[0].sourceId).toBe('project000000001');
		expect(plan.habits[0].sourceId).toBe('habit0000000001');
		expect(plan.tasks[0].sourceId).toBe('task00000000001');
		expect(plan.completions[0].sourceId).toBe('completion0000001');
		for (const record of [...plan.projects, ...plan.habits, ...plan.tasks, ...plan.completions]) {
			expect(record.payload).not.toHaveProperty('id');
			expect(record.payload).not.toHaveProperty('userId');
		}
		expect(plan.habits[0].payload).toMatchObject({
			name: 'Meditate',
			color: 'purple',
			dailyCompletionGoal: 1,
			schedule: { freq: 'weekly', days: [1, 2, 3, 4, 5] },
			reminderEnabled: true,
			reminderTime: '07:30',
			reminderTimezone: 'Europe/London',
			projectId: 'project000000001'
		});
		expect(plan.tasks[0].payload).toMatchObject({
			title: 'Book dentist',
			status: 'todo',
			priority: 'medium',
			size: 'S',
			projectId: 'project000000001',
			reminderType: 'day_before'
		});
		expect(plan.completions[0].payload).toMatchObject({
			habitId: 'habit0000000001',
			localDate: '2026-01-05',
			count: 1,
			completedAt: '2026-01-05T07:40:00.000Z'
		});
	});

	it('rejects files that are not Paced exports', () => {
		expect(planImport(null).ok).toBe(false);
		expect(planImport('text').error).toBe('not_paced');
		expect(planImport({ format: 'other', version: 1, data: {} }).error).toBe('not_paced');
		expect(planImport({ format: EXPORT_FORMAT }).error).toBe('bad_version');
		expect(planImport({ format: EXPORT_FORMAT, version: 0, data: {} }).error).toBe('bad_version');
		expect(planImport({ format: EXPORT_FORMAT, version: 2, data: {} }).ok).toBe(false);
		expect(planImport({ format: EXPORT_FORMAT, version: 2, data: {} }).error).toBe('bad_version');
		expect(planImport({ format: EXPORT_FORMAT, version: 1, data: [] }).error).toBe('bad_structure');
		expect(planImport({ format: EXPORT_FORMAT, version: 1, data: { habits: 'x' } }).error).toBe(
			'bad_structure'
		);
		// A failed plan has nothing to write.
		const bad = planImport({ format: 'nope' });
		expect(bad.projects).toEqual([]);
		expect(bad.habits).toEqual([]);
		expect(bad.tasks).toEqual([]);
		expect(bad.completions).toEqual([]);
	});

	it('treats an envelope without data tables as an empty but valid file', () => {
		const plan = planImport({ format: EXPORT_FORMAT, version: 1, data: {} });
		expect(plan.ok).toBe(true);
		expect(plannedCounts(plan)).toEqual({ projects: 0, habits: 0, habitCompletions: 0, tasks: 0 });
	});

	it('skips records missing their required fields, with a reason', () => {
		const plan = planImport({
			format: EXPORT_FORMAT,
			version: 1,
			data: {
				projects: [{ id: 'p1' }, { id: 'p2', name: 'Fine' }, { name: 'No id' }],
				habits: [{ id: 'h1' }, { id: 'h2', name: 'No colour' }],
				tasks: [
					{ id: 't1', title: '' },
					{ id: 't2', title: 'Ok' }
				],
				habitCompletions: [
					{ id: 'c1', habitId: 'h2' },
					{ id: 'c2', habitId: 'missing', localDate: '2026-01-01' }
				]
			}
		});
		expect(plan.projects.map((p) => p.sourceId)).toEqual(['p2']);
		expect(plan.habits.map((h) => h.sourceId)).toEqual(['h2']);
		expect(plan.habits[0].payload.color).toBe('purple');
		expect(plan.tasks.map((t) => t.sourceId)).toEqual(['t2']);
		expect(plan.completions).toEqual([]);
		expect(plan.skipped.length).toBeGreaterThanOrEqual(5);
		expect(plan.skipped.some((s) => s.includes('missing name'))).toBe(true);
		expect(plan.skipped.some((s) => s.includes('missing localDate'))).toBe(true);
	});

	it('skips duplicate ids inside one file', () => {
		const plan = planImport({
			format: EXPORT_FORMAT,
			version: 1,
			data: {
				tasks: [
					{ id: 'same', title: 'One' },
					{ id: 'same', title: 'Two' }
				]
			}
		});
		expect(plan.tasks).toHaveLength(1);
		expect(plan.tasks[0].payload.title).toBe('One');
		expect(plan.skipped.some((s) => s.includes('duplicate id'))).toBe(true);
	});

	it('clamps unknown enum values to defaults instead of rejecting the record', () => {
		const plan = planImport({
			format: EXPORT_FORMAT,
			version: 1,
			data: {
				habits: [{ id: 'h1', name: 'Colour', color: 'chartreuse', dailyCompletionGoal: 99 }],
				tasks: [
					{
						id: 't1',
						title: 'Weird',
						status: 'exploded',
						priority: 'critical',
						size: 'XXL',
						reminderType: 'tomorrow'
					}
				]
			}
		});
		expect(plan.habits[0].payload.color).toBe('purple');
		expect(plan.habits[0].payload.dailyCompletionGoal).toBe(5);
		expect(plan.tasks[0].payload.status).toBe('todo');
		expect(plan.tasks[0].payload.priority).toBe('medium');
		expect(plan.tasks[0].payload.size).toBeUndefined();
		expect(plan.tasks[0].payload.reminderType).toBeUndefined();
		expect(plan.ok).toBe(true);
	});

	it('unlinks references to projects that are not in the file', () => {
		const plan = planImport({
			format: EXPORT_FORMAT,
			version: 1,
			data: {
				habits: [{ id: 'h1', name: 'H', projectId: 'ghost' }],
				tasks: [{ id: 't1', title: 'T', projectId: 'ghost' }]
			}
		});
		expect(plan.habits[0].payload.projectId).toBeNull();
		expect(plan.tasks[0].payload.projectId).toBeNull();
		expect(plan.skipped.some((s) => s.includes('ghost'))).toBe(true);
	});

	it('normalises a malformed schedule back to daily (never stores junk)', () => {
		const plan = planImport({
			format: EXPORT_FORMAT,
			version: 1,
			data: { habits: [{ id: 'h1', name: 'H', schedule: { freq: 'weekly', days: [] } }] }
		});
		expect(plan.habits[0].payload.schedule).toEqual({ freq: 'daily' });
		const noSchedule = planImport({
			format: EXPORT_FORMAT,
			version: 1,
			data: { habits: [{ id: 'h1', name: 'H' }] }
		});
		expect(noSchedule.habits[0].payload.schedule).toBeNull();
	});

	it('is deterministic: plan(export(x)) preserves names and counts', () => {
		const plan = planImport(JSON.parse(serialiseExport(exp)) as PacedExport);
		expect(plan.projects.map((p) => p.payload.name)).toEqual(['Health']);
		expect(plan.habits.map((h) => h.payload.name)).toEqual(['Meditate']);
		expect(plan.tasks.map((t) => t.payload.title)).toEqual(['Book dentist']);
		expect(plan.completions).toHaveLength(1);
	});
});

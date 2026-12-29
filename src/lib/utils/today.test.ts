import { describe, it, expect } from 'vitest';
import {
	addDays,
	buildToday,
	dateKeyOf,
	dayOffset,
	priorityRank,
	rotationBase,
	rotationOrder
} from './today';

const TODAY = new Date(2026, 11, 28, 9, 0, 0); // Monday 28 Dec 2026, local
const TODAY_KEY = '2026-12-28';

function task(over: Record<string, unknown>) {
	return {
		id: 'x',
		status: 'todo',
		priority: 'medium',
		dueDate: null as string | null,
		completedAt: null as string | null,
		createdAt: '2026-11-01T00:00:00.000Z',
		...over
	};
}

const TASKS = [
	task({ id: 'overdue_high', priority: 'high', dueDate: '2026-12-19' }),
	task({ id: 'overdue_low', priority: 'low', dueDate: '2026-12-20' }),
	task({ id: 'due_a', dueDate: TODAY_KEY, createdAt: '2026-11-01T00:00:00.000Z' }),
	task({ id: 'due_b', dueDate: TODAY_KEY, createdAt: '2026-11-02T00:00:00.000Z' }),
	task({ id: 'due_high', priority: 'urgent', dueDate: TODAY_KEY }),
	task({ id: 'up_1', priority: 'high', dueDate: '2026-12-30' }),
	task({ id: 'up_edge', dueDate: '2027-01-04' }), // today + 7 → still Coming up
	task({ id: 'far', dueDate: '2027-01-05' }), // today + 8 → out
	task({ id: 'undated' }),
	task({ id: 'done_today', status: 'done', completedAt: '2026-12-28T09:00:00.000Z' }),
	task({ id: 'done_old', status: 'done', completedAt: '2026-12-27T09:00:00.000Z' }),
	task({ id: 'done_no_stamp', status: 'done', completedAt: null }),
	task({ id: 'archived', status: 'archived', dueDate: TODAY_KEY })
];

const HABITS = [
	{ id: 'h1', name: 'Meditate', dailyCompletionGoal: 1, orderIndex: 1, archived: false },
	{ id: 'h2', name: 'Stretch', dailyCompletionGoal: 2, orderIndex: 2, archived: false },
	{ id: 'h3', name: 'Gone', dailyCompletionGoal: 1, orderIndex: 0, archived: true },
	{
		id: 'h4',
		name: 'Monday run',
		dailyCompletionGoal: 1,
		orderIndex: 0,
		archived: false,
		schedule: { freq: 'weekly', days: [1] }
	},
	{
		id: 'h5',
		name: 'Tuesday swim',
		dailyCompletionGoal: 1,
		orderIndex: 3,
		archived: false,
		schedule: { freq: 'weekly', days: [2] }
	}
];

const COMPLETIONS = {
	h2: [
		{ localDate: TODAY_KEY, count: 1, completedAt: '2026-12-28T07:00:00.000Z' },
		{ localDate: TODAY_KEY, count: 1, completedAt: '2026-12-28T08:00:00.000Z' }
	]
};

function build(over: Partial<Parameters<typeof buildToday>[0]> = {}) {
	return buildToday({
		tasks: TASKS,
		habits: HABITS,
		completions: COMPLETIONS,
		today: TODAY,
		...over
	});
}

describe('dateKeyOf / addDays / priorityRank', () => {
	it('reads date-only and timestamp values as local day keys', () => {
		expect(dateKeyOf('2026-12-28')).toBe('2026-12-28');
		expect(dateKeyOf('2026-12-28T09:00:00.000Z')).toBe('2026-12-28');
		expect(dateKeyOf(null)).toBe('');
	});

	it('adds days across month and year boundaries', () => {
		expect(addDays('2026-12-28', 7)).toBe('2027-01-04');
		expect(addDays('2026-12-28', -1)).toBe('2026-12-27');
		expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
	});

	it('ranks priority urgent > high > medium > low', () => {
		expect(priorityRank('urgent')).toBeGreaterThan(priorityRank('high'));
		expect(priorityRank('high')).toBeGreaterThan(priorityRank('medium'));
		expect(priorityRank('medium')).toBeGreaterThan(priorityRank('low'));
		expect(priorityRank(null)).toBe(0);
	});
});

describe('buildToday — sections', () => {
	it('puts open tasks in Overdue / Due today / Coming up (next 7 days) and nowhere else', () => {
		const v = build();
		expect(v.overdue.map((t) => t.id)).toEqual(['overdue_high', 'overdue_low']);
		expect(v.dueToday.map((t) => t.id)).toEqual(['due_high', 'due_a', 'due_b']);
		expect(v.comingUp.map((t) => t.id)).toEqual(['up_1', 'up_edge']);
		const all = [...v.overdue, ...v.dueToday, ...v.comingUp].map((t) => t.id);
		expect(all).not.toContain('far');
		expect(all).not.toContain('undated');
		expect(all).not.toContain('done_today');
		expect(all).not.toContain('done_old');
		expect(all).not.toContain('archived');
	});

	it('lists open habits by orderIndex: due and below goal only', () => {
		const v = build();
		expect(v.habits.map((h) => h.id)).toEqual(['h4', 'h1']);
	});

	it('builds Done today from completedAt, not from updatedAt', () => {
		const v = build();
		expect(v.done.map((d) => d.key)).toEqual(['task:done_today', 'habit:h2']);
		expect(v.doneTodayCount).toBe(2);
		// completedAt set, but on another day → not today
		expect(v.done.map((d) => d.key)).not.toContain('task:done_old');
		// done without a completion time → not today (pre-release done tasks)
		expect(v.done.map((d) => d.key)).not.toContain('task:done_no_stamp');
	});

	it('orders Done today newest first across tasks and habits', () => {
		const v = build({
			tasks: [task({ id: 'late', status: 'done', completedAt: '2026-12-28T11:00:00.000Z' })],
			habits: []
		});
		expect(v.done.map((d) => d.key)).toEqual(['task:late']);
		const both = build();
		// habit's last completion was 08:00, the task's 09:00
		expect(both.done[0].key).toBe('task:done_today');
	});

	it('is empty when nothing is open or done', () => {
		const v = buildToday({
			tasks: [task({ id: 'undated' })],
			habits: [],
			completions: {},
			today: TODAY
		});
		expect(v.overdue).toEqual([]);
		expect(v.dueToday).toEqual([]);
		expect(v.comingUp).toEqual([]);
		expect(v.habits).toEqual([]);
		expect(v.done).toEqual([]);
		expect(v.doneTodayCount).toBe(0);
	});
});

describe('buildToday — rotation', () => {
	it('off: equal-priority tasks keep createdAt order', () => {
		expect(build().dueToday.map((t) => t.id)).toEqual(['due_high', 'due_a', 'due_b']);
	});

	it('on: never crosses priority tiers or sections', () => {
		for (let d = 0; d < 30; d++) {
			const day = new Date(2026, 11, 28 + d, 9, 0, 0);
			const v = buildToday({
				tasks: TASKS,
				habits: HABITS,
				completions: COMPLETIONS,
				today: day,
				rotate: true,
				userId: 'u1'
			});
			// due_high is urgent and must stay first among due today
			const dueIds = v.dueToday.map((t) => t.id);
			if (dueIds.includes('due_high')) expect(dueIds[0]).toBe('due_high');
			// high overdue always before low overdue
			const od = v.overdue.map((t) => t.id);
			if (od.includes('overdue_high') && od.includes('overdue_low')) {
				expect(od.indexOf('overdue_high')).toBeLessThan(od.indexOf('overdue_low'));
			}
		}
	});

	it('on: the order changes across days but is stable within a day', () => {
		const a1 = build({ rotate: true, userId: 'u1' }).dueToday.map((t) => t.id);
		const a2 = build({ rotate: true, userId: 'u1' }).dueToday.map((t) => t.id);
		expect(a1).toEqual(a2);
		const orders = new Set<string>();
		for (let d = 0; d < 20; d++) {
			const v = buildToday({
				tasks: TASKS,
				habits: HABITS,
				completions: COMPLETIONS,
				today: new Date(2026, 11, 28 + d, 9, 0, 0),
				rotate: true,
				userId: 'u1'
			});
			orders.add(v.dueToday.map((t) => t.id).join(','));
		}
		expect(orders.size).toBeGreaterThan(1);
	});

	it('does not depend on the user id for correctness: different users are each stable', () => {
		const u1 = build({ rotate: true, userId: 'u1' }).dueToday.map((t) => t.id);
		const u2 = build({ rotate: true, userId: 'u2' }).dueToday.map((t) => t.id);
		expect(new Set(u1)).toEqual(new Set(u2));
		expect(u1.length).toBe(u2.length);
	});
});

describe('rotation helpers', () => {
	const items = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id }));

	it('is deterministic and a rotation of one fixed sequence', () => {
		const first = rotationOrder(items, 'u1', '2026-12-28').map((i) => i.id);
		const base = [...items]
			.sort(
				(a, b) => rotationBase('u1', a.id) - rotationBase('u1', b.id) || a.id.localeCompare(b.id)
			)
			.map((i) => i.id);
		const offset = first.indexOf(base[0]);
		expect(offset).toBeGreaterThanOrEqual(0);
		expect([...first.slice(offset), ...first.slice(0, offset)]).toEqual(base);
	});

	it('gives every item a turn at the top', () => {
		const tops = new Set<string>();
		for (let d = 0; d < 60; d++) {
			const day = addDays('2026-12-28', d);
			tops.add(rotationOrder(items, 'u1', day)[0].id);
		}
		expect(tops.size).toBe(items.length);
	});

	it('dayOffset is stable for a day and varies across days', () => {
		expect(dayOffset('u1', '2026-12-28')).toBe(dayOffset('u1', '2026-12-28'));
		const seen = new Set<number>();
		for (let d = 0; d < 10; d++) seen.add(dayOffset('u1', addDays('2026-12-28', d)));
		expect(seen.size).toBeGreaterThan(1);
	});
});

import 'fake-indexeddb/auto';
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn().mockResolvedValue(undefined) }));

import { invoke } from '@tauri-apps/api/core';
import {
	WIDGET_MAX_HABITS,
	WIDGET_MAX_TASKS,
	WIDGET_SNAPSHOT_HASH_KEY,
	buildWidgetSnapshot,
	composeWidgetSnapshot,
	hashWidgetSnapshot,
	hasWidgetBridge,
	parseSnapshotDate,
	resetWidgetSyncState,
	rgbToHex,
	writeWidgetSnapshotPayload,
	type WidgetSnapshotSource
} from './widget-snapshot';
import type { HabitCompletionRecord, HabitRecord, TaskRecord } from '$lib/db/schema';
import { db } from '$lib/db/schema';

// Wednesday 23 Dec 2026, local noon — same "today" as the spec's demo numbers
const TODAY = new Date(2026, 11, 23, 12, 0, 0);

const habit = (over: Partial<HabitRecord> & { id: string; name: string }): HabitRecord => ({
	userId: 'u1',
	icon: 'activity',
	color: 'green',
	dailyCompletionGoal: 1,
	weeklyCompletionGoal: 7,
	description: '',
	isInverse: false,
	archived: false,
	_synced: true,
	_updatedAt: 0,
	...over
});

const completion = (
	habitId: string,
	localDate: string,
	count = 1,
	id = `c-${habitId}-${localDate}-${count}`
): HabitCompletionRecord => ({
	id,
	habitId,
	userId: 'u1',
	localDate,
	count,
	_synced: true,
	_updatedAt: 0
});

const task = (over: Partial<TaskRecord> & { id: string; title: string }): TaskRecord => ({
	userId: 'u1',
	description: '',
	status: 'todo',
	priority: 'medium',
	size: 'M',
	projectId: null,
	dueDate: null,
	reminderDateTime: null,
	reminderEnabled: false,
	_synced: true,
	_updatedAt: 0,
	...over
});

/** Local wall-clock time on 2026-12-23 as the PocketBase string the app stores */
function pbDate(y: number, m: number, d: number, h = 0, min = 0): string {
	return new Date(y, m - 1, d, h, min, 0).toISOString().replace('T', ' ');
}

// The spec's demo set (docs/design/widgets.md §3.1) with one extra habit to prove the 6-cap
const source: WidgetSnapshotSource = {
	habits: [
		habit({ id: 'h1', name: 'Gym', icon: 'dumbbell', color: 'green', orderIndex: 0 }),
		habit({ id: 'h2', name: 'Read', icon: 'book-open', color: 'blue', orderIndex: 1 }),
		habit({ id: 'h3', name: 'Journal', icon: 'pen-line', color: 'purple', orderIndex: 2 }),
		habit({
			id: 'h4',
			name: 'Water',
			icon: 'droplet',
			color: 'cyan',
			dailyCompletionGoal: 4,
			orderIndex: 3
		}),
		habit({ id: 'h5', name: 'Stretch', icon: 'activity', color: 'orange', orderIndex: 4 }),
		habit({ id: 'h6', name: 'Meditate', icon: 'moon', color: 'indigo', orderIndex: 5 }),
		habit({ id: 'h7', name: 'Sleep', icon: 'moon', color: 'slate', orderIndex: 6 }),
		// archived: excluded everywhere, including counts
		habit({ id: 'h8', name: 'Old habit', archived: true, orderIndex: 7 })
	],
	completions: [
		// today (23rd): gym done, journal done, water 2 of 4, meditate done → 3 of 7 habits done
		completion('h1', '2026-12-23'),
		completion('h3', '2026-12-23'),
		completion('h4', '2026-12-23', 2),
		completion('h6', '2026-12-23'),
		// 22nd: everything done
		completion('h1', '2026-12-22'),
		completion('h2', '2026-12-22'),
		completion('h3', '2026-12-22'),
		completion('h4', '2026-12-22', 4),
		completion('h5', '2026-12-22'),
		completion('h6', '2026-12-22'),
		completion('h7', '2026-12-22'),
		// 20th: partial (only gym + 1 of 4 water)
		completion('h1', '2026-12-20'),
		completion('h4', '2026-12-20', 1),
		// 19th: done for two habits only → partial day
		completion('h1', '2026-12-19'),
		completion('h2', '2026-12-19'),
		// streak for gym: 19, 20, 21 (not logged → break) → only 2? see streak test below
		completion('h1', '2026-12-21')
	],
	tasks: [
		task({
			id: 't1',
			title: 'Send invoice',
			priority: 'high',
			dueDate: pbDate(2026, 12, 23, 9, 30)
		}),
		task({
			id: 't2',
			title: 'Book dentist',
			priority: 'medium',
			dueDate: pbDate(2026, 12, 23, 18, 0)
		}),
		task({ id: 't3', title: 'Review PR #71', priority: 'low' }), // no due date
		task({
			id: 't4',
			title: 'Pay rent', // overdue, yesterday 10:00
			priority: 'urgent',
			dueDate: pbDate(2026, 12, 22, 10, 0)
		}),
		task({
			id: 't5',
			title: 'Archived thing',
			status: 'archived',
			dueDate: pbDate(2026, 12, 23, 8, 0)
		}),
		task({
			id: 't6',
			title: 'Done thing',
			status: 'done',
			dueDate: pbDate(2026, 12, 23, 8, 0)
		}),
		task({
			id: 't7',
			title: 'Anytime today', // due date without a time of day
			priority: 'low',
			dueDate: pbDate(2026, 12, 23, 0, 0)
		})
	]
};

const snapshot = composeWidgetSnapshot(source, { today: TODAY, locale: 'en' });

describe('composeWidgetSnapshot', () => {
	it('emits the versioned, dated envelope', () => {
		expect(snapshot.v).toBe(1);
		expect(snapshot.localDate).toBe('2026-12-23');
		expect(snapshot.locale).toBe('en');
		expect(snapshot.generatedAt).toBe(TODAY.toISOString());
	});

	it('keeps non-archived habits by orderIndex and caps at 6', () => {
		expect(snapshot.habits.map((h) => h.id)).toEqual(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
		expect(snapshot.habits).toHaveLength(WIDGET_MAX_HABITS);
		expect(snapshot.habits.some((h) => h.id === 'h8')).toBe(false);
	});

	it('computes today’s count/done per habit with hex colours and goals', () => {
		const water = snapshot.habits.find((h) => h.id === 'h4')!;
		expect(water).toMatchObject({
			name: 'Water',
			icon: 'droplet',
			goal: 4,
			count: 2,
			done: false
		});
		expect(water.color).toMatch(/^#[0-9a-f]{6}$/);
		const gym = snapshot.habits.find((h) => h.id === 'h1')!;
		expect(gym).toMatchObject({ goal: 1, count: 1, done: true });
		const read = snapshot.habits.find((h) => h.id === 'h2')!;
		expect(read).toMatchObject({ count: 0, done: false });
	});

	it('counts over every habit and task, not the truncated lists', () => {
		expect(snapshot.counts.habitsTotal).toBe(7);
		expect(snapshot.counts.habitsDone).toBe(3); // gym, journal, meditate
		expect(snapshot.counts.tasksDueToday).toBe(3); // t1, t2, t7 (done/archived excluded)
		expect(snapshot.counts.tasksOverdue).toBe(1); // t4
	});

	it('builds the week: seven days ending today, oldest first', () => {
		expect(snapshot.week).toHaveLength(7);
		expect(snapshot.week[0].date).toBe('2026-12-17');
		expect(snapshot.week[6].date).toBe('2026-12-23');
		const byDate = Object.fromEntries(snapshot.week.map((d) => [d.date, d]));
		expect(byDate['2026-12-23'].state).toBe('partial'); // 3 of 7 habits done
		expect(byDate['2026-12-23'].intensity).toBeCloseTo(0.5, 2); // 1+1+2+1 = 5 of 10 units
		expect(byDate['2026-12-22'].state).toBe('done');
		expect(byDate['2026-12-21'].state).toBe('partial'); // only gym
		expect(byDate['2026-12-18'].state).toBe('missed');
	});

	it('lists up to 3 pending tasks due today or overdue, earliest first, then priority', () => {
		expect(snapshot.tasks).toHaveLength(WIDGET_MAX_TASKS);
		// t4 overdue (yesterday 10:00) → t7 today at 00:00 (no time) → t1 today 09:30
		expect(snapshot.tasks.map((t) => t.id)).toEqual(['t4', 't7', 't1']);
		expect(snapshot.nextTask?.id).toBe('t4');
		expect(snapshot.tasks[1]).toEqual({
			id: 't7',
			title: 'Anytime today',
			due: null,
			priority: 'low'
		});
		expect(snapshot.tasks[2]).toEqual({
			id: 't1',
			title: 'Send invoice',
			due: '09:30',
			priority: 'high'
		});
		// no due date, done, archived, or past the cap are all out
		expect(snapshot.tasks.some((t) => ['t2', 't3', 't5', 't6'].includes(t.id))).toBe(false);
	});

	it('shows a time only when the due date has one', () => {
		const todayOnly = composeWidgetSnapshot(
			{
				habits: [],
				completions: [],
				tasks: [task({ id: 'x', title: 'Midnight', dueDate: pbDate(2026, 12, 23, 0, 0) })]
			},
			{ today: TODAY, locale: 'en' }
		);
		expect(todayOnly.nextTask).toEqual({
			id: 'x',
			title: 'Midnight',
			due: null,
			priority: 'medium'
		});
	});

	it('nulls nextTask and still emits counts when nothing is due', () => {
		const empty = composeWidgetSnapshot(
			{ habits: [], completions: [], tasks: [] },
			{
				today: TODAY,
				locale: 'en'
			}
		);
		expect(empty.nextTask).toBeNull();
		expect(empty.tasks).toEqual([]);
		expect(empty.week.every((d) => d.state === 'missed')).toBe(true);
		expect(empty.counts).toEqual({
			habitsDone: 0,
			habitsTotal: 0,
			tasksDueToday: 0,
			tasksOverdue: 0
		});
	});

	it('carries a real streak for habits', () => {
		const gym = snapshot.habits.find((h) => h.id === 'h1')!;
		// gym: 19, 20, 21, 22, 23 all logged → 5
		expect(gym.streak).toBe(5);
		const water = snapshot.habits.find((h) => h.id === 'h4')!;
		// water: 21 missed, so the goal-met chain is only the 22nd… today (2 of 4, not met) → 1
		expect(water.streak).toBe(1);
	});

	it('stays under the 4 KB size cap', () => {
		expect(JSON.stringify(snapshot).length).toBeLessThan(4096);
	});
});

describe('snapshot helpers', () => {
	it('rgbToHex converts the palette output and passes hex through', () => {
		expect(rgbToHex('rgb(34, 197, 94)')).toBe('#22c55e');
		expect(rgbToHex('rgb(59, 130, 246)')).toBe('#3b82f6');
		expect(rgbToHex('rgb(255, 215, 0)')).toBe('#ffd700');
		expect(rgbToHex('#a1b2c3')).toBe('#a1b2c3');
		expect(rgbToHex('nonsense')).toBe('#6b7280');
	});

	it('parseSnapshotDate reads PocketBase dates and bare local dates', () => {
		const pb = parseSnapshotDate(pbDate(2026, 12, 23, 9, 30))!;
		expect([pb.getDate(), pb.getHours(), pb.getMinutes()]).toEqual([23, 9, 30]);
		const bare = parseSnapshotDate('2026-12-23')!;
		expect([bare.getDate(), bare.getHours(), bare.getMinutes()]).toEqual([23, 0, 0]);
		expect(parseSnapshotDate(null)).toBeNull();
		expect(parseSnapshotDate('not a date')).toBeNull();
	});

	it('hashWidgetSnapshot is deterministic and changes with the payload', () => {
		expect(hashWidgetSnapshot('{"a":1}')).toBe(hashWidgetSnapshot('{"a":1}'));
		expect(hashWidgetSnapshot('{"a":1}')).not.toBe(hashWidgetSnapshot('{"a":2}'));
		expect(hashWidgetSnapshot('{"a":1}')).toMatch(/^[0-9a-f]{8}$/);
	});
});

describe('Dexie build + bridge write', () => {
	beforeEach(async () => {
		vi.clearAllMocks();
		resetWidgetSyncState();
		await db.habits.clear();
		await db.habitCompletions.clear();
		await db.tasks.clear();
		await db.syncMeta.clear();
		delete (globalThis as { window?: unknown }).window;
	});

	it('buildWidgetSnapshot reads the Dexie tables', async () => {
		await db.habits.bulkPut([
			habit({ id: 'h1', name: 'Gym', color: 'green', orderIndex: 0 }),
			habit({ id: 'h2', name: 'Water', color: 'cyan', dailyCompletionGoal: 4, orderIndex: 1 })
		]);
		await db.habitCompletions.bulkPut([
			completion('h1', '2026-12-23'),
			completion('h2', '2026-12-23', 2)
		]);
		await db.tasks.bulkPut([
			task({ id: 't1', title: 'Send invoice', dueDate: pbDate(2026, 12, 23, 9, 30) })
		]);

		const built = await buildWidgetSnapshot({ today: TODAY, locale: 'es' });
		expect(built.locale).toBe('es');
		expect(built.habits.map((h) => h.id)).toEqual(['h1', 'h2']);
		expect(built.habits[1]).toMatchObject({ count: 2, goal: 4, done: false });
		expect(built.habits[1].color).toBe(rgbToHex('rgb(59, 130, 246)'));
		expect(built.counts).toMatchObject({ habitsDone: 1, habitsTotal: 2, tasksDueToday: 1 });
		expect(built.nextTask?.title).toBe('Send invoice');
	});

	it('is a no-op outside Tauri', async () => {
		expect(hasWidgetBridge()).toBe(false);
		expect(await writeWidgetSnapshotPayload('{"v":1}')).toBe(false);
		expect(invoke).not.toHaveBeenCalled();
	});

	it('skips identical payloads and writes changed ones', async () => {
		(globalThis as { window?: unknown }).window = { __TAURI__: {} };
		expect(hasWidgetBridge()).toBe(true);

		const payload = JSON.stringify(snapshot);
		expect(await writeWidgetSnapshotPayload(payload)).toBe(true);
		expect(invoke).toHaveBeenCalledTimes(1);
		expect(invoke).toHaveBeenCalledWith('widget_snapshot_write', { payload });

		// same document again → hash hit, no native call
		expect(await writeWidgetSnapshotPayload(payload)).toBe(false);
		expect(invoke).toHaveBeenCalledTimes(1);
		expect((await db.syncMeta.get(WIDGET_SNAPSHOT_HASH_KEY))?.value).toBe(
			hashWidgetSnapshot(payload)
		);

		// a real change goes through
		const changed = JSON.stringify({ ...snapshot, localDate: '2026-12-24' });
		expect(await writeWidgetSnapshotPayload(changed)).toBe(true);
		expect(invoke).toHaveBeenCalledTimes(2);
		expect((await db.syncMeta.get(WIDGET_SNAPSHOT_HASH_KEY))?.value).toBe(
			hashWidgetSnapshot(changed)
		);
	});

	it('does not store the hash when the bridge call fails', async () => {
		(globalThis as { window?: unknown }).window = { __TAURI__: {} };
		vi.mocked(invoke).mockRejectedValueOnce(new Error('boom'));
		expect(await writeWidgetSnapshotPayload('{"v":1}')).toBe(false);
		expect(await db.syncMeta.get(WIDGET_SNAPSHOT_HASH_KEY)).toBeUndefined();
	});
});

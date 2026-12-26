import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('$lib/stores/tauri.svelte', () => ({ isTauri: () => false }));

vi.mock('@tauri-apps/plugin-notification', () => ({
	sendNotification: vi.fn(),
	isPermissionGranted: vi.fn(async () => true),
	requestPermission: vi.fn(async () => 'granted')
}));

import type {
	TasksRecord as Task,
	HabitsRecord as Habit,
	HabitCompletionsRecord as HabitCompletion
} from '$lib/types';
import {
	habitNotificationId,
	habitNotificationIds,
	nextHabitReminderAt,
	nextHabitReminderOccurrences,
	notificationIdForTaskId,
	reminderDate,
	scheduleAllHabitReminders,
	scheduleAllReminders,
	scheduleHabitReminder,
	scheduleTaskReminder,
	cancelAllReminders
} from './notifications';

function makeTask(overrides: Record<string, unknown> = {}): Task {
	return {
		id: 'abc123',
		title: 'Pay rent',
		status: 'todo',
		reminderEnabled: true,
		reminderDateTime: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
		...overrides
	} as unknown as Task;
}

describe('reminderDate', () => {
	it('parses PocketBase date strings (space separator) and ISO strings alike', () => {
		const pb = reminderDate('2026-12-24 09:30:00.000Z')!.getTime();
		const iso = reminderDate('2026-12-24T09:30:00.000Z')!.getTime();
		expect(pb).toBe(iso);
		expect(pb).toBe(Date.UTC(2026, 11, 24, 9, 30));
	});

	it('returns null for empty or unparseable input', () => {
		expect(reminderDate('')).toBeNull();
		expect(reminderDate(null)).toBeNull();
		expect(reminderDate(undefined)).toBeNull();
		expect(reminderDate('not a date')).toBeNull();
	});
});

describe('notificationIdForTaskId', () => {
	// Values printed by task_id_to_notification_id() in src-tauri/src/lib.rs.
	it('matches the Rust hash', () => {
		expect(notificationIdForTaskId('abc123')).toBe(-1424436592);
		expect(notificationIdForTaskId('k3x9f0a1b2c3d4e')).toBe(-573945582);
		expect(notificationIdForTaskId('zzzzzzzzzzzzzzz')).toBe(1646132666);
	});
});

describe('scheduleTaskReminder (web fallback)', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date('2026-12-22T12:00:00Z'));
	});

	afterEach(async () => {
		await cancelAllReminders();
		vi.useRealTimers();
	});

	it('arms a timer for a future reminder and does not re-arm an unchanged one', async () => {
		await scheduleTaskReminder(makeTask());
		expect(vi.getTimerCount()).toBe(1);

		await scheduleTaskReminder(makeTask()); // same fire time → no-op
		expect(vi.getTimerCount()).toBe(1);
	});

	it('re-arms when the reminder time changes', async () => {
		await scheduleTaskReminder(makeTask());
		await scheduleTaskReminder(
			makeTask({ reminderDateTime: new Date('2026-12-22T15:00:00Z').toISOString() })
		);
		expect(vi.getTimerCount()).toBe(1);
	});

	it('cancels the arm of a task that was completed', async () => {
		await scheduleTaskReminder(makeTask());
		expect(vi.getTimerCount()).toBe(1);

		await scheduleTaskReminder(makeTask({ status: 'done' }));
		expect(vi.getTimerCount()).toBe(0);
	});

	it('cancels the arm of a task that was archived or un-reminded', async () => {
		await scheduleTaskReminder(makeTask());
		await scheduleTaskReminder(makeTask({ status: 'archived' }));
		expect(vi.getTimerCount()).toBe(0);

		await scheduleTaskReminder(makeTask());
		await scheduleTaskReminder(makeTask({ reminderEnabled: false }));
		expect(vi.getTimerCount()).toBe(0);
	});

	it('does not arm an already-due reminder, and clears a previous arm', async () => {
		await scheduleTaskReminder(makeTask());
		await scheduleTaskReminder(
			makeTask({ reminderDateTime: new Date('2026-12-22T11:00:00Z').toISOString() })
		);
		expect(vi.getTimerCount()).toBe(0);
	});

	it('splits waits longer than setTimeout can handle (~24.8 days)', async () => {
		// 30 days out: longer than setTimeout's 2^31-1 ms ceiling
		await scheduleTaskReminder(
			makeTask({ reminderDateTime: new Date('2027-01-21T12:00:00Z').toISOString() })
		);
		expect(vi.getTimerCount()).toBe(1);

		// the first step fires ~24.8 days in; the reminder is still ahead, so it re-arms
		await vi.advanceTimersByTimeAsync(2_147_483_647);
		expect(vi.getTimerCount()).toBe(1);

		// the rest of the wait is inside setTimeout's range → fires
		await vi.advanceTimersByTimeAsync(2_147_483_647);
		expect(vi.getTimerCount()).toBe(0);
	});
});

describe('scheduleAllReminders', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date('2026-12-22T12:00:00Z'));
	});

	afterEach(async () => {
		await cancelAllReminders();
		vi.useRealTimers();
	});

	it('keeps arms for listed tasks and drops arms for tasks no longer listed', async () => {
		const a = makeTask({ id: 'abc123' });
		const b = makeTask({ id: 'k3x9f0a1b2c3d4e' });

		await scheduleAllReminders([a, b]);
		expect(vi.getTimerCount()).toBe(2);

		await scheduleAllReminders([a]); // b deleted elsewhere
		expect(vi.getTimerCount()).toBe(1);
	});
});

function makeHabit(overrides: Record<string, unknown> = {}): Habit {
	return {
		id: 'h1',
		name: 'Meditate',
		archived: false,
		reminderEnabled: true,
		reminderTime: '07:30',
		...overrides
	} as unknown as Habit;
}

describe('habit reminders', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date('2026-12-22T12:00:00'));
	});

	afterEach(async () => {
		await cancelAllReminders();
		vi.useRealTimers();
	});

	it('picks today when the time is still ahead, otherwise tomorrow', () => {
		const now = new Date('2026-12-22T12:00:00');
		expect(nextHabitReminderAt('13:15', now)!.getTime()).toBe(
			new Date('2026-12-22T13:15:00').getTime()
		);
		expect(nextHabitReminderAt('07:30', now)!.getTime()).toBe(
			new Date('2026-12-23T07:30:00').getTime()
		);
		// exactly now counts as passed → tomorrow
		expect(nextHabitReminderAt('12:00', now)!.getTime()).toBe(
			new Date('2026-12-23T12:00:00').getTime()
		);
	});

	it('rejects missing or malformed reminder times', () => {
		expect(nextHabitReminderAt(undefined)).toBeNull();
		expect(nextHabitReminderAt('')).toBeNull();
		expect(nextHabitReminderAt('25:00')).toBeNull();
		expect(nextHabitReminderAt('9am')).toBeNull();
	});

	it('arms the next 4 occurrences and is idempotent', async () => {
		await scheduleHabitReminder(makeHabit());
		expect(vi.getTimerCount()).toBe(4);
		await scheduleHabitReminder(makeHabit());
		expect(vi.getTimerCount()).toBe(4);
	});

	it('cancels every slot when disabled or archived', async () => {
		await scheduleHabitReminder(makeHabit());
		expect(vi.getTimerCount()).toBe(4);
		await scheduleHabitReminder(makeHabit({ reminderEnabled: false }));
		expect(vi.getTimerCount()).toBe(0);

		await scheduleHabitReminder(makeHabit());
		await scheduleHabitReminder(makeHabit({ archived: true }));
		expect(vi.getTimerCount()).toBe(0);
	});

	it('re-arms when the reminder time changes', async () => {
		await scheduleHabitReminder(makeHabit());
		await scheduleHabitReminder(makeHabit({ reminderTime: '13:00' }));
		expect(vi.getTimerCount()).toBe(4);
	});

	it('arms only the habit weekdays for a fixed-days schedule', async () => {
		const habit = makeHabit({ schedule: { freq: 'weekly', days: [1, 3] }, reminderTime: '09:00' });
		await scheduleHabitReminder(habit);
		expect(vi.getTimerCount()).toBe(4);
		const dates = nextHabitReminderOccurrences(habit);
		expect(dates).toHaveLength(4);
		for (const d of dates) expect([1, 3]).toContain(d.getDay() === 0 ? 7 : d.getDay());
	});

	it('stops a weekly-quota habit reminders for the rest of the week once met', async () => {
		const habit = makeHabit({
			schedule: { freq: 'weeklyQuota', count: 2 },
			reminderTime: '09:00'
		});
		const now = new Date(2026, 11, 23, 12, 0, 0); // Wed 23 Dec, after 09:00
		// nothing logged: Thu, Fri, Sat, Sun
		const open = nextHabitReminderOccurrences(habit, [], now, 4);
		expect(open.map((d) => toLocalDateKey(d))).toEqual([
			'2026-12-24',
			'2026-12-25',
			'2026-12-26',
			'2026-12-27'
		]);
		// quota met this week: nothing until next Monday
		const met = nextHabitReminderOccurrences(
			habit,
			[completion('h1', '2026-12-21'), completion('h1', '2026-12-22')],
			now,
			4
		);
		expect(met.map((d) => toLocalDateKey(d))).toEqual([
			'2026-12-28',
			'2026-12-29',
			'2026-12-30',
			'2026-12-31'
		]);
	});

	it('skips months that do not have the day (monthly 31st)', () => {
		const habit = makeHabit({
			schedule: { freq: 'monthly', day: 31 },
			reminderTime: '09:00'
		});
		const dates = nextHabitReminderOccurrences(habit, [], new Date(2026, 0, 1, 0, 0, 0), 4).map(
			(d) => toLocalDateKey(d)
		);
		// Jan, Mar, May, Jul — Feb/Apr/Jun have no 31st
		expect(dates).toEqual(['2026-01-31', '2026-03-31', '2026-05-31', '2026-07-31']);
	});

	it('keeps task and habit arms independent when either list reloads', async () => {
		await scheduleAllReminders([makeTask()]);
		await scheduleAllHabitReminders([makeHabit()]);
		expect(vi.getTimerCount()).toBe(5);

		// a task fetch must not drop habit reminders
		await scheduleAllReminders([makeTask()]);
		expect(vi.getTimerCount()).toBe(5);

		// an empty habit list cancels only the habit
		await scheduleAllHabitReminders([]);
		expect(vi.getTimerCount()).toBe(1);
	});

	it('gives habits their own notification id namespace (#1..#4 per habit)', () => {
		expect(habitNotificationId('abc123')).toBe(notificationIdForTaskId('habit:abc123#1'));
		expect(habitNotificationId('abc123', 2)).toBe(notificationIdForTaskId('habit:abc123#2'));
		expect(habitNotificationIds('abc123')).toHaveLength(4);
		expect(habitNotificationId('abc123')).not.toBe(notificationIdForTaskId('abc123'));
	});
});

function toLocalDateKey(d: Date): string {
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function completion(habitId: string, date: string, count = 1): HabitCompletion {
	return { habitId, localDate: date, completionCount: count } as unknown as HabitCompletion;
}

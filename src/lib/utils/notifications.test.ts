import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('$lib/stores/tauri.svelte', () => ({ isTauri: () => false }));

vi.mock('@tauri-apps/plugin-notification', () => ({
	sendNotification: vi.fn(),
	isPermissionGranted: vi.fn(async () => true),
	requestPermission: vi.fn(async () => 'granted')
}));

import type { TasksRecord as Task, HabitsRecord as Habit } from '$lib/types';
import {
	habitNotificationId,
	nextHabitReminderAt,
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

	it('arms one timer and is idempotent', async () => {
		await scheduleHabitReminder(makeHabit());
		expect(vi.getTimerCount()).toBe(1);
		await scheduleHabitReminder(makeHabit());
		expect(vi.getTimerCount()).toBe(1);
	});

	it('cancels when disabled or archived', async () => {
		await scheduleHabitReminder(makeHabit());
		expect(vi.getTimerCount()).toBe(1);
		await scheduleHabitReminder(makeHabit({ reminderEnabled: false }));
		expect(vi.getTimerCount()).toBe(0);

		await scheduleHabitReminder(makeHabit());
		await scheduleHabitReminder(makeHabit({ archived: true }));
		expect(vi.getTimerCount()).toBe(0);
	});

	it('re-arms when the reminder time changes', async () => {
		await scheduleHabitReminder(makeHabit());
		await scheduleHabitReminder(makeHabit({ reminderTime: '13:00' }));
		expect(vi.getTimerCount()).toBe(1);
	});

	it('keeps task and habit arms independent when either list reloads', async () => {
		await scheduleAllReminders([makeTask()]);
		await scheduleAllHabitReminders([makeHabit()]);
		expect(vi.getTimerCount()).toBe(2);

		// a task fetch must not drop habit reminders
		await scheduleAllReminders([makeTask()]);
		expect(vi.getTimerCount()).toBe(2);

		// an empty habit list cancels only the habit
		await scheduleAllHabitReminders([]);
		expect(vi.getTimerCount()).toBe(1);
	});

	it('gives habits their own notification id namespace', () => {
		expect(habitNotificationId('abc123')).toBe(notificationIdForTaskId('habit:abc123'));
		expect(habitNotificationId('abc123')).not.toBe(notificationIdForTaskId('abc123'));
	});
});

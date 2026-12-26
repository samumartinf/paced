/**
 * Task reminder notifications.
 *
 * Tier 1: the OS owns the schedule (UNUserNotificationCenter on iOS, AlarmManager
 * on Android) via the Rust commands in src-tauri/src/lib.rs, so a reminder still
 * fires when the app has been killed. Outside Tauri the only option is a
 * setTimeout chain, which dies with the tab (and can't outlast 24.8 days at once).
 *
 * Dates: PocketBase returns date fields as "YYYY-MM-DD HH:MM:SS.SSSZ" — a space
 * where ISO-8601 wants a `T`. The Rust command and the iOS parser both reject
 * that, so `reminderDate()` is the one normaliser and everything handed to the
 * native scheduler goes out as a strict `toISOString()`.
 *
 * PRIVACY: the notification body is always generic ("Tap to open") and never
 * exposes task descriptions (which may contain HTML). The task title is the
 * notification title.
 */

import { isTauri } from '$lib/stores/tauri.svelte';
import type {
	TasksRecord as Task,
	HabitsRecord as Habit,
	HabitCompletionsRecord as HabitCompletion
} from '$lib/types';
import { isDueOn, quotaProgress, scheduleOf, toLocalDateKey } from '$lib/utils/habit-progress';
import {
	sendNotification,
	isPermissionGranted,
	requestPermission
} from '@tauri-apps/plugin-notification';

// Generic notification body — never reveals task descriptions (may contain HTML)
const NOTIFICATION_BODY = 'Tap to open';

// Action type registered on task reminders (see initNotificationTaps) so the
// notification offers a "Mark done" button.
export const TASK_REMINDER_ACTION_TYPE_ID = 'paced-task';
export const TASK_REMINDER_DONE_ACTION_ID = 'done';

// setTimeout's delay is a signed 32-bit int: longer delays fire immediately.
const MAX_TIMEOUT_MS = 2_147_483_647;

// Pending web timers, per task.
const scheduledTimers = new Map<string, ReturnType<typeof setTimeout>>();
// taskId → the fire time (epoch ms) that is currently armed, native or web.
const armedFor = new Map<string, number>();

/**
 * Parse a stored reminder timestamp into a Date.
 *
 * Accepts both shapes the value can have: our own `toISOString()` output and
 * PocketBase's `YYYY-MM-DD HH:MM:SS.SSSZ`. Returns null when unparseable (e.g. '').
 */
export function reminderDate(value: string | null | undefined): Date | null {
	if (!value) return null;
	const date = new Date(value.trim().replace(' ', 'T'));
	return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * The notification identifier the Rust side derives from a task id
 * (`task_id_to_notification_id` in src-tauri/src/lib.rs): a 31-multiplier fold
 * into a u32, reinterpreted as i32. Needed to map a tapped notification back to
 * its task.
 */
export function notificationIdForTaskId(taskId: string): number {
	let acc = 0;
	for (const byte of new TextEncoder().encode(taskId)) {
		acc = (Math.imul(acc, 31) + byte) >>> 0;
	}
	return acc | 0;
}

/**
 * Request notification permission from the user.
 * Returns true if permission is granted.
 */
export async function requestNotificationPermission(): Promise<boolean> {
	if (isTauri()) {
		try {
			let granted = await isPermissionGranted();
			if (!granted) {
				const permission = await requestPermission();
				granted = permission === 'granted';
			}
			return granted;
		} catch {
			console.warn('Tauri notification plugin not available, falling back to Web Notifications');
		}
	}

	// Web Notifications API
	if (!('Notification' in window)) {
		console.warn('Notifications not supported in this browser');
		return false;
	}

	if (Notification.permission === 'granted') {
		return true;
	}

	if (Notification.permission === 'denied') {
		return false;
	}

	const permission = await Notification.requestPermission();
	return permission === 'granted';
}

/**
 * Check if notification permission is currently granted.
 */
export async function isNotificationPermissionGranted(): Promise<boolean> {
	if (isTauri()) {
		try {
			return await isPermissionGranted();
		} catch {
			// Fall through to web API
		}
	}

	if (!('Notification' in window)) return false;
	return Notification.permission === 'granted';
}

/**
 * Send a notification immediately (not scheduled).
 * Uses Tauri native notifications in Tauri, otherwise Web Notifications API.
 */
export async function abstractSendNotification(title: string, body: string): Promise<void> {
	if (isTauri()) {
		try {
			sendNotification({ title, body });
			return;
		} catch {
			console.warn('Tauri notification plugin not available, using Web Notifications');
		}
	}

	// Web Notifications API fallback
	if ('Notification' in window && Notification.permission === 'granted') {
		new Notification(title, {
			body,
			icon: '/favicon.png',
			tag: `paced-reminder-${Date.now()}`
		});
	}
}

/**
 * Arm the web fallback timer for a reminder. Chained: setTimeout can only wait
 * ~24.8 days at a time, so a longer wait is split into steps.
 */
function armWebTimer(taskId: string, title: string, fireAt: number): void {
	const remaining = fireAt - Date.now();
	const step = Math.min(Math.max(remaining, 0), MAX_TIMEOUT_MS);
	const timer = setTimeout(async () => {
		if (Date.now() < fireAt) {
			armWebTimer(taskId, title, fireAt);
			return;
		}
		scheduledTimers.delete(taskId);
		armedFor.delete(taskId);
		await abstractSendNotification(title, NOTIFICATION_BODY);
	}, step);
	scheduledTimers.set(taskId, timer);
}

/**
 * Schedule (or re-arm) the reminder for a task.
 *
 * This is the single place that decides whether a task should have a reminder
 * armed: a completed, archived, un-reminded or already-due task cancels whatever
 * was armed for it instead. Calling it for an unchanged, already-armed task is a
 * no-op — `scheduleAllReminders` runs on every fetch and a cancel+re-add in that
 * moment could drop a reminder that is firing right now.
 */
export async function scheduleTaskReminder(task: Task): Promise<void> {
	const due = reminderDate(task.reminderDateTime);
	const fireAt = due ? due.getTime() : Number.NaN;
	const shouldArm =
		task.reminderEnabled === true &&
		due !== null &&
		fireAt > Date.now() &&
		task.status !== 'done' &&
		task.status !== 'archived';

	if (!shouldArm) {
		// Cancel the arm of a task that has been completed, archived, un-reminded
		// or moved into the past (also catches an arm from a previous session,
		// where our in-memory map is empty but the OS still holds it).
		if (task.reminderEnabled || armedFor.has(task.id)) {
			await cancelTaskReminder(task.id);
		}
		return;
	}

	if (armedFor.get(task.id) === fireAt) return;

	await cancelTaskReminder(task.id);

	if (isTauri()) {
		try {
			const { invoke } = await import('@tauri-apps/api/core');
			await invoke('schedule_native_notification', {
				id: task.id,
				title: task.title,
				body: NOTIFICATION_BODY,
				fireAt: due.toISOString(),
				actionTypeId: TASK_REMINDER_ACTION_TYPE_ID
			});
			armedFor.set(task.id, fireAt);
			return;
		} catch (e) {
			console.warn('Native notification scheduling failed, falling back to setTimeout', e);
		}
	}

	armWebTimer(task.id, task.title, fireAt);
	armedFor.set(task.id, fireAt);
}

/**
 * Cancel a scheduled reminder for a task.
 * On Tauri, cancels the native OS-level notification.
 */
export async function cancelTaskReminder(taskId: string): Promise<void> {
	await cancelReminder(taskId);
}

/** Cancel one armed reminder by its notification key (task id or `habit:<id>`). */
async function cancelReminder(key: string): Promise<void> {
	// Cancel web timer if exists
	const timer = scheduledTimers.get(key);
	if (timer) {
		clearTimeout(timer);
		scheduledTimers.delete(key);
	}
	armedFor.delete(key);

	// Cancel native notification if in Tauri
	if (isTauri()) {
		try {
			const { invoke } = await import('@tauri-apps/api/core');
			await invoke('cancel_native_notification', { id: key });
		} catch (e) {
			console.warn('Failed to cancel native notification:', e);
		}
	}
}

/**
 * Cancel all scheduled reminders.
 * On Tauri, cancels all pending native notifications.
 */
export async function cancelAllReminders(): Promise<void> {
	// Cancel all web timers
	for (const [, timer] of scheduledTimers) {
		clearTimeout(timer);
	}
	scheduledTimers.clear();
	armedFor.clear();
	habitArmedSignature.clear();

	// Cancel all native notifications if in Tauri
	if (isTauri()) {
		try {
			const { invoke } = await import('@tauri-apps/api/core');
			await invoke('cancel_all_native_notifications');
		} catch (e) {
			console.warn('Failed to cancel all native notifications:', e);
		}
	}
}

/**
 * Calculate the reminder datetime based on reminderType and dueDate.
 * Returns the calculated datetime as an ISO string, or undefined if not applicable.
 */
export function calculateReminderDateTime(
	reminderType: Task['reminderType'],
	dueDate?: string
): string | undefined {
	if (!reminderType || reminderType === 'custom') {
		return undefined;
	}

	if (!dueDate) return undefined;

	const due = new Date(dueDate);

	switch (reminderType) {
		case 'morning_of':
			due.setHours(9, 0, 0, 0);
			break;
		case 'day_before':
			due.setDate(due.getDate() - 1);
			due.setHours(9, 0, 0, 0);
			break;
		case 'week_before':
			due.setDate(due.getDate() - 7);
			due.setHours(9, 0, 0, 0);
			break;
	}

	return due.toISOString();
}

/**
 * Bring the OS in line with the task list. Call on load and after tasks change.
 *
 * - arms every task that should have a reminder (unchanged ones are skipped)
 * - cancels arms whose task is no longer on the list
 * - drops pending OS notifications that no longer belong to any task (a task
 *   deleted or un-reminded on another device would otherwise keep firing)
 */
// ---------------------------------------------------------------------------
// Habit reminders
// ---------------------------------------------------------------------------

/** Prefix that separates a habit's notification id from a task's (same hash). */
const HABIT_ID_PREFIX = 'habit:';

/** How many upcoming occurrences a habit reminder arms at once. */
export const HABIT_REMINDER_ARM_COUNT = 4;

/** The notification identifier the native layer derives for a habit reminder slot (1-based). */
export function habitNotificationId(habitId: string, slot = 1): number {
	return notificationIdForTaskId(`${HABIT_ID_PREFIX}${habitId}#${slot}`);
}

/** Every notification id a habit's reminders can carry (#1..#4). */
export function habitNotificationIds(habitId: string): number[] {
	return Array.from({ length: HABIT_REMINDER_ARM_COUNT }, (_, i) =>
		habitNotificationId(habitId, i + 1)
	);
}

/** Slot key for a habit reminder: `habit:<id>#1` … `habit:<id>#4`. */
function habitSlotKey(habitId: string, slot: number): string {
	return `${HABIT_ID_PREFIX}${habitId}#${slot}`;
}

/** Signature of the occurrence list currently armed per habit key (`habit:<id>`). */
const habitArmedSignature = new Map<string, string>();

function parseReminderTime(
	reminderTime: string | undefined | null
): { hours: number; minutes: number } | null {
	if (!reminderTime) return null;
	const match = /^(\d{1,2}):(\d{2})$/.exec(reminderTime.trim());
	if (!match) return null;
	const hours = Number(match[1]);
	const minutes = Number(match[2]);
	if (hours > 23 || minutes > 59) return null;
	return { hours, minutes };
}

/**
 * The next time a daily habit reminder should fire: today at HH:MM in the
 * device's local time, or tomorrow if that moment has already passed.
 */
export function nextHabitReminderAt(
	reminderTime: string | undefined | null,
	now: Date = new Date()
): Date | null {
	const hm = parseReminderTime(reminderTime);
	if (!hm) return null;
	const at = new Date(now);
	at.setHours(hm.hours, hm.minutes, 0, 0);
	if (at.getTime() <= now.getTime()) at.setDate(at.getDate() + 1);
	return at;
}

/**
 * When a habit should have a reminder armed; null when it shouldn't.
 * (Enabled, not archived, reminder time parseable.)
 */
function habitFireAt(habit: Habit): number | null {
	if (habit.reminderEnabled !== true || habit.archived === true) return null;
	const hm = parseReminderTime(habit.reminderTime);
	return hm ? 1 : null;
}

/**
 * The next `count` occurrences of a habit reminder (docs/design/habit-schedules.md §3).
 *
 * - daily → every day at reminderTime
 * - weekly → the selected weekdays at reminderTime
 * - monthly → the matching day(s); months without that day are skipped
 * - weeklyQuota → daily while the week's quota is open; once met, nothing more
 *   until the next ISO week (Monday)
 *
 * Occurrences are strictly after `now`.
 */
export function nextHabitReminderOccurrences(
	habit: Habit,
	completions: HabitCompletion[] = [],
	now: Date = new Date(),
	count: number = HABIT_REMINDER_ARM_COUNT
): Date[] {
	const hm = parseReminderTime(habit.reminderTime);
	if (!hm) return [];
	const schedule = scheduleOf(habit);
	const occurrences: Date[] = [];
	const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
	// 4 yearly occurrences can be more than 4 years out: cap well past that
	for (let guard = 0; guard < 2000 && occurrences.length < count; guard++) {
		const at = new Date(day);
		at.setHours(hm.hours, hm.minutes, 0, 0);
		if (at.getTime() > now.getTime()) {
			let due: boolean;
			if (schedule.freq === 'weeklyQuota') {
				const progress = quotaProgress(habit, completions, day);
				due = progress.done < progress.goal;
			} else {
				due = isDueOn(habit, toLocalDateKey(day));
			}
			if (due) occurrences.push(at);
		}
		day.setDate(day.getDate() + 1);
	}
	return occurrences;
}

/**
 * Schedule (or re-arm) a habit's reminders.
 *
 * The next 4 occurrences are armed as separate one-shot notifications
 * (`habit:<id>#1..#4`) so a weekly or monthly habit does not go silent just
 * because the app wasn't opened for a week. The set is re-derived whenever the
 * habit or its completions change (a weekly quota habit stops reminding for
 * the rest of the week once its quota is met). Unchanged occurrence lists are
 * a no-op — `scheduleAllHabitReminders` runs on every fetch.
 */
export async function scheduleHabitReminder(
	habit: Habit,
	completions: HabitCompletion[] = []
): Promise<void> {
	const key = HABIT_ID_PREFIX + habit.id;
	const enabled = habitFireAt(habit) !== null;
	const occurrences = enabled ? nextHabitReminderOccurrences(habit, completions) : [];
	const fireAts = occurrences.map((d) => d.getTime());
	const signature = fireAts.join(',');

	if (habitArmedSignature.get(key) === signature) return;

	// Clear every slot that might still be armed (also from a previous session)
	for (let slot = 1; slot <= HABIT_REMINDER_ARM_COUNT; slot++) {
		await cancelReminder(habitSlotKey(habit.id, slot));
	}

	if (fireAts.length === 0) {
		habitArmedSignature.delete(key);
		return;
	}

	for (let i = 0; i < fireAts.length; i++) {
		const slotKey = habitSlotKey(habit.id, i + 1);
		const fireAt = fireAts[i];
		let armedNative = false;
		if (isTauri()) {
			try {
				const { invoke } = await import('@tauri-apps/api/core');
				await invoke('schedule_native_notification', {
					id: slotKey,
					title: habit.name,
					body: NOTIFICATION_BODY,
					fireAt: new Date(fireAt).toISOString()
				});
				armedFor.set(slotKey, fireAt);
				armedNative = true;
			} catch (e) {
				console.warn('Native habit reminder scheduling failed, falling back to setTimeout', e);
			}
		}
		if (!armedNative) {
			armWebTimer(slotKey, habit.name, fireAt);
			armedFor.set(slotKey, fireAt);
		}
	}

	habitArmedSignature.set(key, signature);
}

/** Cancel every reminder slot of a habit. */
export async function cancelHabitReminder(habitId: string): Promise<void> {
	habitArmedSignature.delete(HABIT_ID_PREFIX + habitId);
	for (let slot = 1; slot <= HABIT_REMINDER_ARM_COUNT; slot++) {
		await cancelReminder(habitSlotKey(habitId, slot));
	}
}

// The last task list seen, so pruning keeps task + habit reminders.
let knownTasks: Task[] | null = null;

/**
 * Bring the OS in line with the task list. Call on load and after tasks change.
 *
 * - arms every task that should have a reminder (unchanged ones are skipped)
 * - cancels arms whose task is no longer on the list
 * - drops pending OS notifications that no longer belong to any task or habit
 */
export async function scheduleAllReminders(tasks: Task[]): Promise<void> {
	knownTasks = tasks;
	const keep = new Set(tasks.map((task) => task.id));

	for (const task of tasks) {
		await scheduleTaskReminder(task);
	}

	for (const id of [...armedFor.keys()]) {
		if (!id.startsWith(HABIT_ID_PREFIX) && !keep.has(id)) await cancelReminder(id);
	}

	await pruneNativeNotifications();
}

/**
 * Bring the OS in line with the habit list. Call on load and after a habit
 * changes.
 */
export async function scheduleAllHabitReminders(
	habits: Habit[],
	completions: Record<string, HabitCompletion[]> = {}
): Promise<void> {
	for (const habit of habits) {
		await scheduleHabitReminder(habit, completions[habit.id] ?? []);
	}

	// Any armed habit slot whose habit is no longer on the list is stale
	const keepSlot = new Set<string>();
	for (const habit of habits) {
		for (let slot = 1; slot <= HABIT_REMINDER_ARM_COUNT; slot++) {
			keepSlot.add(habitSlotKey(habit.id, slot));
		}
	}
	for (const id of [...armedFor.keys()]) {
		if (id.startsWith(HABIT_ID_PREFIX) && !keepSlot.has(id)) await cancelReminder(id);
	}

	await pruneNativeNotifications();
}

async function pruneNativeNotifications(): Promise<void> {
	// Wait for the task list: pruning before it loads would wipe task reminders.
	if (!isTauri() || knownTasks === null) return;

	const keepIds: string[] = [];
	for (const task of knownTasks) {
		if (
			task.reminderEnabled === true &&
			(reminderDate(task.reminderDateTime)?.getTime() ?? 0) > Date.now() &&
			task.status !== 'done' &&
			task.status !== 'archived'
		) {
			keepIds.push(task.id);
		}
	}
	// Habit reminders: every armed slot key (`habit:<id>#1..#4`)
	for (const key of armedFor.keys()) {
		if (key.startsWith(HABIT_ID_PREFIX)) keepIds.push(key);
	}

	try {
		const { invoke } = await import('@tauri-apps/api/core');
		await invoke('prune_native_notifications', { keepIds });
	} catch (e) {
		console.warn('Failed to prune stale native notifications:', e);
	}
}

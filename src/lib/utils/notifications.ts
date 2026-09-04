/**
 * Notification utility for task reminders.
 * Tier 1: Uses native OS-level notification scheduling via Tauri Rust commands.
 * On iOS this goes through UNUserNotificationCenter, on Android through AlarmManager.
 * Falls back to Web Notifications API with setTimeout when not running in Tauri.
 *
 * PRIVACY: Notification body is always generic ("Tap to open"), never exposes
 * task descriptions (which may contain HTML). Task titles appear in the title.
 */

import { isTauri } from '$lib/stores/tauri.svelte';
import type { TasksRecord as Task } from '$lib/types';
import {
	sendNotification,
	isPermissionGranted,
	requestPermission
} from '@tauri-apps/plugin-notification';

// Generic notification body — never reveals task descriptions (may contain HTML)
const NOTIFICATION_BODY = 'Tap to open';

// Track scheduled notification IDs so they can be cancelled
const scheduledTimers = new Map<string, ReturnType<typeof setTimeout>>();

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
 * Schedule a native OS-level notification for a task at its reminder time.
 *
 * On mobile (iOS/Android), this schedules via the OS so the notification
 * fires even when the app is killed. On desktop/web, falls back to setTimeout.
 *
 * Notification body is always generic — never exposes task descriptions.
 * Task title appears in the notification title for context.
 */
export async function scheduleTaskReminder(task: Task): Promise<void> {
	if (!task.reminderEnabled || !task.reminderDateTime) return;
	if (task.status === 'done' || task.status === 'archived') return;

	// Cancel any existing notification for this task first
	await cancelTaskReminder(task.id);

	const reminderTime = new Date(task.reminderDateTime).getTime();
	const now = Date.now();

	// Don't schedule if the reminder time is in the past
	if (reminderTime <= now) return;

	// Native scheduling can handle long-range schedules (30-day sanity cap)
	const MAX_SCHEDULE_AHEAD = 30 * 24 * 60 * 60 * 1000;
	if (reminderTime - now > MAX_SCHEDULE_AHEAD) return;

	if (isTauri()) {
		try {
			const { invoke } = await import('@tauri-apps/api/core');
			await invoke('schedule_native_notification', {
				id: task.id,
				title: task.title,
				body: NOTIFICATION_BODY,
				fireAt: task.reminderDateTime
			});
			return;
		} catch (e) {
			console.warn('Native notification scheduling failed, falling back to setTimeout', e);
		}
	}

	// Web fallback: setTimeout-based scheduling (dies when tab closes)
	const delay = reminderTime - now;
	const timer = setTimeout(async () => {
		await abstractSendNotification(task.title, NOTIFICATION_BODY);
		scheduledTimers.delete(task.id);
	}, delay);

	scheduledTimers.set(task.id, timer);
}

/**
 * Cancel a scheduled reminder for a task.
 * On Tauri, cancels the native OS-level notification.
 */
export async function cancelTaskReminder(taskId: string): Promise<void> {
	// Cancel web timer if exists
	const timer = scheduledTimers.get(taskId);
	if (timer) {
		clearTimeout(timer);
		scheduledTimers.delete(taskId);
	}

	// Cancel native notification if in Tauri
	if (isTauri()) {
		try {
			const { invoke } = await import('@tauri-apps/api/core');
			await invoke('cancel_native_notification', { id: taskId });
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
 * Schedule reminders for all tasks that have them enabled.
 * Call this on app load and after tasks are fetched.
 */
export async function scheduleAllReminders(tasks: Task[]): Promise<void> {
	await cancelAllReminders();

	for (const task of tasks) {
		await scheduleTaskReminder(task);
	}
}

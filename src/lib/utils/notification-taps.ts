/**
 * Route tapped reminder notifications to their tasks.
 *
 * The notification plugin emits `actionPerformed` when the user taps a
 * notification (or one of its action buttons) while the webview is alive. The
 * payload carries the notification id, which is the hash of the task id — see
 * `notificationIdForTaskId` in utils/notifications.ts.
 *
 * Two actions are possible:
 * - a plain tap (iOS maps the default action to 'tap', Android uses 'tap')
 *   routes to the task list and opens the task in the edit modal;
 * - the 'done' action from the reminder's `paced-task` category marks the task
 *   done in place and does not navigate anywhere.
 *
 * A tap that cold-starts the app is delivered before any JS listener exists.
 * The vendored notification plugin persists the most recent tap natively (iOS
 * UserDefaults / Android SharedPreferences); `initNotificationTaps` reads and
 * clears it once on startup and routes it through the same `routeNotificationTap`
 * path. See src-tauri/vendor/tauri-plugin-notification/README.paced.md.
 *
 * On iOS a tap after the app was terminated used to crash the plugin
 * (force-unwrapped in-memory map) — patched in the vendored crate too.
 */

import { goto } from '$app/navigation';
import { getTasks, tasksActions } from '$lib/stores/tasks.svelte';
import { getHabits } from '$lib/stores/habits.svelte';
import { modalsActions } from '$lib/stores/modals.svelte';
import { isTauri } from '$lib/stores/tauri.svelte';
import {
	habitNotificationIds,
	notificationIdForTaskId,
	TASK_REMINDER_ACTION_TYPE_ID,
	TASK_REMINDER_DONE_ACTION_ID
} from '$lib/utils/notifications';

/** App command that reads-and-clears the tap stored by the native plugin. */
export const PENDING_TAP_COMMAND = 'consume_pending_notification_tap';

export type NotificationTapPayload = {
	actionId?: string;
	notification?: { id?: number | string; title?: string };
	id?: number | string;
};

export function tappedNotificationId(
	payload: NotificationTapPayload | null | undefined
): number | null {
	const raw = payload?.notification?.id ?? payload?.id;
	const id = typeof raw === 'string' ? Number(raw) : raw;
	return typeof id === 'number' && Number.isFinite(id) ? id : null;
}

/**
 * True when the payload is the "Mark done" action rather than a plain tap.
 * iOS/Android default taps arrive as 'tap'; custom actions arrive as their
 * registered action id ('done').
 */
export function isDoneAction(payload: NotificationTapPayload | null | undefined): boolean {
	return payload?.actionId === TASK_REMINDER_DONE_ACTION_ID;
}

async function findTaskForNotification(notificationId: number) {
	let task = getTasks().find((t) => notificationIdForTaskId(t.id) === notificationId);
	if (!task) {
		// A tap can arrive before the store has loaded the tasks.
		try {
			await tasksActions.fetchAll();
			task = getTasks().find((t) => notificationIdForTaskId(t.id) === notificationId);
		} catch {
			/* offline — nothing else to try */
		}
	}
	return task;
}

async function markTaskDone(notificationId: number): Promise<void> {
	const task = await findTaskForNotification(notificationId);
	if (!task) return;
	try {
		// updateTask cancels the reminder once the status is 'done' (see
		// scheduleTaskReminder).
		await tasksActions.updateTask({ ...task, status: 'done' });
	} catch (e) {
		console.warn('Could not mark task done from notification:', e);
	}
}

export async function routeNotificationTap(
	payload: NotificationTapPayload | null | undefined
): Promise<void> {
	const notificationId = tappedNotificationId(payload);
	if (notificationId === null) return;

	if (isDoneAction(payload)) {
		// Action button: mark done in place, stay on whatever screen is open.
		await markTaskDone(notificationId);
		return;
	}

	const task = await findTaskForNotification(notificationId);
	if (task) {
		await goto('/app/todos');
		modalsActions.openEditTask(task);
		return;
	}

	// Not a task — maybe a habit reminder (same hash, `habit:` prefix in the id).
	// A habit arms up to 4 occurrences (`habit:<id>#1..#4`): match any slot.
	const habit = getHabits().find((h) => habitNotificationIds(h.id).includes(notificationId));
	if (habit) {
		await goto('/app/habits');
		return;
	}

	await goto('/app/todos');
}

async function invokeConsumePendingTap(): Promise<NotificationTapPayload | null> {
	const { invoke } = await import('@tauri-apps/api/core');
	const raw = await invoke<string | null>(PENDING_TAP_COMMAND);
	if (!raw) return null;
	try {
		return JSON.parse(raw) as NotificationTapPayload;
	} catch {
		return null;
	}
}

/** Read and route the tap persisted by the native side, if any. */
async function consumePendingTap(): Promise<void> {
	try {
		const payload = await invokeConsumePendingTap();
		if (payload) await routeNotificationTap(payload);
	} catch (e) {
		console.warn('Could not read pending notification tap:', e);
	}
}

/**
 * Handle a tap delivered while JS is alive. The native side saves every tap
 * before emitting it (so a cold start can replay it), so clear that copy now
 * that this one has been handled live.
 */
async function handleLiveTap(payload: NotificationTapPayload): Promise<void> {
	try {
		await invokeConsumePendingTap();
	} catch {
		/* clearing is best-effort */
	}
	await routeNotificationTap(payload);
}

/** Subscribe to notification taps and register the action button. Call once, on the client, inside Tauri. */
export async function initNotificationTaps(): Promise<void> {
	if (!isTauri()) return;
	try {
		const { onAction, registerActionTypes } = await import('@tauri-apps/plugin-notification');

		try {
			await registerActionTypes([
				{
					id: TASK_REMINDER_ACTION_TYPE_ID,
					actions: [{ id: TASK_REMINDER_DONE_ACTION_ID, title: 'Mark done' }]
				}
			]);
		} catch (e) {
			console.warn('Could not register notification action types:', e);
		}

		try {
			await onAction((payload) => {
				void handleLiveTap(payload as NotificationTapPayload);
			});
		} catch (e) {
			console.warn('Could not listen for notification taps:', e);
		}

		// A tap that launched the app arrived before any JS listener existed;
		// pick it up once the listener is in place.
		await consumePendingTap();
	} catch (e) {
		console.warn('Could not initialise notification taps:', e);
	}
}

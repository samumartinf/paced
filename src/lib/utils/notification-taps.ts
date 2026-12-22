/**
 * Route a tapped reminder notification to its task.
 *
 * The notification plugin emits `actionPerformed` when the user taps a
 * notification (or one of its actions) while the webview is alive. The payload
 * carries the notification id, which is the hash of the task id — see
 * `notificationIdForTaskId` in utils/notifications.ts.
 *
 * Two upstream limits of tauri-plugin-notification 2.x to keep in mind:
 * - a tap that cold-starts the app is delivered before any JS listener exists,
 *   and the plugin does not replay it, so only warm taps route (the app still
 *   opens at the tasks screen, which is where the reminder lives);
 * - on iOS a tap after the app was terminated used to crash the plugin
 *   (force-unwrapped in-memory map) — patched in the vendored crate, see
 *   src-tauri/vendor/tauri-plugin-notification.
 */

import { goto } from '$app/navigation';
import { getTasks, tasksActions } from '$lib/stores/tasks.svelte';
import { getHabits } from '$lib/stores/habits.svelte';
import { modalsActions } from '$lib/stores/modals.svelte';
import { isTauri } from '$lib/stores/tauri.svelte';
import { habitNotificationId, notificationIdForTaskId } from '$lib/utils/notifications';

export type NotificationTapPayload = {
	actionId?: string;
	notification?: { id?: number | string; title?: string };
	id?: number | string;
};

function tappedNotificationId(payload: NotificationTapPayload | null | undefined): number | null {
	const raw = payload?.notification?.id ?? payload?.id;
	const id = typeof raw === 'string' ? Number(raw) : raw;
	return typeof id === 'number' && Number.isFinite(id) ? id : null;
}

export async function routeNotificationTap(
	payload: NotificationTapPayload | null | undefined
): Promise<void> {
	const notificationId = tappedNotificationId(payload);
	if (notificationId === null) return;

	let task = getTasks().find((t) => notificationIdForTaskId(t.id) === notificationId);
	if (!task) {
		// A tap can arrive before the store has loaded the tasks.
		try {
			await tasksActions.fetchAll();
			task = getTasks().find((t) => notificationIdForTaskId(t.id) === notificationId);
		} catch {
			/* offline — still land on the task list */
		}
	}

	if (task) {
		await goto('/app/todos');
		modalsActions.openEditTask(task);
		return;
	}

	// Not a task — maybe a habit reminder (same hash, `habit:` prefix in the id).
	const habit = getHabits().find((h) => habitNotificationId(h.id) === notificationId);
	if (habit) await goto('/app/habits');
}

/** Subscribe to notification taps. Call once, on the client, inside Tauri. */
export async function initNotificationTaps(): Promise<void> {
	if (!isTauri()) return;
	try {
		const { onAction } = await import('@tauri-apps/plugin-notification');
		await onAction((payload) => {
			void routeNotificationTap(payload as NotificationTapPayload);
		});
	} catch (e) {
		console.warn('Could not listen for notification taps:', e);
	}
}

import { browser } from '$app/environment';

/**
 * "Change task order daily" (docs/design/today-view.md §4) — a client-side
 * flag, never synced: each device decides. Off unless set.
 */
export const ROTATE_TASKS_KEY = 'paced_rotate_tasks';

export function isRotateTasksEnabled(): boolean {
	if (!browser) return false;
	try {
		return localStorage.getItem(ROTATE_TASKS_KEY) === '1';
	} catch {
		// storage unavailable (private mode etc.)
		return false;
	}
}

export function setRotateTasksEnabled(enabled: boolean): void {
	if (!browser) return;
	try {
		if (enabled) localStorage.setItem(ROTATE_TASKS_KEY, '1');
		else localStorage.removeItem(ROTATE_TASKS_KEY);
	} catch {
		// storage unavailable
	}
}

import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('$lib/stores/tauri.svelte', () => ({ isTauri: () => true }));

const invoke = vi.fn(async () => undefined);
vi.mock('@tauri-apps/api/core', () => ({ invoke }));

vi.mock('@tauri-apps/plugin-notification', () => ({
	sendNotification: vi.fn(),
	isPermissionGranted: vi.fn(async () => true),
	requestPermission: vi.fn(async () => 'granted')
}));

import type { TasksRecord as Task } from '$lib/types';
import {
	TASK_REMINDER_ACTION_TYPE_ID,
	cancelTaskReminder,
	scheduleTaskReminder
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

describe('scheduleTaskReminder (native path)', () => {
	afterEach(async () => {
		vi.clearAllMocks();
		await cancelTaskReminder('abc123');
		vi.clearAllMocks();
	});

	it('passes the paced-task action type when scheduling a native reminder', async () => {
		await scheduleTaskReminder(makeTask());

		expect(invoke).toHaveBeenCalledWith('schedule_native_notification', {
			id: 'abc123',
			title: 'Pay rent',
			body: 'Tap to open',
			fireAt: expect.any(String),
			actionTypeId: TASK_REMINDER_ACTION_TYPE_ID
		});
	});
});

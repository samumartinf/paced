import { beforeEach, describe, expect, it, vi } from 'vitest';

const { goto, openEditTask, fetchAll, updateTask, invoke, onAction, registerActionTypes, state } =
	vi.hoisted(() => ({
		goto: vi.fn(),
		openEditTask: vi.fn(),
		fetchAll: vi.fn(),
		updateTask: vi.fn(),
		invoke: vi.fn(),
		onAction: vi.fn(),
		registerActionTypes: vi.fn(),
		state: {
			tasks: [] as Array<Record<string, unknown>>,
			tauri: true
		}
	}));

vi.mock('$lib/paraglide/messages', () => ({
	offline_toast_title: (p?: Record<string, unknown>) =>
		p ? `offline_toast_title:${Object.values(p).join(',')}` : 'offline_toast_title',
	offline_toast_description: (p?: Record<string, unknown>) =>
		p ? `offline_toast_description:${Object.values(p).join(',')}` : 'offline_toast_description',
	error_failed_action: (p?: Record<string, unknown>) =>
		p ? `error_failed_action:${Object.values(p).join(',')}` : 'error_failed_action',
	error_unexpected: (p?: Record<string, unknown>) =>
		p ? `error_unexpected:${Object.values(p).join(',')}` : 'error_unexpected',
	effort_added: (p?: Record<string, unknown>) =>
		p ? `effort_added:${Object.values(p).join(',')}` : 'effort_added',
	effort_removed_all: (p?: Record<string, unknown>) =>
		p ? `effort_removed_all:${Object.values(p).join(',')}` : 'effort_removed_all',
	effort_removed: (p?: Record<string, unknown>) =>
		p ? `effort_removed:${Object.values(p).join(',')}` : 'effort_removed',
	effort_add_error: (p?: Record<string, unknown>) =>
		p ? `effort_add_error:${Object.values(p).join(',')}` : 'effort_add_error',
	effort_remove_error: (p?: Record<string, unknown>) =>
		p ? `effort_remove_error:${Object.values(p).join(',')}` : 'effort_remove_error',
	error_action_create_habit: (p?: Record<string, unknown>) =>
		p ? `error_action_create_habit:${Object.values(p).join(',')}` : 'error_action_create_habit',
	error_action_update_habit: (p?: Record<string, unknown>) =>
		p ? `error_action_update_habit:${Object.values(p).join(',')}` : 'error_action_update_habit',
	error_action_delete_habit: (p?: Record<string, unknown>) =>
		p ? `error_action_delete_habit:${Object.values(p).join(',')}` : 'error_action_delete_habit',
	error_action_delete_daily_completions: (p?: Record<string, unknown>) =>
		p
			? `error_action_delete_daily_completions:${Object.values(p).join(',')}`
			: 'error_action_delete_daily_completions',
	error_action_handle_completion: (p?: Record<string, unknown>) =>
		p
			? `error_action_handle_completion:${Object.values(p).join(',')}`
			: 'error_action_handle_completion',
	error_action_create_completion: (p?: Record<string, unknown>) =>
		p
			? `error_action_create_completion:${Object.values(p).join(',')}`
			: 'error_action_create_completion',
	error_action_delete_completion: (p?: Record<string, unknown>) =>
		p
			? `error_action_delete_completion:${Object.values(p).join(',')}`
			: 'error_action_delete_completion',
	error_action_reorder_habits: (p?: Record<string, unknown>) =>
		p ? `error_action_reorder_habits:${Object.values(p).join(',')}` : 'error_action_reorder_habits'
}));

vi.mock('$app/navigation', () => ({ goto }));

vi.mock('$lib/stores/tauri.svelte', () => ({ isTauri: () => state.tauri }));

vi.mock('$lib/stores/modals.svelte', () => ({ modalsActions: { openEditTask } }));

vi.mock('$lib/stores/tasks.svelte', () => ({
	getTasks: () => state.tasks,
	tasksActions: { fetchAll, updateTask }
}));

vi.mock('@tauri-apps/api/core', () => ({ invoke }));

vi.mock('@tauri-apps/plugin-notification', () => ({ onAction, registerActionTypes }));

import { notificationIdForTaskId, TASK_REMINDER_ACTION_TYPE_ID } from './notifications';
import {
	initNotificationTaps,
	isDoneAction,
	routeNotificationTap,
	type NotificationTapPayload
} from './notification-taps';

const TASK = { id: 'abc123', title: 'Pay rent', status: 'todo', reminderEnabled: true };

function payloadFor(actionId: string | undefined, taskId = TASK.id): NotificationTapPayload {
	return {
		actionId,
		notification: { id: notificationIdForTaskId(taskId), title: 'Pay rent' }
	};
}

describe('isDoneAction', () => {
	it('is true only for the done action id', () => {
		expect(isDoneAction({ actionId: 'done' })).toBe(true);
		expect(isDoneAction({ actionId: 'tap' })).toBe(false);
		expect(isDoneAction({ actionId: 'com.apple.UNNotificationDefaultActionIdentifier' })).toBe(
			false
		);
		expect(isDoneAction({})).toBe(false);
		expect(isDoneAction(null)).toBe(false);
	});
});

describe('routeNotificationTap', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		state.tasks = [TASK];
		state.tauri = true;
		fetchAll.mockImplementation(async () => {
			state.tasks = [TASK];
		});
		updateTask.mockResolvedValue({ ...TASK, status: 'done' });
	});

	it('marks the task done for the done action without navigating or opening the modal', async () => {
		await routeNotificationTap(payloadFor('done'));

		expect(updateTask).toHaveBeenCalledWith(
			expect.objectContaining({ id: 'abc123', status: 'done' })
		);
		expect(goto).not.toHaveBeenCalled();
		expect(openEditTask).not.toHaveBeenCalled();
	});

	it('fetches tasks before marking done when the store is empty', async () => {
		state.tasks = [];
		await routeNotificationTap(payloadFor('done'));

		expect(fetchAll).toHaveBeenCalled();
		expect(updateTask).toHaveBeenCalledWith(
			expect.objectContaining({ id: 'abc123', status: 'done' })
		);
		expect(goto).not.toHaveBeenCalled();
	});

	it('does nothing for the done action when the notification matches no task', async () => {
		state.tasks = [];
		fetchAll.mockResolvedValue(undefined);
		await routeNotificationTap(payloadFor('done', 'other-task'));

		expect(updateTask).not.toHaveBeenCalled();
		expect(goto).not.toHaveBeenCalled();
		expect(openEditTask).not.toHaveBeenCalled();
	});

	it('routes a plain tap to the task list and opens the task modal', async () => {
		await routeNotificationTap(payloadFor('tap'));

		expect(goto).toHaveBeenCalledWith('/app/todos');
		expect(openEditTask).toHaveBeenCalledWith(TASK);
		expect(updateTask).not.toHaveBeenCalled();
	});

	it('treats an iOS default action identifier or missing actionId as a plain tap', async () => {
		await routeNotificationTap(payloadFor('com.apple.UNNotificationDefaultActionIdentifier'));
		expect(goto).toHaveBeenCalledWith('/app/todos');
		expect(openEditTask).toHaveBeenCalledWith(TASK);

		vi.clearAllMocks();
		await routeNotificationTap(payloadFor(undefined));
		expect(goto).toHaveBeenCalledWith('/app/todos');
		expect(openEditTask).toHaveBeenCalledWith(TASK);
		expect(updateTask).not.toHaveBeenCalled();
	});

	it('ignores payloads with no notification id', async () => {
		await routeNotificationTap({ actionId: 'done' });
		await routeNotificationTap(null);
		expect(updateTask).not.toHaveBeenCalled();
		expect(goto).not.toHaveBeenCalled();
	});
});

describe('initNotificationTaps', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		state.tasks = [TASK];
		state.tauri = true;
		updateTask.mockResolvedValue({ ...TASK, status: 'done' });
		registerActionTypes.mockResolvedValue(undefined);
		onAction.mockResolvedValue({ unregister: vi.fn() });
		invoke.mockResolvedValue(null);
	});

	it('does nothing outside Tauri', async () => {
		state.tauri = false;
		await initNotificationTaps();
		expect(registerActionTypes).not.toHaveBeenCalled();
		expect(onAction).not.toHaveBeenCalled();
		expect(invoke).not.toHaveBeenCalled();
	});

	it('registers the Mark done action type on the paced-task category', async () => {
		await initNotificationTaps();
		expect(registerActionTypes).toHaveBeenCalledWith([
			{
				id: TASK_REMINDER_ACTION_TYPE_ID,
				actions: [{ id: 'done', title: 'Mark done' }]
			}
		]);
		expect(onAction).toHaveBeenCalledTimes(1);
		expect(invoke).toHaveBeenCalledWith('consume_pending_notification_tap');
	});

	it('routes a tap persisted from a cold start through the same path', async () => {
		invoke.mockResolvedValueOnce(JSON.stringify(payloadFor('tap')));
		await initNotificationTaps();

		expect(goto).toHaveBeenCalledWith('/app/todos');
		expect(openEditTask).toHaveBeenCalledWith(TASK);
	});

	it('marks done for a persisted done action', async () => {
		invoke.mockResolvedValueOnce(JSON.stringify(payloadFor('done')));
		await initNotificationTaps();

		expect(updateTask).toHaveBeenCalledWith(
			expect.objectContaining({ id: 'abc123', status: 'done' })
		);
		expect(goto).not.toHaveBeenCalled();
		expect(openEditTask).not.toHaveBeenCalled();
	});

	it('clears the persisted copy after handling a live tap', async () => {
		let cb: ((payload: NotificationTapPayload) => void) | undefined;
		onAction.mockImplementationOnce(async (handler) => {
			cb = handler;
			return { unregister: vi.fn() };
		});

		await initNotificationTaps();
		invoke.mockClear();

		cb?.(payloadFor('tap'));
		await vi.waitFor(() => expect(goto).toHaveBeenCalledWith('/app/todos'));
		expect(invoke).toHaveBeenCalledWith('consume_pending_notification_tap');
	});
});

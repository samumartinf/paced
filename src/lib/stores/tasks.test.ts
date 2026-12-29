import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockDataLayer, mockDb, mockLiveQuery } = vi.hoisted(() => ({
	mockDataLayer: {
		getTasks: vi.fn(),
		getProjects: vi.fn(),
		createTask: vi.fn(),
		updateTask: vi.fn(),
		deleteTask: vi.fn(),
		createProject: vi.fn(),
		updateProject: vi.fn(),
		deleteProject: vi.fn()
	},
	mockDb: {
		tasks: { toArray: vi.fn().mockResolvedValue([]) },
		projects: { toArray: vi.fn().mockResolvedValue([]) }
	},
	mockLiveQuery: vi.fn(() => ({
		subscribe: vi.fn()
	}))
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
	error_action_create_task: (p?: Record<string, unknown>) =>
		p ? `error_action_create_task:${Object.values(p).join(',')}` : 'error_action_create_task',
	error_action_update_task: (p?: Record<string, unknown>) =>
		p ? `error_action_update_task:${Object.values(p).join(',')}` : 'error_action_update_task',
	error_action_delete_task: (p?: Record<string, unknown>) =>
		p ? `error_action_delete_task:${Object.values(p).join(',')}` : 'error_action_delete_task',
	error_action_archive_tasks: (p?: Record<string, unknown>) =>
		p ? `error_action_archive_tasks:${Object.values(p).join(',')}` : 'error_action_archive_tasks',
	error_action_create_project: (p?: Record<string, unknown>) =>
		p ? `error_action_create_project:${Object.values(p).join(',')}` : 'error_action_create_project',
	error_action_update_project: (p?: Record<string, unknown>) =>
		p ? `error_action_update_project:${Object.values(p).join(',')}` : 'error_action_update_project',
	error_action_delete_project: (p?: Record<string, unknown>) =>
		p ? `error_action_delete_project:${Object.values(p).join(',')}` : 'error_action_delete_project',
	effort_removed_all: (p?: Record<string, unknown>) =>
		p ? `effort_removed_all:${Object.values(p).join(',')}` : 'effort_removed_all',
	effort_removed: (p?: Record<string, unknown>) =>
		p ? `effort_removed:${Object.values(p).join(',')}` : 'effort_removed',
	effort_add_error: (p?: Record<string, unknown>) =>
		p ? `effort_add_error:${Object.values(p).join(',')}` : 'effort_add_error',
	effort_remove_error: (p?: Record<string, unknown>) =>
		p ? `effort_remove_error:${Object.values(p).join(',')}` : 'effort_remove_error'
}));

vi.mock('$lib/db/data-layer', () => ({ dataLayer: mockDataLayer }));
vi.mock('$lib/db/schema', () => ({ db: mockDb }));
vi.mock('dexie', () => ({ liveQuery: mockLiveQuery }));

vi.mock('$lib/stores/auth-pocketbase.svelte', () => ({
	getUser: () => ({ id: 'test-user-id', email: 'test@test.com' })
}));

vi.mock('$lib/utils/utils', () => ({
	toPocketBaseDate: () => '2024-12-25 10:30:00.000Z'
}));

vi.mock('$lib/utils/notifications', () => ({
	scheduleTaskReminder: vi.fn(),
	scheduleAllReminders: vi.fn(),
	cancelTaskReminder: vi.fn()
}));

vi.mock('$lib/utils/tip-nudge.svelte', () => ({
	onTaskCompleted: vi.fn()
}));

vi.mock('$lib/utils/rate-app-nudge.svelte', () => ({
	tickRatingCheck: vi.fn()
}));

import { tasksActions, getTasks, getProjects, getIsLoading } from './tasks.svelte';
import type { TasksRecord as Task, ProjectsRecord as Project } from '$lib/types';
import { TasksStatusOptions, TasksPriorityOptions, TasksSizeOptions } from '$lib/types';
import { asIso } from '$lib/types/helpers';

describe('Tasks Store', () => {
	const mockTask: Task = {
		id: 'task-1',
		title: 'Test Task',
		description: 'Test Description',
		status: TasksStatusOptions.todo,
		priority: TasksPriorityOptions.medium,
		size: TasksSizeOptions.M,
		userId: 'test-user-id',
		createdAt: asIso('2024-12-25 10:00:00.000Z'),
		updatedAt: asIso('2024-12-25 10:00:00.000Z')
	};

	const mockProject: Project = {
		id: 'project-1',
		name: 'Test Project',
		description: 'Test Description',
		color: 'blue',
		status: 'active',
		userId: 'test-user-id',
		createdAt: asIso('2024-12-25 10:00:00.000Z'),
		updatedAt: asIso('2024-12-25 10:00:00.000Z')
	};

	beforeEach(() => {
		vi.clearAllMocks();
	});

	describe('fetchAll', () => {
		it('fetches tasks and projects successfully', async () => {
			mockDataLayer.getTasks.mockResolvedValue([mockTask]);
			mockDataLayer.getProjects.mockResolvedValue([mockProject]);

			const result = await tasksActions.fetchAll();

			expect(result).toEqual({
				tasks: [mockTask],
				projects: [mockProject]
			});
			expect(getTasks()).toEqual([mockTask]);
			expect(getProjects()).toEqual([mockProject]);
		});

		it('handles fetch errors gracefully', async () => {
			mockDataLayer.getTasks.mockRejectedValue(new Error('Network error'));

			await expect(tasksActions.fetchAll()).rejects.toThrow('Network error');
		});

		it('sets loading state correctly during fetch', async () => {
			let loadingDuringFetch = false;

			mockDataLayer.getTasks.mockImplementation(async () => {
				loadingDuringFetch = getIsLoading();
				return [];
			});
			mockDataLayer.getProjects.mockResolvedValue([]);

			await tasksActions.fetchAll();

			expect(loadingDuringFetch).toBe(true);
			expect(getIsLoading()).toBe(false);
		});
	});

	describe('createTask', () => {
		it('creates task successfully with optimistic updates', async () => {
			const taskData: Task = {
				...mockTask,
				id: 'new-task-id'
			};

			mockDataLayer.createTask.mockResolvedValue(taskData);

			const result = await tasksActions.createTask(taskData);

			expect(result).toEqual(taskData);
			expect(mockDataLayer.createTask).toHaveBeenCalledWith(
				expect.objectContaining({
					title: taskData.title,
					description: taskData.description,
					status: taskData.status,
					priority: taskData.priority,
					size: taskData.size
				})
			);
		});
	});

	describe('updateTask', () => {
		it('updates task successfully', async () => {
			const updatedTask = { ...mockTask, title: 'Updated Task' };

			mockDataLayer.getTasks.mockResolvedValue([mockTask]);
			mockDataLayer.getProjects.mockResolvedValue([]);
			mockDataLayer.updateTask.mockResolvedValue(updatedTask);

			await tasksActions.fetchAll();
			const result = await tasksActions.updateTask(updatedTask);

			expect(result).toEqual(updatedTask);
			expect(mockDataLayer.updateTask).toHaveBeenCalledWith(
				updatedTask.id,
				expect.objectContaining({ title: 'Updated Task' })
			);
		});

		it('sends only the fields that changed (no whole-record clobber)', async () => {
			const updatedTask = { ...mockTask, status: 'done' as const };

			mockDataLayer.getTasks.mockResolvedValue([mockTask]);
			mockDataLayer.getProjects.mockResolvedValue([]);
			mockDataLayer.updateTask.mockResolvedValue(updatedTask);

			await tasksActions.fetchAll();
			await tasksActions.updateTask(updatedTask);

			expect(mockDataLayer.updateTask).toHaveBeenCalledWith(mockTask.id, { status: 'done' });
		});

		it('sends nothing when no field changed', async () => {
			mockDataLayer.getTasks.mockResolvedValue([mockTask]);
			mockDataLayer.getProjects.mockResolvedValue([]);

			await tasksActions.fetchAll();
			const result = await tasksActions.updateTask({ ...mockTask });

			expect(mockDataLayer.updateTask).not.toHaveBeenCalled();
			expect(result).toEqual(mockTask);
		});
	});

	describe('deleteTask', () => {
		it('deletes task successfully', async () => {
			mockDataLayer.getTasks.mockResolvedValue([mockTask]);
			mockDataLayer.getProjects.mockResolvedValue([]);
			mockDataLayer.deleteTask.mockResolvedValue(undefined);

			await tasksActions.fetchAll();
			await tasksActions.deleteTask(mockTask.id);

			expect(mockDataLayer.deleteTask).toHaveBeenCalledWith(mockTask.id);
			expect(getTasks()).toHaveLength(0);
		});
	});

	describe('moveTask', () => {
		it('moves task to new status successfully', async () => {
			const movedTask = { ...mockTask, status: TasksStatusOptions.done };

			mockDataLayer.getTasks.mockResolvedValue([mockTask]);
			mockDataLayer.getProjects.mockResolvedValue([]);
			mockDataLayer.updateTask.mockResolvedValue(movedTask);

			await tasksActions.fetchAll();
			const result = await tasksActions.moveTask(mockTask.id, TasksStatusOptions.done);

			expect(result.status).toBe(TasksStatusOptions.done);
			// The change must actually be sent — the optimistic store row alone is
			// not a save (Today view, FEAT-2 regression guard).
			expect(mockDataLayer.updateTask).toHaveBeenCalledWith(mockTask.id, { status: 'done' });
		});

		it('sends nothing when the task is already in that status', async () => {
			mockDataLayer.getTasks.mockResolvedValue([mockTask]);
			mockDataLayer.getProjects.mockResolvedValue([]);

			await tasksActions.fetchAll();
			const result = await tasksActions.moveTask(mockTask.id, mockTask.status);

			expect(mockDataLayer.updateTask).not.toHaveBeenCalled();
			expect(result.status).toBe(mockTask.status);
		});
	});

	describe('archiveDoneTasks', () => {
		it('archives all done tasks', async () => {
			const doneTask1 = { ...mockTask, id: 'done-1', status: TasksStatusOptions.done };
			const doneTask2 = { ...mockTask, id: 'done-2', status: TasksStatusOptions.done };
			const todoTask = { ...mockTask, id: 'todo-1', status: TasksStatusOptions.todo };

			mockDataLayer.getTasks.mockResolvedValue([doneTask1, doneTask2, todoTask]);
			mockDataLayer.getProjects.mockResolvedValue([]);
			mockDataLayer.updateTask.mockResolvedValue({});

			await tasksActions.fetchAll();
			const result = await tasksActions.archiveDoneTasks();

			expect(result.archivedCount).toBe(2);
			expect(mockDataLayer.updateTask).toHaveBeenCalledTimes(2);

			const remainingTasks = getTasks();
			expect(remainingTasks).toHaveLength(1);
			expect(remainingTasks[0].id).toBe('todo-1');
		});

		it('returns zero count when no done tasks exist', async () => {
			mockDataLayer.getTasks.mockResolvedValue([mockTask]);
			mockDataLayer.getProjects.mockResolvedValue([]);

			await tasksActions.fetchAll();
			const result = await tasksActions.archiveDoneTasks();

			expect(result.archivedCount).toBe(0);
		});
	});

	describe('project operations', () => {
		const makeCollectionMock = (overrides: Record<string, any> = {}) => ({
			getList: vi.fn(),
			create: vi.fn(),
			update: vi.fn(),
			delete: vi.fn(),
			...overrides
		});

		describe('createProject', () => {
			it('creates project successfully', async () => {
				mockDataLayer.createProject.mockResolvedValue(mockProject);

				const result = await tasksActions.createProject(mockProject);

				expect(result).toEqual(mockProject);
				expect(getProjects()).toContainEqual(mockProject);
			});
		});

		describe('updateProject', () => {
			it('updates project and related tasks', async () => {
				const updatedProject = { ...mockProject, name: 'Updated Project' };
				const projectTask = { ...mockTask, projectId: mockProject.id };

				mockDataLayer.getTasks.mockResolvedValue([projectTask]);
				mockDataLayer.getProjects.mockResolvedValue([mockProject]);
				mockDataLayer.updateProject.mockResolvedValue(updatedProject);

				await tasksActions.fetchAll();
				const result = await tasksActions.updateProject(updatedProject);

				expect(result.name).toBe('Updated Project');
			});
		});

		describe('deleteProject', () => {
			it('deletes project and updates related tasks', async () => {
				const projectTask = { ...mockTask, projectId: mockProject.id };

				mockDataLayer.getTasks.mockResolvedValue([projectTask]);
				mockDataLayer.getProjects.mockResolvedValue([mockProject]);
				mockDataLayer.deleteProject.mockResolvedValue(undefined);

				await tasksActions.fetchAll();
				await tasksActions.deleteProject(mockProject.id);

				expect(getProjects()).toHaveLength(0);

				const tasks = getTasks();
				const task = tasks.find((t) => t.id === projectTask.id);
				expect(task?.projectId).toBeUndefined();
			});
		});
	});
});

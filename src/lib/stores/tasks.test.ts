import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { tasksActions, getTasks, getProjects, getIsLoading } from './tasks.svelte';
import type { TasksRecord as Task, ProjectsRecord as Project } from '$lib/types';
import { TasksStatusOptions, TasksPriorityOptions, TasksSizeOptions } from '$lib/types';

// Use vi.hoisted() so mockPB is available when vi.mock factories are hoisted
const { mockPB } = vi.hoisted(() => ({
	mockPB: {
		collection: vi.fn().mockReturnValue({
			getList: vi.fn(),
			create: vi.fn(),
			update: vi.fn(),
			delete: vi.fn()
		}),
		authStore: {
			record: { id: 'test-user-id' }
		}
	}
}));

vi.mock('$lib/pocketbase', () => ({
	pb: mockPB
}));

// Mock toast
vi.mock('svelte-sonner', () => ({
	toast: {
		error: vi.fn(),
		success: vi.fn()
	}
}));

// Mock auth store to return a valid user (needed by fetchAll and createTask)
vi.mock('$lib/stores/auth-pocketbase.svelte', () => ({
	getUser: () => ({ id: 'test-user-id' }),
	getIsLoading: () => false,
	getIsAuthenticated: () => true
}));

// Mock utils
vi.mock('$lib/utils/utils', () => ({
	toPocketBaseDate: vi.fn(() => '2024-12-25 10:30:00.000Z')
}));

describe('Tasks Store', () => {
	const mockTask: Task = {
		id: 'task-1',
		title: 'Test Task',
		description: 'Test Description',
		status: TasksStatusOptions.todo,
		priority: TasksPriorityOptions.medium,
		size: TasksSizeOptions.M,
		userId: 'test-user-id',
		createdAt: '2024-12-25 10:00:00.000Z',
		updatedAt: '2024-12-25 10:00:00.000Z'
	};

	const mockProject: Project = {
		id: 'project-1',
		name: 'Test Project',
		description: 'Test Description',
		color: 'blue',
		status: 'active',
		userId: 'test-user-id',
		createdAt: '2024-12-25 10:00:00.000Z',
		updatedAt: '2024-12-25 10:00:00.000Z'
	};

	beforeEach(() => {
		vi.clearAllMocks();
	});

	describe('fetchAll', () => {
		it('fetches tasks and projects successfully', async () => {
			const mockTasksResponse = {
				items: [mockTask]
			};
			const mockProjectsResponse = {
				items: [mockProject]
			};

			mockPB.collection.mockImplementation((collection) => ({
				getList: vi.fn().mockResolvedValue(
					collection === 'tasks' ? mockTasksResponse : mockProjectsResponse
				)
			}));

			const result = await tasksActions.fetchAll();

			expect(result).toEqual({
				tasks: [mockTask],
				projects: [mockProject]
			});
			expect(getTasks()).toEqual([mockTask]);
			expect(getProjects()).toEqual([mockProject]);
		});

		it('handles fetch errors gracefully', async () => {
			const error = new Error('Network error');
			mockPB.collection.mockReturnValue({
				getList: vi.fn().mockRejectedValue(error)
			});

			await expect(tasksActions.fetchAll()).rejects.toThrow('Network error');
		});

		it('sets loading state correctly during fetch', async () => {
			let loadingDuringFetch = false;
			
			mockPB.collection.mockReturnValue({
				getList: vi.fn().mockImplementation(async () => {
					loadingDuringFetch = getIsLoading();
					return { items: [] };
				})
			});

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

			mockPB.collection.mockReturnValue({
				create: vi.fn().mockResolvedValue(taskData)
			});

			const result = await tasksActions.createTask(taskData);

			expect(result).toEqual(taskData);
			expect(mockPB.collection().create).toHaveBeenCalledWith(
				expect.objectContaining({
					title: taskData.title,
					description: taskData.description,
					status: taskData.status,
					priority: taskData.priority,
					size: taskData.size
				})
			);
		});

		it('reverts optimistic update on create failure', async () => {
			const taskData: Task = { ...mockTask };
			const error = new Error('Create failed');

			// fetchAll needs getList; createTask needs create
			mockPB.collection.mockImplementation((name: string) => ({
				getList: vi.fn().mockResolvedValue({ items: [] }),
				create: vi.fn().mockRejectedValue(error),
				update: vi.fn(),
				delete: vi.fn()
			}));

			// Start with empty state
			await tasksActions.fetchAll();

			await expect(tasksActions.createTask(taskData)).rejects.toThrow('Create failed');
			
			// Tasks should be empty again after rollback
			const tasks = getTasks();
			expect(tasks.filter(t => !t.id.startsWith('temp-'))).toHaveLength(0);
		});
	});

	describe('updateTask', () => {
		it('updates task successfully', async () => {
			const updatedTask = { ...mockTask, title: 'Updated Task' };

			// Setup initial state with one task
			mockPB.collection.mockReturnValue({
				getList: vi.fn().mockResolvedValue({ items: [mockTask] }),
				update: vi.fn().mockResolvedValue(updatedTask)
			});

			await tasksActions.fetchAll();
			const result = await tasksActions.updateTask(updatedTask);

			expect(result).toEqual(updatedTask);
			expect(mockPB.collection().update).toHaveBeenCalledWith(
				updatedTask.id,
				expect.objectContaining({
					title: updatedTask.title,
					description: updatedTask.description,
					status: updatedTask.status,
					priority: updatedTask.priority,
					size: updatedTask.size
				})
			);
		});

		it('reverts optimistic update on update failure', async () => {
			const updatedTask = { ...mockTask, title: 'Updated Task' };
			const error = new Error('Update failed');

			mockPB.collection.mockReturnValue({
				getList: vi.fn().mockResolvedValue({ items: [mockTask] }),
				update: vi.fn().mockRejectedValue(error)
			});

			await tasksActions.fetchAll();

			await expect(tasksActions.updateTask(updatedTask)).rejects.toThrow('Update failed');
			
			// Task should be reverted to original state
			const tasks = getTasks();
			const task = tasks.find(t => t.id === mockTask.id);
			expect(task?.title).toBe(mockTask.title);
		});
	});

	describe('deleteTask', () => {
		it('deletes task successfully', async () => {
			mockPB.collection.mockReturnValue({
				getList: vi.fn().mockResolvedValue({ items: [mockTask] }),
				delete: vi.fn().mockResolvedValue(undefined)
			});

			await tasksActions.fetchAll();
			await tasksActions.deleteTask(mockTask.id);

			expect(mockPB.collection().delete).toHaveBeenCalledWith(mockTask.id);
			expect(getTasks()).toHaveLength(0);
		});

		it('reverts optimistic update on delete failure', async () => {
			const error = new Error('Delete failed');

			mockPB.collection.mockReturnValue({
				getList: vi.fn().mockResolvedValue({ items: [mockTask] }),
				delete: vi.fn().mockRejectedValue(error)
			});

			await tasksActions.fetchAll();

			await expect(tasksActions.deleteTask(mockTask.id)).rejects.toThrow('Delete failed');
			
			// Task should be restored
			expect(getTasks()).toHaveLength(1);
		});
	});

	describe('moveTask', () => {
		it('moves task to new status successfully', async () => {
			const movedTask = { ...mockTask, status: TasksStatusOptions.done };

			mockPB.collection.mockReturnValue({
				getList: vi.fn().mockResolvedValue({ items: [mockTask] }),
				update: vi.fn().mockResolvedValue(movedTask)
			});

			await tasksActions.fetchAll();
			const result = await tasksActions.moveTask(mockTask.id, TasksStatusOptions.done);

			expect(result.status).toBe(TasksStatusOptions.done);
		});
	});

	describe('archiveDoneTasks', () => {
		it('archives all done tasks', async () => {
			const doneTask1 = { ...mockTask, id: 'done-1', status: TasksStatusOptions.done };
			const doneTask2 = { ...mockTask, id: 'done-2', status: TasksStatusOptions.done };
			const todoTask = { ...mockTask, id: 'todo-1', status: TasksStatusOptions.todo };

			mockPB.collection.mockReturnValue({
				getList: vi.fn().mockResolvedValue({ items: [doneTask1, doneTask2, todoTask] }),
				update: vi.fn().mockResolvedValue({})
			});

			await tasksActions.fetchAll();
			const result = await tasksActions.archiveDoneTasks();

			expect(result.archivedCount).toBe(2);
			expect(mockPB.collection().update).toHaveBeenCalledTimes(2);
			
			// Only todo task should remain
			const remainingTasks = getTasks();
			expect(remainingTasks).toHaveLength(1);
			expect(remainingTasks[0].id).toBe('todo-1');
		});

		it('returns zero count when no done tasks exist', async () => {
			mockPB.collection.mockReturnValue({
				getList: vi.fn().mockResolvedValue({ items: [mockTask] })
			});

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
				mockPB.collection.mockImplementation((name: string) =>
					makeCollectionMock({
						create: vi.fn().mockResolvedValue(mockProject),
						getList: vi.fn().mockResolvedValue({ items: [] })
					})
				);

				// Reset state with empty fetchAll first
				await tasksActions.fetchAll();

				const result = await tasksActions.createProject(mockProject);

				expect(result).toEqual(mockProject);
				expect(getProjects()).toContainEqual(mockProject);
			});
		});

		describe('updateProject', () => {
			it('updates project and related tasks', async () => {
				const updatedProject = { ...mockProject, name: 'Updated Project' };
				const projectTask = { ...mockTask, projectId: mockProject.id };

				// fetchAll needs both tasks and projects
				mockPB.collection.mockImplementation((name: string) =>
					makeCollectionMock({
						getList: vi.fn().mockResolvedValue(
							name === 'projects' ? { items: [mockProject] } : { items: [projectTask] }
						),
						update: vi.fn().mockResolvedValue(updatedProject)
					})
				);

				await tasksActions.fetchAll();
				const result = await tasksActions.updateProject(updatedProject);

				expect(result.name).toBe('Updated Project');
			});
		});

		describe('deleteProject', () => {
			it('deletes project and updates related tasks', async () => {
				const projectTask = { ...mockTask, projectId: mockProject.id };

				mockPB.collection.mockImplementation((name: string) =>
					makeCollectionMock({
						getList: vi.fn().mockResolvedValue(
							name === 'projects' ? { items: [mockProject] } : { items: [projectTask] }
						),
						delete: vi.fn().mockResolvedValue(undefined)
					})
				);

				await tasksActions.fetchAll();
				await tasksActions.deleteProject(mockProject.id);

				expect(getProjects()).toHaveLength(0);
				
				// Task should have project cleared
				const tasks = getTasks();
				const task = tasks.find(t => t.id === projectTask.id);
				expect(task?.projectId).toBeUndefined();
			});
		});
	});
});
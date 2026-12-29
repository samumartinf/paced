import type { TasksRecord as Task, ProjectsRecord as Project } from '$lib/types';
import { toast } from 'svelte-sonner';
import { toPocketBaseDate } from '$lib/utils/utils';
import { getUser } from '$lib/stores/auth-pocketbase.svelte';
import {
	scheduleTaskReminder,
	scheduleAllReminders,
	cancelTaskReminder
} from '$lib/utils/notifications';
import { onTaskCompleted } from '$lib/utils/tip-nudge.svelte';
import { tickRatingCheck } from '$lib/utils/rate-app-nudge.svelte';
import { dataLayer } from '$lib/db/data-layer';
import { liveQuery } from 'dexie';
import { db } from '$lib/db/schema';
import * as m from '$lib/paraglide/messages';

// Fields a task update may carry. Only the ones that actually changed are sent
// (see updateTask): a status change on one device must not overwrite a title
// edited on another device or an offline edit that synced in between.
const TASK_UPDATABLE_FIELDS = [
	'title',
	'description',
	'status',
	'priority',
	'size',
	'dueDate',
	'projectId',
	'labels',
	'effortCount',
	'lastNotificationId',
	'reminderEnabled',
	'reminderDateTime',
	'reminderType'
] as const;

/** How PocketBase stores the value: undefined/null stay null, description ''. */
function normaliseTaskField(
	field: (typeof TASK_UPDATABLE_FIELDS)[number],
	value: unknown
): unknown {
	if (field === 'description') return value || '';
	if (field === 'reminderEnabled') return value || false;
	return value ?? null;
}

let internalTasks = $state<Task[]>([]);
let internalProjects = $state<Project[]>([]);
let internalIsLoading = $state(false);
let internalIsInitialLoading = $state(false);
let internalError = $state<string | null>(null);

// Subscribe to Dexie liveQuery for reactive UI updates when Dexie changes
// (from RT bridge, pullChanges, or local writes). Visibility mirrors the
// PocketBase rules: own rows + shared projects (sharedWith contains my
// email) + every task that belongs to a visible project.
if (typeof indexedDB !== 'undefined') {
	liveQuery(async () => ({
		tasks: await db.tasks.toArray(),
		projects: await db.projects.toArray()
	})).subscribe({
		next: ({ tasks, projects }) => {
			const u = getUser();
			const uid = u?.id;
			const email = (u?.email || '').toLowerCase();
			if (!uid) {
				// Nobody is signed in: never publish what is left in the local DB.
				internalProjects = [];
				internalTasks = [];
				return;
			}
			const visibleProjects = (projects as unknown as Project[]).filter((p) => {
				const shared = Array.isArray(p.sharedWith) ? (p.sharedWith as string[]) : [];
				return p.userId === uid || shared.some((e) => String(e).toLowerCase() === email);
			});
			const ids = new Set(visibleProjects.map((p) => p.id));
			internalProjects = visibleProjects;
			internalTasks = (tasks as unknown as Task[]).filter(
				(t) => t.userId === uid || (!!t.projectId && ids.has(t.projectId))
			);
		},
		error: (err) => console.error('liveQuery error (tasks/projects):', err)
	});
}

// Getter functions to access state
export function getTasks(): Task[] {
	return internalTasks;
}

export function getProjects(): Project[] {
	return internalProjects;
}

export function getTasksByProject(projectId: string): Task[] {
	return internalTasks.filter((task) => task.projectId === projectId);
}

export function getTasksByStatus(status: Task['status']): Task[] {
	return internalTasks.filter((task) => task.status === status);
}

export function getIsLoading(): boolean {
	return internalIsLoading;
}

export function getIsInitialLoading(): boolean {
	return internalIsInitialLoading;
}

export function getError(): string | null {
	return internalError;
}

export function getTasksSortedByDueDate(): Task[] {
	return [...internalTasks].sort((a, b) => {
		// Tasks without due dates go to the end
		if (!a.dueDate && !b.dueDate) return 0;
		if (!a.dueDate) return 1;
		if (!b.dueDate) return -1;

		return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
	});
}

export function getOverdueTasks(): Task[] {
	const now = new Date();
	now.setHours(23, 59, 59, 999); // End of today

	return internalTasks.filter(
		(task) => task.dueDate && new Date(task.dueDate) < now && task.status !== 'done'
	);
}

export function getTasksDueToday(): Task[] {
	const today = new Date();
	const tomorrow = new Date(today);
	tomorrow.setDate(tomorrow.getDate() + 1);

	today.setHours(0, 0, 0, 0);
	tomorrow.setHours(0, 0, 0, 0);

	return internalTasks.filter((task) => {
		if (!task.dueDate || task.status === 'done') return false;
		const taskDueDate = new Date(task.dueDate);
		return taskDueDate >= today && taskDueDate < tomorrow;
	});
}

// Helper function to check if error is due to being offline
function isOfflineError(error: any): boolean {
	return (
		error instanceof TypeError &&
		(error.message.includes('Failed to fetch') ||
			error.message.includes('Network request failed') ||
			error.message.includes('fetch'))
	);
}

// Helper function to show appropriate error message
function handleError(error: any, action: string) {
	if (isOfflineError(error)) {
		toast.error(m.offline_toast_title(), {
			description: m.offline_toast_description(),
			duration: 4000
		});
	} else {
		const message = error instanceof Error ? error.message : m.error_unexpected();
		toast.error(m.error_failed_action({ action }), {
			description: message,
			duration: 4000
		});
	}
}

// Actions to update the state and handle server communication
export const tasksActions = {
	// Fetch active tasks and projects (excluding archived)
	fetchAll: async () => {
		try {
			internalIsLoading = true;
			internalIsInitialLoading = true;
			internalError = null;

			const user = getUser();
			if (!user?.id) {
				throw new Error('User not found');
			}

			const fetchedProjects = await dataLayer.getProjects();
			const fetchedTasks = await dataLayer.getTasks();

			if (!fetchedTasks || !Array.isArray(fetchedTasks)) {
				throw new Error('Invalid tasks response format');
			}

			if (!fetchedProjects || !Array.isArray(fetchedProjects)) {
				throw new Error('Invalid projects response format');
			}

			internalTasks = fetchedTasks as unknown as Task[];
			internalProjects = fetchedProjects as unknown as Project[];

			// Schedule reminders for tasks with reminders enabled
			await scheduleAllReminders(internalTasks);

			return { tasks: fetchedTasks, projects: fetchedProjects };
		} catch (err) {
			console.error('Error in fetchAll:', err);
			const errorMessage = err instanceof Error ? err.message : 'Failed to fetch data';
			internalError = errorMessage;
			throw err;
		} finally {
			internalIsLoading = false;
			internalIsInitialLoading = false;
		}
	},

	// Fetch archived tasks and projects
	fetchArchived: async () => {
		try {
			internalIsLoading = true;
			internalError = null;

			const user = getUser();
			if (!user?.id) {
				throw new Error('User not found');
			}

			const fetchedProjects = await dataLayer.getProjects();
			const fetchedTasks = await dataLayer.getTasks('archived');

			if (!fetchedTasks || !Array.isArray(fetchedTasks)) {
				throw new Error('Invalid tasks response format');
			}

			if (!fetchedProjects || !Array.isArray(fetchedProjects)) {
				throw new Error('Invalid projects response format');
			}

			internalTasks = fetchedTasks as unknown as Task[];
			internalProjects = fetchedProjects as unknown as Project[];

			return { tasks: fetchedTasks, projects: fetchedProjects };
		} catch (err) {
			console.error('Error in fetchArchived:', err);
			const errorMessage = err instanceof Error ? err.message : 'Failed to fetch archived data';
			internalError = errorMessage;
			throw err;
		} finally {
			internalIsLoading = false;
		}
	},

	// Create a new task
	createTask: async (taskData: Task) => {
		const user = getUser();
		if (!user?.id) {
			throw new Error('User not found');
		}

		// Create optimistic task
		const optimisticTask: Task = {
			id: `temp-${Date.now()}`,
			title: taskData.title,
			description: taskData.description || undefined,
			status: taskData.status || 'todo',
			priority: taskData.priority || 'medium',
			projectId: taskData.projectId || undefined,
			labels: taskData.labels,
			size: taskData.size || undefined,
			dueDate: taskData.dueDate || undefined,
			userId: user.id,
			createdAt: toPocketBaseDate(),
			updatedAt: toPocketBaseDate(),
			reminderEnabled: taskData.reminderEnabled || false,
			reminderDateTime: taskData.reminderDateTime || undefined,
			reminderType: taskData.reminderType || undefined
		};
		const createTaskData = {
			title: optimisticTask.title,
			description: optimisticTask.description,
			status: optimisticTask.status,
			priority: optimisticTask.priority,
			size: optimisticTask.size,
			labels: optimisticTask.labels,
			dueDate: optimisticTask.dueDate,
			projectId: optimisticTask.projectId,
			userId: user.id,
			reminderEnabled: optimisticTask.reminderEnabled,
			reminderDateTime: optimisticTask.reminderDateTime,
			reminderType: optimisticTask.reminderType
		};

		// Optimistically update UI
		internalTasks = [...internalTasks, optimisticTask];

		try {
			internalIsLoading = true;
			internalError = null;

			const newTask = await dataLayer.createTask(createTaskData);

			// Replace optimistic task with real task
			internalTasks = internalTasks.map((task) =>
				task.id === optimisticTask.id ? (newTask as unknown as Task) : task
			);

			// Schedule reminder if enabled
			if (newTask.reminderEnabled) {
				await scheduleTaskReminder(newTask as unknown as Task);
			}

			return newTask;
		} catch (err) {
			console.error('Failed to create task:', err);

			// Revert optimistic update
			internalTasks = internalTasks.filter((task) => task.id !== optimisticTask.id);
			handleError(err, m.error_action_create_task());
			throw err;
		} finally {
			internalIsLoading = false;
		}
	},

	// Update an existing task
	updateTask: async (updatedTask: Task, previousTask?: Task) => {
		// Store original task for potential rollback. `previousTask` lets moveTask
		// hand over the pre-move snapshot so the diff below still sees the change
		// (SYNC: the store row is already optimistic by then).
		const originalTask = previousTask ?? internalTasks.find((t) => t.id === updatedTask.id);
		if (!originalTask) {
			throw new Error('Task not found');
		}

		// Send only what changed. Sending the whole task (the old behaviour)
		// overwrites every other field with this device's copy, losing a
		// concurrent edit from another device or an offline edit that synced in
		// between (docs: whole-record LWW clobbering).
		const updateData: Record<string, unknown> = {};
		for (const field of TASK_UPDATABLE_FIELDS) {
			const next = normaliseTaskField(
				field,
				(updatedTask as unknown as Record<string, unknown>)[field]
			);
			const prev = normaliseTaskField(
				field,
				(originalTask as unknown as Record<string, unknown>)[field]
			);
			if (next !== prev) updateData[field] = next;
		}
		if (Object.keys(updateData).length === 0) {
			return originalTask;
		}

		// Optimistically update UI
		const optimisticTask = { ...updatedTask, updatedAt: toPocketBaseDate() };
		internalTasks = internalTasks.map((t) => (t.id === updatedTask.id ? optimisticTask : t));

		try {
			internalIsLoading = true;
			internalError = null;

			const task = await dataLayer.updateTask(updatedTask.id, updateData);
			const deserializedTask = task as unknown as Task;

			// Replace optimistic update with server response
			internalTasks = internalTasks.map((t) =>
				t.id === deserializedTask.id ? deserializedTask : t
			);

			// Reschedule or cancel reminder
			if (deserializedTask.reminderEnabled) {
				await scheduleTaskReminder(deserializedTask as Task);
			} else {
				await cancelTaskReminder(deserializedTask.id);
			}

			// Track completed tasks for tip/donation nudge and rating nudge
			if (updatedTask.status === 'done' && originalTask.status !== 'done') {
				onTaskCompleted();
				tickRatingCheck();
			}

			return deserializedTask;
		} catch (err) {
			console.error('Failed to update task:', err);

			// Revert optimistic update
			internalTasks = internalTasks.map((t) => (t.id === originalTask.id ? originalTask : t));
			handleError(err, m.error_action_update_task());
			throw err;
		} finally {
			internalIsLoading = false;
		}
	},

	// Delete a task
	deleteTask: async (taskId: string) => {
		// Store original task for potential rollback
		const originalTask = internalTasks.find((t) => t.id === taskId);
		if (!originalTask) {
			throw new Error('Task not found');
		}

		// Optimistically remove task from UI
		internalTasks = internalTasks.filter((t) => t.id !== taskId);
		await cancelTaskReminder(taskId);

		try {
			internalIsLoading = true;
			internalError = null;

			await dataLayer.deleteTask(taskId);
			// Task already removed optimistically, no need to update again
		} catch (err) {
			console.error('Failed to delete task:', err);

			// Revert optimistic update
			internalTasks = [...internalTasks, originalTask];
			handleError(err, m.error_action_delete_task());
			throw err;
		} finally {
			internalIsLoading = false;
		}
	},

	// Move task to different status
	moveTask: async (taskId: string, newStatus: Task['status']) => {
		const task = internalTasks.find((t) => t.id === taskId);
		if (!task) {
			throw new Error('Task not found');
		}

		// updateTask does the optimistic write, the field diff and the sync; it
		// needs the pre-move task so the status change is part of that diff.
		const optimisticTask = { ...task, status: newStatus, updatedAt: toPocketBaseDate() };

		try {
			return await tasksActions.updateTask(optimisticTask, task);
		} catch (err) {
			// updateTask already handles rollback, so we just need to propagate the error
			internalError = err instanceof Error ? err.message : 'Failed to move task';
			throw err;
		}
	},

	// Archive done tasks
	archiveDoneTasks: async () => {
		const doneTasks = internalTasks.filter((task) => task.status === 'done');
		if (doneTasks.length === 0) {
			return { archivedCount: 0 };
		}

		try {
			internalIsLoading = true;
			internalError = null;

			// Optimistically remove done tasks from UI
			internalTasks = internalTasks.filter((task) => task.status !== 'done');

			// Archive all done tasks
			const archivePromises = doneTasks.map((task) =>
				dataLayer.updateTask(task.id, { status: 'archived' })
			);

			await Promise.all(archivePromises);

			// This path bypasses updateTask, so pull any reminder the archived
			// task still has armed.
			await Promise.all(doneTasks.map((task) => cancelTaskReminder(task.id)));

			return { archivedCount: doneTasks.length };
		} catch (err) {
			console.error('Failed to archive done tasks:', err);

			// Revert optimistic update
			internalTasks = [...internalTasks, ...doneTasks];
			handleError(err, m.error_action_archive_tasks());
			throw err;
		} finally {
			internalIsLoading = false;
		}
	},

	// Create a new project
	createProject: async (projectData: Project) => {
		const user = getUser();
		if (!user?.id) {
			throw new Error('User not found');
		}

		// Create optimistic project
		const optimisticProject: Project = {
			id: `temp-${Date.now()}`,
			name: projectData.name,
			description: projectData.description || undefined,
			status: projectData.status,
			color: projectData.color,
			startDate: projectData.startDate || undefined,
			endDate: projectData.endDate || undefined,
			userId: user.id,
			sharedWith: projectData.sharedWith ?? [],
			createdAt: toPocketBaseDate(),
			updatedAt: toPocketBaseDate()
		};
		const createProjectData = {
			name: optimisticProject.name,
			description: optimisticProject.description,
			color: optimisticProject.color,
			status: optimisticProject.status,
			startDate: optimisticProject.startDate,
			endDate: optimisticProject.endDate,
			userId: user.id,
			sharedWith: optimisticProject.sharedWith
		};

		// Optimistically update UI
		internalProjects = [...internalProjects, optimisticProject];

		try {
			internalIsLoading = true;
			internalError = null;

			const newProject = await dataLayer.createProject(createProjectData);
			const deserializedProject = newProject as unknown as Project;

			// Replace optimistic project with real project
			internalProjects = internalProjects.map((project) =>
				project.id === optimisticProject.id ? deserializedProject : project
			);

			return deserializedProject;
		} catch (err) {
			console.error('Failed to create project:', err);

			// Revert optimistic update
			internalProjects = internalProjects.filter((project) => project.id !== optimisticProject.id);
			handleError(err, m.error_action_create_project());
			throw err;
		} finally {
			internalIsLoading = false;
		}
	},

	// Update an existing project
	updateProject: async (updatedProject: Project) => {
		// Store original project for potential rollback
		const originalProject = internalProjects.find((p) => p.id === updatedProject.id);
		if (!originalProject) {
			throw new Error('Project not found');
		}

		// Store original tasks for potential rollback
		const originalTasks = internalTasks.filter((task) => task.projectId === updatedProject.id);

		// Optimistically update UI
		const optimisticProject = { ...updatedProject, updatedAt: toPocketBaseDate() };
		internalProjects = internalProjects.map((p) =>
			p.id === updatedProject.id ? optimisticProject : p
		);

		// Also update the project reference in tasks optimistically
		internalTasks = internalTasks.map((task) =>
			task.projectId === optimisticProject.id
				? { ...task, project: optimisticProject, updatedAt: toPocketBaseDate() }
				: task
		);

		try {
			internalIsLoading = true;
			internalError = null;

			const project = await dataLayer.updateProject(
				updatedProject.id,
				updatedProject as unknown as Record<string, unknown>
			);
			const deserializedProject = project as unknown as Project;

			// Replace optimistic update with server response
			internalProjects = internalProjects.map((p) =>
				p.id === deserializedProject.id ? deserializedProject : p
			);

			// Also update the project reference in tasks with server data
			internalTasks = internalTasks.map((task) =>
				task.projectId === deserializedProject.id
					? { ...task, project: deserializedProject, updatedAt: toPocketBaseDate() }
					: task
			);

			return deserializedProject;
		} catch (err) {
			console.error('Failed to update project:', err);

			// Revert optimistic updates
			internalProjects = internalProjects.map((p) =>
				p.id === originalProject.id ? originalProject : p
			);
			internalTasks = internalTasks.map((task) => {
				const originalTask = originalTasks.find((t) => t.id === task.id);
				return originalTask || task;
			});
			handleError(err, m.error_action_update_project());
			throw err;
		} finally {
			internalIsLoading = false;
		}
	},

	// Delete a project
	deleteProject: async (projectId: string) => {
		// Store original data for potential rollback
		const originalProject = internalProjects.find((p) => p.id === projectId);
		if (!originalProject) {
			throw new Error('Project not found');
		}

		const originalTasksWithProject = internalTasks.filter((task) => task.projectId === projectId);

		// Optimistically remove project and update tasks
		internalProjects = internalProjects.filter((p) => p.id !== projectId);
		internalTasks = internalTasks.map((task) =>
			task.projectId === projectId
				? { ...task, projectId: undefined, project: undefined, updatedAt: toPocketBaseDate() }
				: task
		);

		try {
			internalIsLoading = true;
			internalError = null;

			await dataLayer.deleteProject(projectId);
			// Project and tasks already updated optimistically, no need to update again
		} catch (err) {
			console.error('Failed to delete project:', err);

			// Revert optimistic updates
			internalProjects = [...internalProjects, originalProject];
			internalTasks = internalTasks.map((task) => {
				const originalTask = originalTasksWithProject.find((t) => t.id === task.id);
				return originalTask || task;
			});
			handleError(err, m.error_action_delete_project());
			throw err;
		} finally {
			internalIsLoading = false;
		}
	},

	// Add effort token to a task
	addEffortToken: async (taskId: string) => {
		const task = internalTasks.find((t) => t.id === taskId);
		if (!task) {
			throw new Error('Task not found');
		}

		const currentEffort = task.effortCount || 0;
		const newEffort = currentEffort + 1;

		// Optimistically update UI
		const optimisticTask = { ...task, effortCount: newEffort, updatedAt: toPocketBaseDate() };
		internalTasks = internalTasks.map((t) => (t.id === taskId ? optimisticTask : t));

		try {
			// Call updateTask which handles the server sync
			await tasksActions.updateTask(optimisticTask);

			// Show positive feedback
			toast.success(m.effort_added({ count: String(newEffort) }));
		} catch (err) {
			// updateTask already handles rollback, so we just need to propagate the error
			internalError = err instanceof Error ? err.message : m.effort_add_error();
			throw err;
		}
	},

	// Remove effort token from a task
	removeEffortToken: async (taskId: string) => {
		const task = internalTasks.find((t) => t.id === taskId);
		if (!task) {
			throw new Error('Task not found');
		}

		const currentEffort = task.effortCount || 0;
		if (currentEffort <= 0) {
			return; // Nothing to remove
		}

		const newEffort = Math.max(0, currentEffort - 1);

		// Optimistically update UI
		const optimisticTask = {
			...task,
			effortCount: newEffort === 0 ? undefined : newEffort,
			updatedAt: toPocketBaseDate()
		};
		internalTasks = internalTasks.map((t) => (t.id === taskId ? optimisticTask : t));

		try {
			// Call updateTask which handles the server sync
			await tasksActions.updateTask(optimisticTask);

			// Show feedback
			if (newEffort === 0) {
				toast.success(m.effort_removed_all());
			} else {
				toast.success(m.effort_removed({ count: String(newEffort) }));
			}
		} catch (err) {
			// updateTask already handles rollback, so we just need to propagate the error
			internalError = err instanceof Error ? err.message : m.effort_remove_error();
			throw err;
		}
	}
};

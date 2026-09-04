import type { TasksRecord as Task, ProjectsRecord as Project } from '$lib/types';
import { toast } from 'svelte-sonner';
import { pb } from '$lib/pocketbase';
import { toPocketBaseDate } from '$lib/utils/utils';
import { getUser } from '$lib/stores/auth-pocketbase.svelte';
import { scheduleTaskReminder, scheduleAllReminders, cancelTaskReminder } from '$lib/utils/notifications';
import { onTaskCompleted } from '$lib/utils/tip-nudge.svelte';
import { tickRatingCheck } from '$lib/utils/rate-app-nudge.svelte';

let internalTasks = $state<Task[]>([]);
let internalProjects = $state<Project[]>([]);
let internalIsLoading = $state(false);
let internalIsInitialLoading = $state(false);
let internalError = $state<string | null>(null);
let tasksUnsubscribe: (() => void) | null = null;
let projectsUnsubscribe: (() => void) | null = null;

// Getter functions to access state
export function getTasks(): Task[] {
  return internalTasks;
}

export function getProjects(): Project[] {
  return internalProjects;
}

export function getTasksByProject(projectId: string): Task[] {
  return internalTasks.filter(task => task.projectId === projectId);
}

export function getTasksByStatus(status: Task["status"]): Task[] {
  return internalTasks.filter(task => task.status === status);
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

  return internalTasks.filter(task =>
    task.dueDate &&
    new Date(task.dueDate) < now &&
    task.status !== 'done'
  );
}

export function getTasksDueToday(): Task[] {
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  today.setHours(0, 0, 0, 0);
  tomorrow.setHours(0, 0, 0, 0);

  return internalTasks.filter(task => {
    if (!task.dueDate || task.status === 'done') return false;
    const taskDueDate = new Date(task.dueDate);
    return taskDueDate >= today && taskDueDate < tomorrow;
  });
}

// Helper function to check if error is due to being offline
function isOfflineError(error: any): boolean {
  return error instanceof TypeError &&
    (error.message.includes('Failed to fetch') ||
      error.message.includes('Network request failed') ||
      error.message.includes('fetch'));
}

// Helper function to show appropriate error message
function handleError(error: any, action: string) {
  if (isOfflineError(error)) {
    toast.error(`Can't ${action} while offline`, {
      description: 'Please check your internet connection and try again.',
      duration: 4000
    });
  } else {
    const message = error instanceof Error ? error.message : 'An unexpected error occurred';
    toast.error(`Failed to ${action}`, {
      description: message,
      duration: 4000
    });
  }
}


// Real-time subscription management
async function setupRealTimeSubscriptions() {
  const user = getUser();
  if (!user?.id) return;

  // Cleanup existing subscriptions
  cleanupRealTimeSubscriptions();

  try {
    // Subscribe to tasks changes
    // PocketBase enforces access rules server-side, so we receive only authorized records
    tasksUnsubscribe = await pb.collection('tasks').subscribe('*', (e) => {
      const isArchivedView = internalTasks.some(task => task.status === 'archived');
      const recordIsArchived = e.record?.status === 'archived';
      
      // For active view, ignore archived records
      if (!isArchivedView && recordIsArchived) return;
      // For archived view, ignore non-archived records  
      if (isArchivedView && !recordIsArchived) return;

      if (e.action === 'create') {
        // Add new task if not already present
        // Check both by ID and by temporary optimistic tasks (title + userId + recent timestamp)
        const newTask = e.record as Task;
        const existingTask = internalTasks.find(task => 
          task.id === newTask.id || 
          (task.id.startsWith('temp-') && task.title === newTask.title && task.userId === newTask.userId)
        );
        
        if (!existingTask) {
          internalTasks = [...internalTasks, newTask];
        } else if (existingTask.id.startsWith('temp-')) {
          // Replace optimistic task with real task
          internalTasks = internalTasks.map(task =>
            task.id === existingTask.id ? newTask : task
          );
        }
      } else if (e.action === 'update') {
        // Update existing task
        internalTasks = internalTasks.map(task =>
          task.id === e.record.id ? e.record as Task : task
        );
      } else if (e.action === 'delete') {
        // Remove deleted task
        internalTasks = internalTasks.filter(task => task.id !== e.record.id);
      }
    });

    // Subscribe to projects changes
    // PocketBase enforces access rules server-side, so we receive only authorized records
    projectsUnsubscribe = await pb.collection('projects').subscribe('*', (e) => {
      if (e.action === 'create') {
        // Add new project if not already present
        // Check both by ID and by temporary optimistic projects (name + userId)
        const newProject = e.record as Project;
        const existingProject = internalProjects.find(project => 
          project.id === newProject.id || 
          (project.id.startsWith('temp-') && project.name === newProject.name && project.userId === newProject.userId)
        );
        
        if (!existingProject) {
          internalProjects = [...internalProjects, newProject];
        } else if (existingProject.id.startsWith('temp-')) {
          // Replace optimistic project with real project
          internalProjects = internalProjects.map(project =>
            project.id === existingProject.id ? newProject : project
          );
        }
      } else if (e.action === 'update') {
        // Update existing project
        internalProjects = internalProjects.map(project =>
          project.id === e.record.id ? e.record as Project : project
        );
      } else if (e.action === 'delete') {
        // Remove deleted project
        internalProjects = internalProjects.filter(project => project.id !== e.record.id);
      }
    });
  } catch (error) {
    console.error('Failed to setup real-time subscriptions:', error);
  }
}

function cleanupRealTimeSubscriptions() {
  if (tasksUnsubscribe) {
    tasksUnsubscribe();
    tasksUnsubscribe = null;
  }
  if (projectsUnsubscribe) {
    projectsUnsubscribe();
    projectsUnsubscribe = null;
  }
}

// Actions to update the state and handle server communication
export const tasksActions = {
  // Setup real-time subscriptions (call this after successful authentication)
  setupRealTime: setupRealTimeSubscriptions,
  
  // Cleanup subscriptions (call this on logout or component cleanup)
  cleanupRealTime: cleanupRealTimeSubscriptions,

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

      // Fetch projects first so we can use their IDs directly in the task filter
      const projectsResult = await pb.collection('projects').getList(1, 50, {
        filter: `userId = "${user.id}" || sharedWith ~ "${user.email}"`,
        sort: '-createdAt'
      });

      const fetchedProjects = projectsResult.items;

      // Build task filter: own tasks + ALL tasks in any accessible project
      // (covers tasks created by collaborators in owned projects, and tasks in shared projects)
      const accessibleProjectIds = fetchedProjects.map(p => `projectId = "${p.id}"`);

      const projectFilter = accessibleProjectIds.length > 0
        ? ` || (${accessibleProjectIds.join(' || ')})`
        : '';

      const taskFilter = `(userId = "${user.id}"${projectFilter}) && status != "archived"`;

      const tasksResult = await pb.collection('tasks').getList(1, 100, {
        filter: taskFilter,
        sort: '-createdAt'
      });

      const fetchedTasks = tasksResult.items;


      if (!fetchedTasks || !Array.isArray(fetchedTasks)) {
        throw new Error('Invalid tasks response format');
      }

      if (!fetchedProjects || !Array.isArray(fetchedProjects)) {
        throw new Error('Invalid projects response format');
      }

      // Deserialize dates in the fetched data
      internalTasks = fetchedTasks;
      internalProjects = fetchedProjects;

      // Schedule reminders for tasks with reminders enabled
      await scheduleAllReminders(fetchedTasks as Task[]);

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

      // Fetch projects first so we can use their IDs directly in the task filter
      const projectsResult = await pb.collection('projects').getList(1, 50, {
        filter: `userId = "${user.id}" || sharedWith ~ "${user.email}"`,
        sort: '-createdAt'
      });

      const accessibleProjectIds = projectsResult.items.map(p => `projectId = "${p.id}"`);

      const projectFilter = accessibleProjectIds.length > 0
        ? ` || (${accessibleProjectIds.join(' || ')})`
        : '';

      // Fetch archived tasks from PocketBase (owned + all tasks in accessible projects)
      const tasksResult = await pb.collection('tasks').getList(1, 100, {
        filter: `(userId = "${user.id}"${projectFilter}) && status = "archived"`,
        sort: '-createdAt'
      });

      const fetchedTasks = tasksResult.items;
      const fetchedProjects = projectsResult.items;

      if (!fetchedTasks || !Array.isArray(fetchedTasks)) {
        throw new Error('Invalid tasks response format');
      }

      if (!fetchedProjects || !Array.isArray(fetchedProjects)) {
        throw new Error('Invalid projects response format');
      }

      // Deserialize dates in the fetched data
      internalTasks = fetchedTasks;
      internalProjects = fetchedProjects;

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
      reminderType: taskData.reminderType || undefined,
    };
    const createTaskData = {
      "title": optimisticTask.title,
      "description": optimisticTask.description,
      "status": optimisticTask.status,
      "priority": optimisticTask.priority,
      "size": optimisticTask.size,
      "labels": optimisticTask.labels,
      "dueDate": optimisticTask.dueDate,
      "projectId": optimisticTask.projectId,
      "userId": user.id,
      "reminderEnabled": optimisticTask.reminderEnabled,
      "reminderDateTime": optimisticTask.reminderDateTime,
      "reminderType": optimisticTask.reminderType,
    };


    // Optimistically update UI
    internalTasks = [...internalTasks, optimisticTask];

    try {
      internalIsLoading = true;
      internalError = null;

      const newTask = await pb.collection('tasks').create(createTaskData);

      // Replace optimistic task with real task
      internalTasks = internalTasks.map(task =>
        task.id === optimisticTask.id ? newTask : task
      );

      // Schedule reminder if enabled
      if (newTask.reminderEnabled) {
        await scheduleTaskReminder(newTask as Task);
      }

      return newTask;
    } catch (err) {
      console.error('Failed to create task:', err);

      // Revert optimistic update
      internalTasks = internalTasks.filter(task => task.id !== optimisticTask.id);
      handleError(err, 'create task');
      throw err;
    } finally {
      internalIsLoading = false;
    }
  },

  // Update an existing task
  updateTask: async (updatedTask: Task) => {
    console.log("reminder time: " + updatedTask.reminderDateTime);
    // Store original task for potential rollback
    const originalTask = internalTasks.find(t => t.id === updatedTask.id);
    if (!originalTask) {
      throw new Error('Task not found');
    }

    // Optimistically update UI
    const optimisticTask = { ...updatedTask, updatedAt: toPocketBaseDate() };
    internalTasks = internalTasks.map(t => t.id === updatedTask.id ? optimisticTask : t);

    try {
      internalIsLoading = true;
      internalError = null;

      // Convert undefined values to null/empty strings so PocketBase actually clears them
      const updateData = {
        ...updatedTask,
        projectId: updatedTask.projectId || null,
        dueDate: updatedTask.dueDate || null,
        size: updatedTask.size || null,
        description: updatedTask.description || "",
        reminderEnabled: updatedTask.reminderEnabled || false,
        reminderDateTime: updatedTask.reminderDateTime || null,
        reminderType: updatedTask.reminderType || null,
        lastNotificationId: updatedTask.lastNotificationId || null,
      };

      const task = await pb.collection('tasks').update(updatedTask.id, updateData);
      const deserializedTask = task;

      // Replace optimistic update with server response
      internalTasks = internalTasks.map(t => t.id === deserializedTask.id ? deserializedTask : t);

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
      internalTasks = internalTasks.map(t => t.id === originalTask.id ? originalTask : t);
      handleError(err, 'update task');
      throw err;
    } finally {
      internalIsLoading = false;
    }
  },

  // Delete a task
  deleteTask: async (taskId: string) => {
    // Store original task for potential rollback
    const originalTask = internalTasks.find(t => t.id === taskId);
    if (!originalTask) {
      throw new Error('Task not found');
    }

    // Optimistically remove task from UI
    internalTasks = internalTasks.filter(t => t.id !== taskId);
    await cancelTaskReminder(taskId);

    try {
      internalIsLoading = true;
      internalError = null;

      await pb.collection('tasks').delete(taskId);
      // Task already removed optimistically, no need to update again
    } catch (err) {
      console.error('Failed to delete task:', err);

      // Revert optimistic update
      internalTasks = [...internalTasks, originalTask];
      handleError(err, 'delete task');
      throw err;
    } finally {
      internalIsLoading = false;
    }
  },

  // Move task to different status
  moveTask: async (taskId: string, newStatus: Task["status"]) => {
    const task = internalTasks.find(t => t.id === taskId);
    if (!task) {
      throw new Error('Task not found');
    }

    // Optimistically update status immediately
    const optimisticTask = { ...task, status: newStatus, updatedAt: toPocketBaseDate() };
    internalTasks = internalTasks.map(t => t.id === taskId ? optimisticTask : t);

    try {
      // Call updateTask which handles the server sync
      return await tasksActions.updateTask(optimisticTask);
    } catch (err) {
      // updateTask already handles rollback, so we just need to propagate the error
      internalError = err instanceof Error ? err.message : 'Failed to move task';
      throw err;
    }
  },

  // Archive done tasks
  archiveDoneTasks: async () => {
    const doneTasks = internalTasks.filter(task => task.status === 'done');
    if (doneTasks.length === 0) {
      return { archivedCount: 0 };
    }

    try {
      internalIsLoading = true;
      internalError = null;

      // Optimistically remove done tasks from UI
      internalTasks = internalTasks.filter(task => task.status !== 'done');

      // Archive all done tasks
      const archivePromises = doneTasks.map(task =>
        pb.collection('tasks').update(task.id, {
          status: 'archived',
          updatedAt: toPocketBaseDate()
        })
      );

      await Promise.all(archivePromises);

      return { archivedCount: doneTasks.length };
    } catch (err) {
      console.error('Failed to archive done tasks:', err);

      // Revert optimistic update
      internalTasks = [...internalTasks, ...doneTasks];
      handleError(err, 'archive tasks');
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
      "name": optimisticProject.name,
      "description": optimisticProject.description,
      "color": optimisticProject.color,
      "status": optimisticProject.status,
      "startDate": optimisticProject.startDate,
      "endDate": optimisticProject.endDate,
      "userId": user.id,
      "sharedWith": optimisticProject.sharedWith
    };

    // Optimistically update UI
    internalProjects = [...internalProjects, optimisticProject];

    try {
      internalIsLoading = true;
      internalError = null;

      const newProject = await pb.collection('projects').create(createProjectData);
      const deserializedProject = newProject;

      // Replace optimistic project with real project
      internalProjects = internalProjects.map(project =>
        project.id === optimisticProject.id ? deserializedProject : project
      );

      return deserializedProject;
    } catch (err) {
      console.error('Failed to create project:', err);

      // Revert optimistic update
      internalProjects = internalProjects.filter(project => project.id !== optimisticProject.id);
      handleError(err, 'create project');
      throw err;
    } finally {
      internalIsLoading = false;
    }
  },

  // Update an existing project
  updateProject: async (updatedProject: Project) => {
    // Store original project for potential rollback
    const originalProject = internalProjects.find(p => p.id === updatedProject.id);
    if (!originalProject) {
      throw new Error('Project not found');
    }

    // Store original tasks for potential rollback
    const originalTasks = internalTasks.filter(task => task.projectId === updatedProject.id);

    // Optimistically update UI
    const optimisticProject = { ...updatedProject, updatedAt: toPocketBaseDate() };
    internalProjects = internalProjects.map(p => p.id === updatedProject.id ? optimisticProject : p);

    // Also update the project reference in tasks optimistically
    internalTasks = internalTasks.map(task =>
      task.projectId === optimisticProject.id
        ? { ...task, project: optimisticProject, updatedAt: toPocketBaseDate() }
        : task
    );

    try {
      internalIsLoading = true;
      internalError = null;

      const project = await pb.collection('projects').update(updatedProject.id, updatedProject);
      const deserializedProject = project;

      // Replace optimistic update with server response
      internalProjects = internalProjects.map(p => p.id === deserializedProject.id ? deserializedProject : p);

      // Also update the project reference in tasks with server data
      internalTasks = internalTasks.map(task =>
        task.projectId === deserializedProject.id
          ? { ...task, project: deserializedProject, updatedAt: toPocketBaseDate() }
          : task
      );

      return deserializedProject;
    } catch (err) {
      console.error('Failed to update project:', err);

      // Revert optimistic updates
      internalProjects = internalProjects.map(p => p.id === originalProject.id ? originalProject : p);
      internalTasks = internalTasks.map(task => {
        const originalTask = originalTasks.find(t => t.id === task.id);
        return originalTask || task;
      });
      handleError(err, 'update project');
      throw err;
    } finally {
      internalIsLoading = false;
    }
  },

  // Delete a project
  deleteProject: async (projectId: string) => {
    // Store original data for potential rollback
    const originalProject = internalProjects.find(p => p.id === projectId);
    if (!originalProject) {
      throw new Error('Project not found');
    }

    const originalTasksWithProject = internalTasks.filter(task => task.projectId === projectId);

    // Optimistically remove project and update tasks
    internalProjects = internalProjects.filter(p => p.id !== projectId);
    internalTasks = internalTasks.map(task =>
      task.projectId === projectId
        ? { ...task, projectId: undefined, project: undefined, updatedAt: toPocketBaseDate() }
        : task
    );

    try {
      internalIsLoading = true;
      internalError = null;

      await pb.collection('projects').delete(projectId);
      // Project and tasks already updated optimistically, no need to update again
    } catch (err) {
      console.error('Failed to delete project:', err);

      // Revert optimistic updates
      internalProjects = [...internalProjects, originalProject];
      internalTasks = internalTasks.map(task => {
        const originalTask = originalTasksWithProject.find(t => t.id === task.id);
        return originalTask || task;
      });
      handleError(err, 'delete project');
      throw err;
    } finally {
      internalIsLoading = false;
    }
  },

  // Add effort token to a task
  addEffortToken: async (taskId: string) => {
    const task = internalTasks.find(t => t.id === taskId);
    if (!task) {
      throw new Error('Task not found');
    }

    const currentEffort = task.effortCount || 0;
    const newEffort = currentEffort + 1;

    // Optimistically update UI
    const optimisticTask = { ...task, effortCount: newEffort, updatedAt: toPocketBaseDate() };
    internalTasks = internalTasks.map(t => t.id === taskId ? optimisticTask : t);

    try {
      // Call updateTask which handles the server sync
      await tasksActions.updateTask(optimisticTask);

      // Show positive feedback
      toast.success(`Added effort token! Total: ${newEffort}`);
    } catch (err) {
      // updateTask already handles rollback, so we just need to propagate the error
      internalError = err instanceof Error ? err.message : 'Failed to add effort token';
      throw err;
    }
  },

  // Remove effort token from a task
  removeEffortToken: async (taskId: string) => {
    const task = internalTasks.find(t => t.id === taskId);
    if (!task) {
      throw new Error('Task not found');
    }

    const currentEffort = task.effortCount || 0;
    if (currentEffort <= 0) {
      return; // Nothing to remove
    }

    const newEffort = Math.max(0, currentEffort - 1);

    // Optimistically update UI
    const optimisticTask = { ...task, effortCount: newEffort === 0 ? undefined : newEffort, updatedAt: toPocketBaseDate() };
    internalTasks = internalTasks.map(t => t.id === taskId ? optimisticTask : t);

    try {
      // Call updateTask which handles the server sync
      await tasksActions.updateTask(optimisticTask);

      // Show feedback
      if (newEffort === 0) {
        toast.success('Removed all effort tokens');
      } else {
        toast.success(`Removed effort token. Total: ${newEffort}`);
      }
    } catch (err) {
      // updateTask already handles rollback, so we just need to propagate the error
      internalError = err instanceof Error ? err.message : 'Failed to remove effort token';
      throw err;
    }
  }
};

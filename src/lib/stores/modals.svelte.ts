import type { ProjectsRecord as Project, TasksRecord as Task } from '$lib/types';

// Internal state using runes
let showCreateTask = $state(false);
let showCreateProject = $state(false);
let showEditTask = $state(false);
let showNewHabit = $state(false);
let sharingProject = $state<Project | undefined>(undefined);
let editingProject = $state<Project | undefined>(undefined);
let editingTask = $state<Task | undefined>(undefined);
// Used to pre-populate project when creating tasks from filtered views
let defaultProjectId = $state<string | undefined>(undefined);
let defaultPriority = $state<Task['priority'] | undefined>(undefined);

// Getter functions that return reactive state (same pattern as habits store)
export function getShowCreateTask() {
	return showCreateTask;
}

export function getShowCreateProject() {
	return showCreateProject;
}

export function getShowEditTask() {
	return showEditTask;
}

export function getShowNewHabit() {
	return showNewHabit;
}

export function getEditingProject() {
	return editingProject;
}

export function getSharingProject() {
	return sharingProject;
}

export function getEditingTask() {
	return editingTask;
}

export function getDefaultProjectId() {
	return defaultProjectId;
}

export function getDefaultPriority() {
	return defaultPriority;
}

// Actions (same pattern as habitsActions)
export const modalsActions = {
	// Actions for task modal
	openCreateTask(projectId?: string, priority?: Task['priority']) {
		showCreateTask = true;
		defaultProjectId = projectId;
		defaultPriority = priority;
	},

	openEditTask(task: Task) {
		showEditTask = true;
		editingTask = task;
	},

	closeCreateTask() {
		showCreateTask = false;
		defaultProjectId = undefined;
		defaultPriority = undefined;
	},

	closeEditTask() {
		showEditTask = false;
		editingTask = undefined;
	},

	// Actions for project modal
	openCreateProject() {
		showCreateProject = true;
		editingProject = undefined;
	},

	openEditProject(project: Project) {
		showCreateProject = true;
		editingProject = project;
	},

	closeCreateProject() {
		showCreateProject = false;
		editingProject = undefined;
	},

	// Actions for the new-habit sheet (the bottom dock opens it)
	openNewHabit() {
		showNewHabit = true;
	},

	closeNewHabit() {
		showNewHabit = false;
	},

	// Actions for the share sheet
	openShareProject(project: Project) {
		sharingProject = project;
	},

	closeShareProject() {
		sharingProject = undefined;
	},

	// Reset all modals
	closeAll() {
		showCreateTask = false;
		showCreateProject = false;
		showEditTask = false;
		showNewHabit = false;
		sharingProject = undefined;
		editingProject = undefined;
		editingTask = undefined;
		defaultProjectId = undefined;
		defaultPriority = undefined;
	}
};

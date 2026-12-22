import { tasksActions } from './tasks.svelte';

/**
 * The bottom dock is rendered by the app layout, but the actions it exposes
 * belong to the page (create task with the current filters, new habit, archive
 * done tasks on the timeline). Pages register here while they are mounted.
 */

export type DockPlus = {
	action: () => void;
	/** Accessible name for the orb. */
	label: string;
	/** Wide screens already show the same action in the page header. */
	hideOnWide?: boolean;
};

let plus = $state<DockPlus | null>(null);
let archiveVisible = $state(false);
let archiveBusy = $state(false);

export function getDockPlus(): DockPlus | null {
	return plus;
}

export function getDockArchiveVisible(): boolean {
	return archiveVisible;
}

export function getDockArchiveBusy(): boolean {
	return archiveBusy;
}

export const dockActions = {
	setPlus(next: DockPlus | null) {
		plus = next;
	},

	setArchiveVisible(visible: boolean) {
		archiveVisible = visible;
	},

	async archiveDone() {
		if (archiveBusy) return;
		archiveBusy = true;
		try {
			await tasksActions.archiveDoneTasks();
		} finally {
			archiveBusy = false;
		}
	}
};

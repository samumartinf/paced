import Dexie, { type Table } from 'dexie';
import { databaseNameForServer, getServerUrl } from '$lib/server-config';
import type { SyncFailureKind } from '$lib/utils/sync-errors';

export interface HabitRecord {
	id: string;
	userId: string;
	name: string;
	icon: string;
	color: string;
	dailyCompletionGoal: number;
	weeklyCompletionGoal: number;
	/** JSON field: absent/null = daily (see utils/habit-progress HabitSchedule) */
	schedule?: Record<string, unknown> | null;
	description: string;
	isInverse: boolean;
	archived: boolean;
	createdAt?: string;
	updatedAt?: string;
	orderIndex?: number;
	streak?: number;
	lastCompletedAt?: string;
	startDate?: string;
	endDate?: string;
	reminderEnabled?: boolean;
	reminderTime?: string;
	reminderTimezone?: string;
	projectId?: string | null;
	lastNotificationId?: number;
	_synced: boolean;
	_updatedAt: number;
}

export interface TaskRecord {
	id: string;
	userId: string;
	title: string;
	description: string;
	status: string;
	priority: string;
	size: string;
	projectId: string | null;
	dueDate: string | null;
	reminderDateTime: string | null;
	reminderEnabled: boolean;
	/** ISO time the task was ticked done; null/absent while open (FEAT-2) */
	completedAt?: string | null;
	createdAt?: string;
	updatedAt?: string;
	labels?: string;
	effortCount?: number;
	reminderType?: string | null;
	lastNotificationId?: number | null;
	_synced: boolean;
	_updatedAt: number;
}

export interface ProjectRecord {
	id: string;
	userId: string;
	name: string;
	description: string;
	color: string;
	status: string;
	createdAt?: string;
	updatedAt?: string;
	sharedWith?: string[] | null;
	startDate?: string | null;
	endDate?: string | null;
	effortCount?: number;
	_synced: boolean;
	_updatedAt: number;
}

export interface HabitCompletionRecord {
	id: string;
	habitId: string;
	userId: string;
	localDate: string;
	count: number;
	completedAt?: string;
	timezoneOffsetInMinutes?: number;
	createdAt?: string;
	updatedAt?: string;
	_synced: boolean;
	_updatedAt: number;
}

export interface SyncQueueItem {
	id?: number;
	/** `increment` = POST /api/paced/habits/{habitId}/complete (atomic count +1). */
	op: 'create' | 'update' | 'delete' | 'increment';
	table: 'habits' | 'tasks' | 'projects' | 'habit_completions';
	recordId: string;
	payload: Record<string, unknown>;
	timestamp: number;
	retries: number;
	status: 'pending' | 'syncing' | 'synced' | 'failed';
	error?: string;
	/** Why the server rejected it, so the UI can explain instead of echoing "Failed to create record." */
	errorKind?: SyncFailureKind;
	/** Pending items are skipped until this timestamp (capped exponential backoff). */
	nextAttemptAt?: number;
	/** A failed item that will not be retried automatically (validation/permission error). */
	permanent?: boolean;
}

export interface SyncMeta {
	key: string;
	value: string;
}

export class PacedDB extends Dexie {
	habits!: Table<HabitRecord, string>;
	tasks!: Table<TaskRecord, string>;
	projects!: Table<ProjectRecord, string>;
	habitCompletions!: Table<HabitCompletionRecord, string>;
	syncQueue!: Table<SyncQueueItem, number>;
	syncMeta!: Table<SyncMeta, string>;

	constructor(name = 'PacedDB') {
		super(name);
		this.version(1).stores({
			habits: 'id, userId, _synced, _updatedAt',
			tasks: 'id, userId, status, _synced, _updatedAt',
			projects: 'id, userId, _synced, _updatedAt',
			habitCompletions: 'id, habitId, userId, localDate, _synced, _updatedAt',
			syncQueue: '++id, status, timestamp',
			syncMeta: 'key'
		});
		// v2: projectId must be indexed — replaceLocalId('projects') runs
		// where('projectId') on habits/tasks, which throws a Dexie SchemaError
		// unless the key path is part of the index list.
		this.version(2).stores({
			habits: 'id, userId, projectId, _synced, _updatedAt',
			tasks: 'id, userId, status, projectId, _synced, _updatedAt',
			projects: 'id, userId, _synced, _updatedAt',
			habitCompletions: 'id, habitId, userId, localDate, _synced, _updatedAt',
			syncQueue: '++id, status, timestamp',
			syncMeta: 'key'
		});
	}
}

// One local database per backend server: switching servers must never mix or
// wipe another server's data. The default server keeps the original name.
export const db = new PacedDB(databaseNameForServer(getServerUrl()));

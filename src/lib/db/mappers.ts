import type { HabitRecord, TaskRecord, ProjectRecord, HabitCompletionRecord } from '$lib/db/schema';

function getPBUpdatedAt(record: Record<string, unknown>): string {
	return (record.updatedAt as string) || (record.updated as string) || new Date().toISOString();
}

function getPBCreatedAt(record: Record<string, unknown>): string | undefined {
	return (record.createdAt as string) || (record.created as string) || undefined;
}

function normalizeLocalDate(localDate: string): string {
	if (!localDate) return '';
	return localDate.slice(0, 10);
}

export function pbToHabit(record: Record<string, unknown>): HabitRecord {
	const updatedAt = getPBUpdatedAt(record);
	return {
		id: record.id as string,
		userId: (record.userId as string) || '',
		name: (record.name as string) || '',
		icon: (record.icon as string) || '',
		color: (record.color as string) || '',
		dailyCompletionGoal: (record.dailyCompletionGoal as number) || 1,
		weeklyCompletionGoal: (record.weeklyCompletionGoal as number) || 0,
		schedule: (record.schedule as Record<string, unknown> | null) ?? null,
		description: (record.description as string) || '',
		isInverse: (record.isInverse as boolean) || false,
		archived: (record.archived as boolean) || false,
		createdAt: getPBCreatedAt(record),
		updatedAt,
		orderIndex: record.orderIndex as number | undefined,
		streak: record.streak as number | undefined,
		lastCompletedAt: record.lastCompletedAt as string | undefined,
		startDate: record.startDate as string | undefined,
		endDate: record.endDate as string | undefined,
		reminderEnabled: (record.reminderEnabled as boolean) || false,
		reminderTime: record.reminderTime as string | undefined,
		reminderTimezone: record.reminderTimezone as string | undefined,
		projectId: (record.projectId as string) || null,
		lastNotificationId: record.lastNotificationId as number | undefined,
		_synced: true,
		_updatedAt: new Date(updatedAt).getTime()
	};
}

export function pbToTask(record: Record<string, unknown>): TaskRecord {
	const updatedAt = getPBUpdatedAt(record);
	return {
		id: record.id as string,
		userId: (record.userId as string) || '',
		title: (record.title as string) || '',
		description: (record.description as string) || '',
		status: (record.status as string) || 'todo',
		priority: (record.priority as string) || 'medium',
		size: (record.size as string) || '',
		projectId: (record.projectId as string) || null,
		dueDate: (record.dueDate as string) || null,
		reminderDateTime: (record.reminderDateTime as string) || null,
		reminderEnabled: (record.reminderEnabled as boolean) || false,
		completedAt: (record.completedAt as string) || null,
		createdAt: getPBCreatedAt(record),
		updatedAt,
		labels: record.labels as string | undefined,
		effortCount: record.effortCount as number | undefined,
		reminderType: (record.reminderType as string) || null,
		lastNotificationId: (record.lastNotificationId as number) || null,
		_synced: true,
		_updatedAt: new Date(updatedAt).getTime()
	};
}

export function pbToProject(record: Record<string, unknown>): ProjectRecord {
	const updatedAt = getPBUpdatedAt(record);
	return {
		id: record.id as string,
		userId: (record.userId as string) || '',
		name: (record.name as string) || '',
		description: (record.description as string) || '',
		color: (record.color as string) || '',
		status: (record.status as string) || 'active',
		createdAt: getPBCreatedAt(record),
		updatedAt,
		sharedWith: record.sharedWith as string[] | null | undefined,
		startDate: record.startDate as string | null | undefined,
		endDate: record.endDate as string | null | undefined,
		effortCount: record.effortCount as number | undefined,
		_synced: true,
		_updatedAt: new Date(updatedAt).getTime()
	};
}

export function pbToCompletion(record: Record<string, unknown>): HabitCompletionRecord {
	const updatedAt = getPBUpdatedAt(record);
	return {
		id: record.id as string,
		habitId: (record.habitId as string) || '',
		userId: (record.userId as string) || '',
		localDate: normalizeLocalDate((record.localDate as string) || ''),
		count: (record.completionCount as number) || (record.count as number) || 1,
		completedAt: record.completedAt as string | undefined,
		timezoneOffsetInMinutes: record.timezoneOffsetInMinutes as number | undefined,
		createdAt: getPBCreatedAt(record),
		updatedAt,
		_synced: true,
		_updatedAt: new Date(updatedAt).getTime()
	};
}

export type RecordTable = 'habits' | 'tasks' | 'projects' | 'habit_completions';

export function recordToPBPayload(
	table: RecordTable,
	record: Record<string, unknown>,
	options: { includeId?: boolean } = {}
): Record<string, unknown> {
	const cleaned = { ...record };
	// Creates send the client-generated id so a retry is idempotent (the record
	// already exists) instead of creating a second one (SYNC-3).
	if (!options.includeId) delete cleaned.id;
	delete cleaned._synced;
	delete cleaned._updatedAt;

	if (table === 'habit_completions') {
		if ('count' in cleaned) {
			cleaned.completionCount = cleaned.count;
			delete cleaned.count;
		}
		if (!cleaned.completedAt) {
			cleaned.completedAt = new Date().toISOString();
		}
		if (cleaned.timezoneOffsetInMinutes === undefined) {
			cleaned.timezoneOffsetInMinutes = 0;
		}
	}

	return cleaned;
}

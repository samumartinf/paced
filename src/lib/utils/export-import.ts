/**
 * Export/import format v1 (docs/design/export-import.md).
 *
 * Pure: no Dexie, no PocketBase, no DOM — everything here is a function of its
 * arguments so the unit tests can exercise the whole round trip.
 */
import { generateRecordId } from '$lib/utils/record-id';
import { normaliseSchedule } from '$lib/utils/habit-progress';
import type { HabitRecord, TaskRecord, ProjectRecord, HabitCompletionRecord } from '$lib/db/schema';

export const EXPORT_FORMAT = 'paced-export';
export const EXPORT_VERSION = 1;

/** Tables exported, in dependency order. */
export const EXPORT_TABLES = ['projects', 'habits', 'habitCompletions', 'tasks'] as const;

export interface ExportCounts {
	projects: number;
	habits: number;
	habitCompletions: number;
	tasks: number;
}

export type ExportRecord = Record<string, unknown>;

export interface PacedExport {
	format: typeof EXPORT_FORMAT;
	version: number;
	exportedAt: string;
	app: string;
	counts: ExportCounts;
	data: {
		projects: ExportRecord[];
		habits: ExportRecord[];
		tasks: ExportRecord[];
		habitCompletions: ExportRecord[];
	};
}

export interface ExportSource {
	projects: ProjectRecord[];
	habits: HabitRecord[];
	tasks: TaskRecord[];
	completions: HabitCompletionRecord[];
}

/**
 * Fields in the file, per table, in a stable order. Device-local and
 * account-scoped fields (`_synced`, `_updatedAt`, `userId`,
 * `lastNotificationId`, `sharedWith`) are deliberately absent, as are the
 * derived `streak` / `lastCompletedAt` (recomputed from completions).
 */
const EXPORT_FIELDS = {
	projects: [
		'id',
		'name',
		'description',
		'color',
		'status',
		'startDate',
		'endDate',
		'effortCount',
		'createdAt'
	],
	habits: [
		'id',
		'name',
		'description',
		'icon',
		'color',
		'archived',
		'orderIndex',
		'isInverse',
		'dailyCompletionGoal',
		'weeklyCompletionGoal',
		'schedule',
		'startDate',
		'endDate',
		'reminderEnabled',
		'reminderTime',
		'reminderTimezone',
		'projectId',
		'createdAt'
	],
	tasks: [
		'id',
		'title',
		'description',
		'status',
		'priority',
		'size',
		'projectId',
		'dueDate',
		'labels',
		'effortCount',
		'completedAt',
		'reminderEnabled',
		'reminderDateTime',
		'reminderType',
		'createdAt'
	],
	habitCompletions: [
		'id',
		'habitId',
		'localDate',
		'count',
		'completedAt',
		'timezoneOffsetInMinutes',
		'createdAt'
	]
} as const;

function pick(record: Record<string, unknown>, fields: readonly string[]): ExportRecord {
	const out: ExportRecord = {};
	for (const field of fields) {
		if (field in record && record[field] !== undefined) out[field] = record[field];
	}
	return out;
}

/**
 * Oldest first, so an import that creates records one by one keeps the
 * original creation order (PocketBase stamps createdAt itself on create).
 */
function byCreatedAt<T extends { createdAt?: string; id: string }>(records: T[]): T[] {
	return [...records].sort((a, b) => {
		const ca = a.createdAt ?? '';
		const cb = b.createdAt ?? '';
		return ca === cb ? a.id.localeCompare(b.id) : ca.localeCompare(cb);
	});
}

/** Order-independent summary used for `counts`, the UI and the toasts. */
export function countsOf(data: PacedExport['data']): ExportCounts {
	return {
		projects: data.projects.length,
		habits: data.habits.length,
		habitCompletions: data.habitCompletions.length,
		tasks: data.tasks.length
	};
}

export function emptyCounts(): ExportCounts {
	return { projects: 0, habits: 0, habitCompletions: 0, tasks: 0 };
}

/** Build the export object from the local records of the signed-in user. */
export function buildExport(
	source: ExportSource,
	options: { app?: string; now?: Date } = {}
): PacedExport {
	const data: PacedExport['data'] = {
		projects: byCreatedAt(source.projects).map((p) =>
			pick(p as unknown as ExportRecord, EXPORT_FIELDS.projects)
		),
		habits: byCreatedAt(source.habits).map((h) =>
			pick(h as unknown as ExportRecord, EXPORT_FIELDS.habits)
		),
		tasks: byCreatedAt(source.tasks).map((t) =>
			pick(t as unknown as ExportRecord, EXPORT_FIELDS.tasks)
		),
		habitCompletions: byCreatedAt(source.completions).map((c) =>
			pick(c as unknown as ExportRecord, EXPORT_FIELDS.habitCompletions)
		)
	};
	return {
		format: EXPORT_FORMAT,
		version: EXPORT_VERSION,
		exportedAt: (options.now ?? new Date()).toISOString(),
		app: options.app ?? appVersion(),
		counts: countsOf(data),
		data
	};
}

export function appVersion(): string {
	return typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';
}

export function exportFileName(now: Date = new Date()): string {
	const pad = (n: number) => String(n).padStart(2, '0');
	return `paced-export-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
}

export function serialiseExport(exp: PacedExport): string {
	return JSON.stringify(exp, null, 2);
}

// ---------------------------------------------------------------------------
// Import planning
// ---------------------------------------------------------------------------

/** One record to add: its id in the file, and the local payload (no id). */
export interface ImportRecord {
	sourceId: string;
	payload: ExportRecord;
}

export interface ImportPlan {
	/** False when the file as a whole is unusable (nothing is written). */
	ok: boolean;
	/** Machine-ish reason for `ok: false`; the UI maps it to a message. */
	error?: 'not_json' | 'not_paced' | 'bad_version' | 'bad_structure';
	exportedAt?: string;
	app?: string;
	/** Per-table totals found in the file. */
	counts: ExportCounts;
	/** Records that will be added, in the order they must be written. */
	projects: ImportRecord[];
	habits: ImportRecord[];
	tasks: ImportRecord[];
	completions: ImportRecord[];
	/** Records that could not be planned, with a human reason (i18n-agnostic). */
	skipped: string[];
}

const HABIT_COLORS = new Set([
	'green',
	'purple',
	'red',
	'orange',
	'blue',
	'teal',
	'yellow',
	'pink',
	'indigo',
	'cyan',
	'amber',
	'lime',
	'emerald',
	'sky',
	'violet',
	'fuchsia',
	'rose',
	'slate',
	'gray',
	'stone',
	'neutral'
]);
const TASK_STATUSES = new Set(['todo', 'in-progress', 'done', 'archived']);
const TASK_PRIORITIES = new Set(['low', 'medium', 'high', 'urgent']);
const TASK_SIZES = new Set(['XS', 'S', 'M', 'L', 'XL']);
const REMINDER_TYPES = new Set(['custom', 'morning_of', 'day_before', 'week_before']);

function isObject(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function str(value: unknown): string | undefined {
	return typeof value === 'string' ? value : undefined;
}

function nullableStr(value: unknown): string | null | undefined {
	if (value === null) return null;
	if (typeof value === 'string') return value;
	return undefined;
}

function num(value: unknown): number | undefined {
	return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function bool(value: unknown): boolean | undefined {
	return typeof value === 'boolean' ? value : undefined;
}

function setIf(out: ExportRecord, key: string, value: unknown) {
	if (value !== undefined) out[key] = value;
}

function failed(error: ImportPlan['error']): ImportPlan {
	return {
		ok: false,
		error,
		counts: emptyCounts(),
		projects: [],
		habits: [],
		tasks: [],
		completions: [],
		skipped: []
	};
}

/**
 * Validate a parsed JSON value and turn it into a write plan.
 *
 * Pure and total: never throws, and returns `ok: false` for a file that cannot
 * be imported at all. Record-level problems become `skipped` entries instead.
 * References are kept as the *source* ids here; the apply step rewrites them
 * to the new ids as records are created.
 */
export function planImport(raw: unknown): ImportPlan {
	if (!isObject(raw)) return failed('not_paced');
	if (raw.format !== EXPORT_FORMAT) return failed('not_paced');
	if (typeof raw.version !== 'number' || !Number.isInteger(raw.version) || raw.version < 1) {
		return failed('bad_version');
	}
	if (raw.version > EXPORT_VERSION) return failed('bad_version');
	if (!isObject(raw.data)) return failed('bad_structure');

	const d = raw.data;
	const tables: Record<string, unknown[]> = {};
	for (const table of EXPORT_TABLES) {
		const value = d[table];
		if (value === undefined) {
			tables[table] = [];
		} else if (Array.isArray(value)) {
			tables[table] = value;
		} else {
			return failed('bad_structure');
		}
	}

	const plan: ImportPlan = {
		ok: true,
		exportedAt: str(raw.exportedAt),
		app: str(raw.app),
		counts: {
			projects: tables.projects.length,
			habits: tables.habits.length,
			habitCompletions: tables.habitCompletions.length,
			tasks: tables.tasks.length
		},
		projects: [],
		habits: [],
		tasks: [],
		completions: [],
		skipped: []
	};

	const seen = new Set<string>();
	const uniqueId = (rec: Record<string, unknown>, label: string): string | undefined => {
		const id = str(rec.id);
		if (!id) {
			plan.skipped.push(`${label}: missing id`);
			return undefined;
		}
		if (seen.has(id)) {
			plan.skipped.push(`${label} ${id}: duplicate id`);
			return undefined;
		}
		seen.add(id);
		return id;
	};

	// --- projects ---------------------------------------------------------
	for (const item of tables.projects) {
		if (!isObject(item)) {
			plan.skipped.push('project: not an object');
			continue;
		}
		const id = uniqueId(item, 'project');
		if (!id) continue;
		const name = str(item.name)?.trim();
		if (!name) {
			plan.skipped.push(`project ${id}: missing name`);
			continue;
		}
		const payload: ExportRecord = { name };
		setIf(payload, 'description', str(item.description));
		setIf(payload, 'color', str(item.color));
		setIf(payload, 'status', str(item.status));
		setIf(payload, 'startDate', nullableStr(item.startDate));
		setIf(payload, 'endDate', nullableStr(item.endDate));
		setIf(payload, 'effortCount', num(item.effortCount));
		plan.projects.push({ sourceId: id, payload });
	}

	const projectIds = new Set(plan.projects.map((p) => p.sourceId));

	// --- habits -----------------------------------------------------------
	for (const item of tables.habits) {
		if (!isObject(item)) {
			plan.skipped.push('habit: not an object');
			continue;
		}
		const id = uniqueId(item, 'habit');
		if (!id) continue;
		const name = str(item.name)?.trim();
		if (!name) {
			plan.skipped.push(`habit ${id}: missing name`);
			continue;
		}
		const payload: ExportRecord = { name };
		setIf(payload, 'description', str(item.description) ?? '');
		setIf(payload, 'icon', str(item.icon) ?? 'activity');
		const rawColor = str(item.color);
		payload.color = rawColor && HABIT_COLORS.has(rawColor) ? rawColor : 'purple';
		setIf(payload, 'archived', bool(item.archived) ?? false);
		setIf(payload, 'isInverse', bool(item.isInverse) ?? false);
		setIf(payload, 'orderIndex', num(item.orderIndex));
		payload.dailyCompletionGoal = Math.min(5, Math.max(1, num(item.dailyCompletionGoal) ?? 1));
		const weekly = num(item.weeklyCompletionGoal);
		if (weekly !== undefined) payload.weeklyCompletionGoal = Math.min(7, Math.max(1, weekly));
		payload.schedule =
			item.schedule === null || item.schedule === undefined
				? null
				: normaliseSchedule(item.schedule);
		setIf(payload, 'startDate', nullableStr(item.startDate));
		setIf(payload, 'endDate', nullableStr(item.endDate));
		setIf(payload, 'reminderEnabled', bool(item.reminderEnabled) ?? false);
		setIf(payload, 'reminderTime', str(item.reminderTime));
		setIf(payload, 'reminderTimezone', str(item.reminderTimezone));
		const projectId = str(item.projectId);
		if (projectId) {
			if (projectIds.has(projectId)) {
				payload.projectId = projectId;
			} else {
				payload.projectId = null;
				plan.skipped.push(`habit ${id}: project ${projectId} not in file — left unlinked`);
			}
		} else {
			payload.projectId = null;
		}
		plan.habits.push({ sourceId: id, payload });
	}

	const habitIds = new Set(plan.habits.map((h) => h.sourceId));

	// --- tasks ------------------------------------------------------------
	for (const item of tables.tasks) {
		if (!isObject(item)) {
			plan.skipped.push('task: not an object');
			continue;
		}
		const id = uniqueId(item, 'task');
		if (!id) continue;
		const title = str(item.title)?.trim();
		if (!title) {
			plan.skipped.push(`task ${id}: missing title`);
			continue;
		}
		const payload: ExportRecord = { title };
		setIf(payload, 'description', str(item.description) ?? '');
		const status = str(item.status);
		payload.status = status && TASK_STATUSES.has(status) ? status : 'todo';
		const priority = str(item.priority);
		payload.priority = priority && TASK_PRIORITIES.has(priority) ? priority : 'medium';
		const size = str(item.size);
		setIf(payload, 'size', size && TASK_SIZES.has(size) ? size : undefined);
		setIf(payload, 'labels', nullableStr(item.labels));
		setIf(payload, 'dueDate', nullableStr(item.dueDate));
		setIf(payload, 'effortCount', num(item.effortCount));
		// Completion time only belongs to a done task; an open one gets none.
		setIf(
			payload,
			'completedAt',
			payload.status === 'done' ? nullableStr(item.completedAt) : undefined
		);
		setIf(payload, 'reminderEnabled', bool(item.reminderEnabled) ?? false);
		setIf(payload, 'reminderDateTime', nullableStr(item.reminderDateTime));
		const reminderType = str(item.reminderType);
		setIf(
			payload,
			'reminderType',
			reminderType && REMINDER_TYPES.has(reminderType) ? reminderType : undefined
		);
		const projectId = str(item.projectId);
		if (projectId) {
			if (projectIds.has(projectId)) {
				payload.projectId = projectId;
			} else {
				payload.projectId = null;
				plan.skipped.push(`task ${id}: project ${projectId} not in file — left unlinked`);
			}
		} else {
			payload.projectId = null;
		}
		plan.tasks.push({ sourceId: id, payload });
	}

	// --- completions ------------------------------------------------------
	for (const item of tables.habitCompletions) {
		if (!isObject(item)) {
			plan.skipped.push('completion: not an object');
			continue;
		}
		const id = uniqueId(item, 'completion');
		if (!id) continue;
		const habitId = str(item.habitId);
		if (!habitId) {
			plan.skipped.push(`completion ${id}: missing habitId`);
			continue;
		}
		if (!habitIds.has(habitId)) {
			plan.skipped.push(`completion ${id}: habit ${habitId} not in file`);
			continue;
		}
		const localDate = str(item.localDate);
		if (!localDate) {
			plan.skipped.push(`completion ${id}: missing localDate`);
			continue;
		}
		const count = num(item.count);
		const payload: ExportRecord = {
			habitId,
			localDate,
			count: count !== undefined && count >= 1 ? Math.round(count) : 1,
			completedAt: str(item.completedAt) ?? `${localDate.slice(0, 10)}T12:00:00.000Z`,
			timezoneOffsetInMinutes: num(item.timezoneOffsetInMinutes) ?? 0
		};
		plan.completions.push({ sourceId: id, payload });
	}

	// Drop records whose only reference is to a habit that was itself skipped.
	// (Completions are built from `habitIds`, so nothing dangles here.)

	return plan;
}

/** Counts of the records a plan will actually write. */
export function plannedCounts(plan: ImportPlan): ExportCounts {
	return {
		projects: plan.projects.length,
		habits: plan.habits.length,
		habitCompletions: plan.completions.length,
		tasks: plan.tasks.length
	};
}

/** Base64-free estimate of the pretty JSON size, for the 5 MB / 25 MB guards. */
export const MAX_IMPORT_BYTES = 25 * 1024 * 1024;
export const WARN_EXPORT_BYTES = 5 * 1024 * 1024;

/** Creates a fresh PocketBase-compatible id (exposed for the apply step's tests). */
export const newImportId = generateRecordId;

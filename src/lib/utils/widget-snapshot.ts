/**
 * Home-screen widget snapshot — the data contract from docs/design/widgets.md §3.
 *
 * One versioned JSON document, built from Dexie and handed to the native side
 * with `invoke('widget_snapshot_write', { payload })`. The widget itself never
 * talks to PocketBase and never reads IndexedDB: Swift/Kotlin only decode and
 * draw what is here, so ordering, truncation, overdue/due-today counts and the
 * week dots all live in this module.
 *
 * Writes are cheap to attempt and cheap to skip: the payload is hashed and an
 * identical document is not sent again (`syncMeta['widgetSnapshotHash']`), so
 * the iOS timeline budget is not burned on no-op saves.
 */

import { invoke } from '@tauri-apps/api/core';
import { db } from '$lib/db/schema';
import type { HabitRecord, HabitCompletionRecord, TaskRecord } from '$lib/db/schema';
import { getColorRGB } from '$lib/utils/habit-colors';
import type { HabitsColorOptions } from '$lib/types';
import {
	countCompletionsOnDate,
	currentStreak,
	getWeekDots,
	isDueOn,
	isQuotaHabit,
	scheduleOf,
	toLocalDateKey,
	type WeekDayState
} from '$lib/utils/habit-progress';
import { getLocale } from '$lib/paraglide/runtime';

export const WIDGET_SNAPSHOT_VERSION = 1 as const;
export const WIDGET_SNAPSHOT_HASH_KEY = 'widgetSnapshotHash';
export const WIDGET_MAX_HABITS = 6;
export const WIDGET_MAX_TASKS = 3;

export interface WidgetSnapshotHabit {
	id: string;
	name: string;
	icon: string;
	/** `#rrggbb` — the widget draws rings and fills from this */
	color: string;
	goal: number;
	/** Units logged today (uncapped — the widget clamps the arc) */
	count: number;
	done: boolean;
	streak: number;
}

export interface WidgetSnapshotWeekDay {
	date: string;
	state: WeekDayState;
	/** 0..1 share of units logged that day; lets the widget grade partial dots */
	intensity?: number;
}

export interface WidgetSnapshotTask {
	id: string;
	title: string;
	/** Local `HH:MM` when the task has a time of day, otherwise null */
	due: string | null;
	priority: string;
}

export interface WidgetSnapshotCounts {
	habitsDone: number;
	habitsTotal: number;
	tasksDueToday: number;
	tasksOverdue: number;
}

export interface WidgetSnapshot {
	v: typeof WIDGET_SNAPSHOT_VERSION;
	generatedAt: string;
	/** Device local `YYYY-MM-DD`; anything else means the snapshot is stale */
	localDate: string;
	locale: string;
	week: WidgetSnapshotWeekDay[];
	habits: WidgetSnapshotHabit[];
	counts: WidgetSnapshotCounts;
	nextTask: WidgetSnapshotTask | null;
	tasks: WidgetSnapshotTask[];
}

/** The raw Dexie rows the snapshot is derived from (injectable for tests). */
export interface WidgetSnapshotSource {
	habits: HabitRecord[];
	completions: HabitCompletionRecord[];
	tasks: TaskRecord[];
}

export interface WidgetSnapshotOptions {
	/** Clock override (tests) */
	today?: Date;
	/** Locale override (tests); defaults to the app locale */
	locale?: string;
}

const PRIORITY_RANK: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

/** `rgb(34, 197, 94)` → `#22c55e`; passes through values that are already hex. */
export function rgbToHex(rgb: string): string {
	const match = /rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/i.exec(rgb);
	if (!match) return /^#[0-9a-f]{3,8}$/i.test(rgb) ? rgb : '#6b7280';
	const hex = match
		.slice(1, 4)
		.map((v) => Number(v).toString(16).padStart(2, '0'))
		.join('');
	return `#${hex}`;
}

/** PocketBase dates come as `YYYY-MM-DD HH:MM:SS.sssZ`; accept ISO `T` too. */
export function parseSnapshotDate(raw: string | null | undefined): Date | null {
	if (!raw) return null;
	const iso = raw.trim().replace(' ', 'T');
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return null;
	// A bare local date (YYYY-MM-DD) is midnight local, not UTC
	if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
		const [y, m, d] = iso.split('-').map(Number);
		return new Date(y, m - 1, d);
	}
	return date;
}

function appLocale(): string {
	try {
		return getLocale() || 'en';
	} catch {
		return 'en';
	}
}

/**
 * Pure projection: Dexie-shaped rows in, snapshot out.
 *
 * Rules (docs/design/widgets.md §3.1):
 * - habits: non-archived, by orderIndex then name, max 6, count is today's units
 * - week: seven days ending today, `done` when every active habit met its goal,
 *   `partial` when anything was logged, else `missed`
 * - counts: over ALL habits and tasks, not the truncated lists
 * - tasks/nextTask: active tasks due today or overdue, by due time then
 *   priority (urgent → high → medium → low), max 3
 */
export function composeWidgetSnapshot(
	source: WidgetSnapshotSource,
	options: WidgetSnapshotOptions = {}
): WidgetSnapshot {
	const today = options.today ?? new Date();
	const localDate = toLocalDateKey(today);
	const locale = options.locale ?? appLocale();

	const activeHabits = source.habits
		.filter((habit) => !habit.archived)
		.sort((a, b) => {
			const orderA = a.orderIndex ?? Number.MAX_SAFE_INTEGER;
			const orderB = b.orderIndex ?? Number.MAX_SAFE_INTEGER;
			if (orderA !== orderB) return orderA - orderB;
			return (a.name ?? '').localeCompare(b.name ?? '');
		});

	const completionsByHabit: Record<string, HabitCompletionRecord[]> = {};
	for (const completion of source.completions) {
		(completionsByHabit[completion.habitId] ??= []).push(completion);
	}

	// Only habits due today (+ weekly-quota habits, always available) belong on
	// the widget: a Mon/Wed habit should not read "0/1" on a Tuesday.
	const dueHabits = activeHabits.filter(
		(habit) => isDueOn(habit, localDate) || isQuotaHabit(habit)
	);

	let habitsDone = 0;
	const allHabits: WidgetSnapshotHabit[] = dueHabits.map((habit) => {
		const goal = Math.max(1, habit.dailyCompletionGoal || 1);
		const completions = completionsByHabit[habit.id] ?? [];
		const count = countCompletionsOnDate(completions, localDate);
		const done = count >= goal;
		if (done) habitsDone++;
		return {
			id: habit.id,
			name: habit.name,
			icon: habit.icon || 'activity',
			color: rgbToHex(getColorRGB(habit.color as HabitsColorOptions)),
			goal,
			count,
			done,
			streak: currentStreak(completions, goal, today, scheduleOf(habit))
		};
	});

	const week = getWeekDots(activeHabits, completionsByHabit, today, 7).map((dot) => ({
		date: dot.date,
		state: dot.state,
		intensity: dot.intensity
	}));

	const activeTasks = source.tasks.filter(
		(task) => task.status !== 'done' && task.status !== 'archived'
	);

	type DueTask = { task: TaskRecord; due: Date; dueKey: string; dueTime: string | null };
	const dueTasks: DueTask[] = [];
	for (const task of activeTasks) {
		const due = parseSnapshotDate(task.dueDate);
		if (!due) continue;
		const dueKey = toLocalDateKey(due);
		dueTasks.push({
			task,
			due,
			dueKey,
			dueTime: due.getHours() || due.getMinutes() ? formatDueTime(due) : null
		});
	}

	const tasksOverdue = dueTasks.filter((t) => t.dueKey < localDate).length;
	const tasksDueToday = dueTasks.filter((t) => t.dueKey === localDate).length;

	const dueList = dueTasks
		.filter((t) => t.dueKey <= localDate)
		.sort(
			(a, b) =>
				a.due.getTime() - b.due.getTime() ||
				(PRIORITY_RANK[a.task.priority] ?? 9) - (PRIORITY_RANK[b.task.priority] ?? 9) ||
				(a.task.title ?? '').localeCompare(b.task.title ?? '')
		)
		.slice(0, WIDGET_MAX_TASKS)
		.map(({ task, dueTime }) => ({
			id: task.id,
			title: task.title,
			due: dueTime,
			priority: task.priority || 'low'
		}));

	return {
		v: WIDGET_SNAPSHOT_VERSION,
		generatedAt: today.toISOString(),
		localDate,
		locale,
		week,
		habits: allHabits.slice(0, WIDGET_MAX_HABITS),
		counts: {
			habitsDone,
			habitsTotal: allHabits.length,
			tasksDueToday,
			tasksOverdue
		},
		nextTask: dueList[0] ?? null,
		tasks: dueList
	};
}

function formatDueTime(date: Date): string {
	return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** Read Dexie and compose the snapshot (host-independent). */
export async function buildWidgetSnapshot(
	options: WidgetSnapshotOptions = {}
): Promise<WidgetSnapshot> {
	const [habits, completions, tasks] = await Promise.all([
		db.habits.toArray(),
		db.habitCompletions.toArray(),
		db.tasks.toArray()
	]);
	return composeWidgetSnapshot({ habits, completions, tasks }, options);
}

/** FNV-1a 32-bit over the payload — only used to skip identical writes. */
export function hashWidgetSnapshot(payload: string): string {
	let hash = 0x811c9dc5;
	for (let i = 0; i < payload.length; i++) {
		hash ^= payload.charCodeAt(i);
		hash = Math.imul(hash, 0x01000193);
	}
	return (hash >>> 0).toString(16).padStart(8, '0');
}

/** True only inside the Tauri shell — the web/PWA build has nowhere to write. */
export function hasWidgetBridge(): boolean {
	return (
		typeof window !== 'undefined' && ('__TAURI_INTERNALS__' in window || '__TAURI__' in window)
	);
}

/**
 * Hand a serialised snapshot to the native bridge, skipping identical payloads.
 * Returns true when the native side was actually asked to write.
 */
export async function writeWidgetSnapshotPayload(payload: string): Promise<boolean> {
	if (!hasWidgetBridge()) return false;
	const hash = hashWidgetSnapshot(payload);
	try {
		const stored = await db.syncMeta.get(WIDGET_SNAPSHOT_HASH_KEY);
		if (stored?.value === hash) return false;
		await invoke('widget_snapshot_write', { payload });
		await db.syncMeta.put({ key: WIDGET_SNAPSHOT_HASH_KEY, value: hash });
		return true;
	} catch (error) {
		console.error('Failed to write widget snapshot:', error);
		return false;
	}
}

/**
 * Build the snapshot from Dexie and write it through the bridge.
 * Returns true when the bridge was called (false: no Tauri, unchanged, or error).
 */
export async function writeWidgetSnapshot(options: WidgetSnapshotOptions = {}): Promise<boolean> {
	if (!hasWidgetBridge()) return false;
	try {
		const snapshot = await buildWidgetSnapshot(options);
		return await writeWidgetSnapshotPayload(JSON.stringify(snapshot));
	} catch (error) {
		console.error('Failed to build widget snapshot:', error);
		return false;
	}
}

/** Debounce window for bursts of mutations (the spec's 800 ms). */
export const WIDGET_WRITE_DEBOUNCE_MS = 800;

let writeTimer: ReturnType<typeof setTimeout> | undefined;
let midnightTimer: ReturnType<typeof setTimeout> | undefined;
let syncing = false;

/** Coalesce a burst of mutations into one snapshot write. */
export function scheduleWidgetSnapshotWrite(delay = WIDGET_WRITE_DEBOUNCE_MS): void {
	if (typeof window === 'undefined') return;
	if (!hasWidgetBridge()) return;
	if (writeTimer) clearTimeout(writeTimer);
	writeTimer = setTimeout(() => {
		writeTimer = undefined;
		void writeWidgetSnapshot();
	}, delay);
}

function scheduleMidnightWrite(): void {
	if (typeof window === 'undefined') return;
	if (midnightTimer) clearTimeout(midnightTimer);
	const now = new Date();
	// A minute past local midnight: the snapshot's localDate is now yesterday
	const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
	midnightTimer = setTimeout(
		() => {
			void writeWidgetSnapshot();
			scheduleMidnightWrite();
		},
		Math.max(1000, next.getTime() - now.getTime())
	);
}

/**
 * Start the lifecycle listeners for the widget snapshot:
 * - write on app foreground (visibilitychange → visible) and flush on background
 * - write shortly after open
 * - write at local midnight while the app stays open
 * Returns a cleanup function (call from the /app layout's onMount return).
 */
export function startWidgetSnapshotSync(): () => void {
	if (typeof window === 'undefined' || syncing) return () => {};
	syncing = true;

	const onVisibility = () => {
		if (document.visibilityState === 'visible') {
			scheduleWidgetSnapshotWrite();
		} else {
			void writeWidgetSnapshot();
		}
	};
	const onOnline = () => scheduleWidgetSnapshotWrite();

	document.addEventListener('visibilitychange', onVisibility);
	window.addEventListener('online', onOnline);
	scheduleMidnightWrite();
	scheduleWidgetSnapshotWrite(0);

	return () => {
		syncing = false;
		document.removeEventListener('visibilitychange', onVisibility);
		window.removeEventListener('online', onOnline);
		if (writeTimer) clearTimeout(writeTimer);
		if (midnightTimer) clearTimeout(midnightTimer);
		writeTimer = undefined;
		midnightTimer = undefined;
	};
}

/** Test hook: reset the module-level timers between cases. */
export function resetWidgetSyncState(): void {
	if (writeTimer) clearTimeout(writeTimer);
	if (midnightTimer) clearTimeout(midnightTimer);
	writeTimer = undefined;
	midnightTimer = undefined;
	syncing = false;
}

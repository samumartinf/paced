/**
 * The Today view (FEAT-2) — pure selection and ordering for the Home list.
 *
 * Nothing here touches Svelte, Dexie or PocketBase: the Home screen hands in
 * the rows it already has and gets back the five sections in display order
 * (docs/design/today-view.md §2–§4).
 */
import { toLocalDateKey, isOpenOn, countCompletionsOnDate } from '$lib/utils/habit-progress';

/** The task fields Today looks at — satisfied by TasksRecord and the Dexie row. */
export type TodayTask = {
	id: string;
	status: string;
	priority?: string | null;
	dueDate?: string | null;
	completedAt?: string | null;
	createdAt?: string | null;
};

/** The habit fields Today looks at — satisfied by HabitsRecord and the Dexie row. */
export type TodayHabit = {
	id: string;
	name?: string;
	archived?: boolean;
	dailyCompletionGoal?: number;
	orderIndex?: number | null;
	schedule?: Record<string, unknown> | null;
};

/** A completion row as the habit helpers read it. */
export type TodayCompletion = {
	localDate?: string | null;
	completedAt?: string | null;
	count?: number | null;
	completionCount?: number | null;
};

export type TodayDoneEntry<T extends TodayTask, H extends TodayHabit> =
	| { kind: 'task'; key: string; task: T; at: string }
	| { kind: 'habit'; key: string; habit: H; at: string };

export type TodayView<T extends TodayTask, H extends TodayHabit> = {
	overdue: T[];
	dueToday: T[];
	comingUp: T[];
	habits: H[];
	done: TodayDoneEntry<T, H>[];
	/** Everything completed today — tasks and habits together (header count). */
	doneTodayCount: number;
};

export type BuildTodayInput<T extends TodayTask, H extends TodayHabit> = {
	tasks: T[];
	habits: H[];
	completions: Record<string, TodayCompletion[]>;
	today: Date;
	/** Rotation toggle (Settings → Today) — client-side, off by default. */
	rotate?: boolean;
	userId?: string;
};

/** How many days ahead "Coming up" reaches (inclusive, starting tomorrow). */
export const COMING_UP_DAYS = 7;

const PRIORITY_RANK: Record<string, number> = { urgent: 3, high: 2, medium: 1, low: 0 };

export function priorityRank(priority?: string | null): number {
	return PRIORITY_RANK[priority ?? ''] ?? 0;
}

/** Local `YYYY-MM-DD` for a due date / timestamp field (date-only strings are taken as-is). */
export function dateKeyOf(value?: string | null): string {
	if (!value) return '';
	if (/^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10);
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? '' : toLocalDateKey(date);
}

/** `dayKey` shifted by `days` (local calendar days, via noon so DST never skips a day). */
export function addDays(dayKey: string, days: number): string {
	const [y, m, d] = dayKey.split('-').map(Number);
	return toLocalDateKey(new Date(y, m - 1, d + days, 12));
}

/** FNV-1a 32-bit hash — small, fast, deterministic everywhere. */
export function fnv1a32(input: string): number {
	let hash = 0x811c9dc5;
	for (let i = 0; i < input.length; i++) {
		hash ^= input.charCodeAt(i);
		hash = Math.imul(hash, 0x01000193) >>> 0;
	}
	return hash >>> 0;
}

/** Stable per-task base rank for rotation. */
export function rotationBase(userId: string, taskId: string): number {
	return fnv1a32(`${userId}:${taskId}`);
}

/** How far the tied group turns on this local day. */
export function dayOffset(userId: string, dayKey: string): number {
	return fnv1a32(`${userId}:${dayKey}`);
}

/**
 * Carousel order for one tied group: a fixed sequence (sorted by the per-task
 * base rank) whose starting point moves every day. Same sequence every day,
 * different top — see docs/design/today-view.md §4.
 */
export function rotationOrder<T extends { id: string }>(
	tasks: T[],
	userId: string,
	dayKey: string
): T[] {
	const base = [...tasks].sort(
		(a, b) => rotationBase(userId, a.id) - rotationBase(userId, b.id) || a.id.localeCompare(b.id)
	);
	if (base.length < 2) return base;
	const offset = dayOffset(userId, dayKey) % base.length;
	return [...base.slice(offset), ...base.slice(0, offset)];
}

function compareCreated<T extends TodayTask>(a: T, b: T): number {
	return (a.createdAt ?? '').localeCompare(b.createdAt ?? '') || a.id.localeCompare(b.id);
}

type OrderContext = { rotate: boolean; userId: string; dayKey: string };

/** Priority tiers first; inside a tier the rotation carousel (or createdAt). */
function orderByPriority<T extends TodayTask>(tasks: T[], ctx: OrderContext): T[] {
	const ranks = [...new Set(tasks.map((t) => priorityRank(t.priority)))].sort((a, b) => b - a);
	const out: T[] = [];
	for (const rank of ranks) {
		const group = tasks.filter((t) => priorityRank(t.priority) === rank);
		if (ctx.rotate) {
			out.push(...rotationOrder(group, ctx.userId, ctx.dayKey));
		} else {
			out.push(...group.sort(compareCreated));
		}
	}
	return out;
}

/** Coming up is ordered by due date first, then priority, then rotation. */
function orderByDueThenPriority<T extends TodayTask>(tasks: T[], ctx: OrderContext): T[] {
	const keys = [...new Set(tasks.map((t) => dateKeyOf(t.dueDate)))].sort();
	const out: T[] = [];
	for (const key of keys) {
		out.push(
			...orderByPriority(
				tasks.filter((t) => dateKeyOf(t.dueDate) === key),
				ctx
			)
		);
	}
	return out;
}

/**
 * The Today list: overdue → due today → coming up (next 7 days) → open habits
 * → done today (newest first). Full sections, nothing capped.
 */
export function buildToday<T extends TodayTask, H extends TodayHabit>(
	input: BuildTodayInput<T, H>
): TodayView<T, H> {
	const { tasks, habits, completions, today, rotate = false, userId = '' } = input;
	const todayKey = toLocalDateKey(today);
	const horizonEnd = addDays(todayKey, COMING_UP_DAYS);
	const ctx: OrderContext = { rotate, userId, dayKey: todayKey };

	const open = tasks.filter((t) => t.status !== 'done' && t.status !== 'archived');
	const overdue: T[] = [];
	const dueToday: T[] = [];
	const comingUp: T[] = [];
	for (const task of open) {
		const key = dateKeyOf(task.dueDate);
		if (!key) continue; // undated tasks live on the Tasks tab
		if (key < todayKey) overdue.push(task);
		else if (key === todayKey) dueToday.push(task);
		else if (key <= horizonEnd) comingUp.push(task);
	}

	let orderedOverdue = orderByPriority(overdue, ctx);
	if (!rotate) {
		// Rotation off: overdue is oldest due date first (the plain rule).
		orderedOverdue = [...orderedOverdue].sort(
			(a, b) => dateKeyOf(a.dueDate).localeCompare(dateKeyOf(b.dueDate)) || compareCreated(a, b)
		);
	}

	const openHabits = habits
		.filter((h) => isOpenOn(h, completions[h.id] ?? [], todayKey))
		.sort(
			(a, b) =>
				(a.orderIndex ?? 0) - (b.orderIndex ?? 0) || (a.name ?? '').localeCompare(b.name ?? '')
		);

	const done: TodayDoneEntry<T, H>[] = [];
	for (const task of tasks) {
		if (task.status !== 'done' || !task.completedAt) continue;
		if (dateKeyOf(task.completedAt) !== todayKey) continue;
		done.push({ kind: 'task', key: `task:${task.id}`, task, at: task.completedAt });
	}
	for (const habit of habits) {
		if (habit.archived) continue;
		const rows = completions[habit.id] ?? [];
		const goal = Math.max(1, habit.dailyCompletionGoal || 1);
		if (countCompletionsOnDate(rows, todayKey) < goal) continue;
		// The most recent completion logged today anchors its place in Done today.
		const lastAt = rows
			.filter((c) => (c.localDate ? dateKeyOf(c.localDate) : dateKeyOf(c.completedAt)) === todayKey)
			.map((c) => c.completedAt || c.localDate || '')
			.sort()
			.pop();
		done.push({
			kind: 'habit',
			key: `habit:${habit.id}`,
			habit,
			at: lastAt || `${todayKey}T12:00:00.000Z`
		});
	}
	done.sort((a, b) => {
		const ta = Date.parse(a.at) || 0;
		const tb = Date.parse(b.at) || 0;
		return tb - ta || a.key.localeCompare(b.key);
	});

	return {
		overdue: orderedOverdue,
		dueToday: orderByPriority(dueToday, ctx),
		comingUp: orderByDueThenPriority(comingUp, ctx),
		habits: openHabits,
		done,
		doneTodayCount: done.length
	};
}

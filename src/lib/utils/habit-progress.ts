export type WeekDayState = 'done' | 'partial' | 'missed';

/**
 * What the completion helpers read. Both shapes in the app satisfy it: the
 * PocketBase record (`completionCount`, ISO-string fields) and the Dexie row
 * (`count`, `localDate` sliced to the day) — so the same helpers can run on
 * either side of the data layer.
 */
export type CompletionLike = {
	localDate?: string | null;
	completedAt?: string | null;
	count?: number | null;
	completionCount?: number | null;
};

/** What the habit helpers read — satisfied by `HabitsRecord` and the Dexie row. */
export type HabitLike = {
	id: string;
	name?: string;
	archived?: boolean;
	dailyCompletionGoal?: number;
};

export type WeekDot = {
	/** Local `YYYY-MM-DD` */
	date: string;
	state: WeekDayState;
	/** Logged units / units needed across the active habits that day (0..1) — deepens partial dots */
	intensity?: number;
};

export type CompletionsByHabit = Record<string, CompletionLike[]>;

/** Local `YYYY-MM-DD` key for a date — the convention the data layer stores in `localDate`. */
export function toLocalDateKey(date: Date): string {
	return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
		date.getDate()
	).padStart(2, '0')}`;
}

/** Local date key of one completion record. */
export function completionDateKey(completion: CompletionLike): string {
	const raw = completion.localDate || completion.completedAt;
	if (!raw) return '';
	// A pure date string is already the local day (parsing it as UTC would shift it)
	if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
	const date = new Date(raw);
	if (Number.isNaN(date.getTime())) return '';
	return toLocalDateKey(date);
}

/** Sum of the completions logged for one habit on one local day. */
export function countCompletionsOnDate(completions: CompletionLike[], dayKey: string): number {
	let total = 0;
	for (const c of completions) {
		if (completionDateKey(c) === dayKey) total += completionUnits(c);
	}
	return total;
}

/**
 * How many completions one record stands for.
 *
 * The app holds two shapes: PocketBase records carry `completionCount`, while
 * the Dexie-backed local store (what the components actually receive) uses
 * `count`. Reading only one of them silently turns every multi-goal record
 * into a single completion.
 */
export function completionUnits(completion: CompletionLike): number {
	return completion.completionCount ?? completion.count ?? 1;
}

/**
 * The week at a glance: the last `days` local days, oldest first, ending on `today`.
 *
 * `done`    every non-archived habit reached its daily goal that day
 * `partial` at least one completion was logged that day
 * `missed`  nothing logged
 */
export function getWeekDots(
	habits: HabitLike[],
	completions: CompletionsByHabit,
	today: Date = new Date(),
	days = 7
): WeekDot[] {
	const active = habits.filter((h) => !h.archived);
	const dots: WeekDot[] = [];

	for (let i = days - 1; i >= 0; i--) {
		const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
		const key = toLocalDateKey(day);
		let complete = 0;
		let any = 0;
		let units = 0;
		let unitsGoal = 0;

		for (const habit of active) {
			const goal = Math.max(1, habit.dailyCompletionGoal || 1);
			const count = countCompletionsOnDate(completions[habit.id] ?? [], key);
			if (count > 0) any++;
			if (count >= goal) complete++;
			unitsGoal += goal;
			units += Math.min(count, goal);
		}

		const state: WeekDayState =
			active.length > 0 && complete === active.length ? 'done' : any > 0 ? 'partial' : 'missed';
		const intensity = unitsGoal > 0 ? Math.round((units / unitsGoal) * 100) / 100 : 0;
		dots.push({ date: key, state, intensity });
	}

	return dots;
}

/** `rgb(34, 197, 94)` + alpha → `rgba(34, 197, 94, 0.14)` for inline tints. */
export function withAlpha(rgb: string, alpha: number): string {
	const match = rgb.match(/rgba?\(([^)]+)\)/i);
	if (!match) return rgb;
	const [r, g, b] = match[1].split(',').map((v) => parseFloat(v));
	return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Local `YYYY-MM-DD` keys of `days` consecutive days ending on `endKey`,
 * oldest first. Used for the day strip and the week matrix: pick a day and
 * the window is the 7 days ending on it.
 */
export function daysEndingOn(endKey: string, days = 7): string[] {
	const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(endKey);
	if (!m) return [];
	const end = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
	const keys: string[] = [];
	for (let i = days - 1; i >= 0; i--) {
		keys.push(toLocalDateKey(new Date(end.getFullYear(), end.getMonth(), end.getDate() - i)));
	}
	return keys;
}

/** Whole-day difference between two local date keys (`b - a`), null if either is unparseable. */
export function dayKeyDiff(a: string, b: string): number | null {
	const pa = /^(\d{4})-(\d{2})-(\d{2})$/.exec(a);
	const pb = /^(\d{4})-(\d{2})-(\d{2})$/.exec(b);
	if (!pa || !pb) return null;
	const da = Date.UTC(Number(pa[1]), Number(pa[2]) - 1, Number(pa[3]));
	const db = Date.UTC(Number(pb[1]), Number(pb[2]) - 1, Number(pb[3]));
	return Math.round((db - da) / 86_400_000);
}

/** `YYYY-MM-DD` → local Date at midnight (null when unparseable). */
export function dateFromKey(key: string): Date | null {
	const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
	if (!m) return null;
	return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

/** Day state from the number of units logged and the habit's daily goal. */
export function stateForUnits(count: number, goal: number): WeekDayState {
	const g = Math.max(1, goal || 1);
	if (count >= g) return 'done';
	return count > 0 ? 'partial' : 'missed';
}

/**
 * Colour opacity for a part-full day: each logged unit deepens the tint and the
 * goal lands solid. 1 of 4 → .39 · 2 of 4 → .55 · 3 of 4 → .72 · 4 of 4 → 1.
 */
export function unitTintAlpha(count: number, goal: number): number {
	const g = Math.max(1, goal || 1);
	if (count <= 0) return 0;
	if (count >= g) return 1;
	return tintAlpha(count / g);
}

/** Ramp behind `unitTintAlpha`: a 0..1 fraction maps to .22 … .88 (0 and 1 stay 0 and 1). */
export function tintAlpha(fraction: number): number {
	const f = Math.max(0, Math.min(1, fraction));
	if (f <= 0) return 0;
	if (f >= 1) return 1;
	return Math.round((0.22 + 0.66 * f) * 100) / 100;
}

/**
 * Current streak: consecutive local days where the habit reached its daily
 * goal, counting back from today (or from yesterday when today is still open).
 * A day logged below the goal does not break or extend the streak — only
 * goal-met days count. Goal-1 habits behave like the old any-completion streak.
 */
export function currentStreak(
	completions: CompletionLike[],
	goal: number,
	today: Date = new Date()
): number {
	const g = Math.max(1, goal || 1);
	const counts = new Map<string, number>();
	for (const completion of completions) {
		const key = completionDateKey(completion);
		if (!key) continue;
		counts.set(key, (counts.get(key) ?? 0) + completionUnits(completion));
	}
	if (counts.size === 0) return 0;

	const day = new Date(today.getFullYear(), today.getMonth(), today.getDate());
	const met = (d: Date) => (counts.get(toLocalDateKey(d)) ?? 0) >= g;

	if (!met(day)) {
		// Today is not over yet: yesterday's chain still stands
		day.setDate(day.getDate() - 1);
		if (!met(day)) return 0;
	}

	let streak = 0;
	while (met(day)) {
		streak++;
		day.setDate(day.getDate() - 1);
	}
	return streak;
}

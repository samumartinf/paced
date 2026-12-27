export type WeekDayState = 'done' | 'partial' | 'missed' | 'off';

/**
 * Recurrence for a habit. Absent/null on the record means `{ freq: 'daily' }`
 * (see docs/design/habit-schedules.md).
 *
 * - weekly:      ISO weekdays 1=Mon … 7=Sun, non-empty
 * - weeklyQuota: N completion units per local ISO week (Mon–Sun), 1–7
 * - monthly:     day 1..31 or -1 (last day of the month); months 1..12, omitted = every month
 */
export type HabitSchedule =
	| { freq: 'daily' }
	| { freq: 'weekly'; days: number[] }
	| { freq: 'weeklyQuota'; count: number }
	| { freq: 'monthly'; day: number; months?: number[] };

export const DAILY_SCHEDULE: HabitSchedule = { freq: 'daily' };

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
	schedule?: HabitSchedule | Record<string, unknown> | null;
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
 * True when a habit still needs attention on `dayKey`: active, due that day
 * (or a weekly-quota habit), and not yet at its daily goal. Finished habits
 * drop out of "today" lists instead of staying there all day.
 */
export function isOpenOn(habit: HabitLike, completions: CompletionLike[], dayKey: string): boolean {
	if (habit.archived) return false;
	if (!isDueOn(habit, dayKey) && !isQuotaHabit(habit)) return false;
	const goal = Math.max(1, habit.dailyCompletionGoal || 1);
	return countCompletionsOnDate(completions, dayKey) < goal;
}

/**
 * The week at a glance: the last `days` local days, oldest first, ending on `today`.
 *
 * `done`    every habit due that day reached its daily goal
 * `partial` something was logged (a due habit below goal, or a bonus/quota log)
 * `missed`  a habit was due and nothing was logged
 * `off`     no habit was due that day and nothing was logged
 *
 * Quota habits (`weeklyQuota`) are never "due" per day: they don't count
 * towards the day's requirement or the intensity denominator, but their units
 * still make the day `partial`.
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
		let dueCount = 0;
		let met = 0;
		let any = 0;
		let units = 0;
		let unitsGoal = 0;

		for (const habit of active) {
			const goal = Math.max(1, habit.dailyCompletionGoal || 1);
			const count = countCompletionsOnDate(completions[habit.id] ?? [], key);
			if (count > 0) any++;
			if (isDueOn(habit, key)) {
				dueCount++;
				if (count >= goal) met++;
				unitsGoal += goal;
				units += Math.min(count, goal);
			}
		}

		let state: WeekDayState;
		if (dueCount === 0) state = any > 0 ? 'partial' : 'off';
		else if (met === dueCount) state = 'done';
		else state = any > 0 ? 'partial' : 'missed';
		const intensity = unitsGoal > 0 ? Math.round((units / unitsGoal) * 100) / 100 : undefined;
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

/**
 * Validate a raw `schedule` value (record JSON, form state) and collapse
 * degenerate input back to daily: empty or all-7 weekly days, unknown freqs,
 * out-of-range counts/days/months.
 */
export function normaliseSchedule(input: unknown): HabitSchedule {
	if (!input || typeof input !== 'object') return { freq: 'daily' };
	const raw = input as Record<string, unknown>;
	switch (raw.freq) {
		case 'weekly': {
			const rawDays = Array.isArray(raw.days) ? raw.days : [];
			const days = [
				...new Set(
					rawDays.map((d) => Number(d)).filter((d) => Number.isInteger(d) && d >= 1 && d <= 7)
				)
			].sort((a, b) => a - b);
			if (days.length === 0 || days.length === 7) return { freq: 'daily' };
			return { freq: 'weekly', days };
		}
		case 'weeklyQuota': {
			const count = Math.trunc(Number(raw.count));
			if (!Number.isFinite(count)) return { freq: 'daily' };
			return { freq: 'weeklyQuota', count: Math.min(7, Math.max(1, count)) };
		}
		case 'monthly': {
			const day = Math.trunc(Number(raw.day));
			if (day !== -1 && (!Number.isFinite(day) || day < 1 || day > 31)) return { freq: 'daily' };
			let months: number[] | undefined;
			if (Array.isArray(raw.months)) {
				const picked = [
					...new Set(
						raw.months.map((m) => Number(m)).filter((m) => Number.isInteger(m) && m >= 1 && m <= 12)
					)
				].sort((a, b) => a - b);
				if (picked.length > 0 && picked.length < 12) months = picked;
			}
			return months ? { freq: 'monthly', day, months } : { freq: 'monthly', day };
		}
		default:
			return { freq: 'daily' };
	}
}

/** A habit's schedule — a missing/null/invalid value is daily. */
export function scheduleOf(habit: HabitLike): HabitSchedule {
	return normaliseSchedule(habit.schedule);
}

/** True for "N times a week, any day" habits (never due on a specific day). */
export function isQuotaHabit(habit: HabitLike): boolean {
	return scheduleOf(habit).freq === 'weeklyQuota';
}

/** ISO weekday of a local date: 1 = Monday … 7 = Sunday. */
export function isoWeekday(date: Date): number {
	const day = date.getDay();
	return day === 0 ? 7 : day;
}

function daysInMonth(year: number, month1: number): number {
	return new Date(year, month1, 0).getDate();
}

/** Midnight on the Monday of the local ISO week containing `date`. */
export function startOfIsoWeek(date: Date): Date {
	const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
	monday.setDate(monday.getDate() - (isoWeekday(monday) - 1));
	return monday;
}

/**
 * Is the habit due on a local date?
 *
 * daily → always · weekly → selected weekdays · monthly → matching day (a day
 * a month does not have, like the 31st in April, is simply not an occurrence;
 * `-1` is the last day of the month) · weeklyQuota → false: quota habits are
 * never due on a specific day (they are always available, see `quotaProgress`).
 */
export function isDueOn(habit: HabitLike, dateKey: string): boolean {
	const schedule = scheduleOf(habit);
	if (schedule.freq === 'daily') return true;
	if (schedule.freq === 'weeklyQuota') return false;
	const date = dateFromKey(dateKey);
	if (!date) return false;
	if (schedule.freq === 'weekly') return schedule.days.includes(isoWeekday(date));
	const month = date.getMonth() + 1;
	if (schedule.months && !schedule.months.includes(month)) return false;
	if (schedule.day === -1) return date.getDate() === daysInMonth(date.getFullYear(), month);
	return date.getDate() === schedule.day;
}

/**
 * Progress of the ISO week containing `date`: units logged that week (`done`)
 * against the goal. For a `weeklyQuota` habit the goal is the schedule's
 * `count`; for any other habit it is the daily goal (units in the week).
 */
export function quotaProgress(
	habit: HabitLike,
	completions: CompletionLike[],
	date: Date | string
): { done: number; goal: number } {
	const schedule = scheduleOf(habit);
	const goal =
		schedule.freq === 'weeklyQuota' ? schedule.count : Math.max(1, habit.dailyCompletionGoal || 1);
	const d = typeof date === 'string' ? (dateFromKey(date) ?? new Date()) : date;
	const monday = startOfIsoWeek(d);
	const keys = new Set<string>();
	for (let i = 0; i < 7; i++) {
		const day = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
		keys.add(toLocalDateKey(day));
	}
	let done = 0;
	for (const completion of completions) {
		if (keys.has(completionDateKey(completion))) done += completionUnits(completion);
	}
	return { done, goal };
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
 * Current streak.
 *
 * - daily / weekly / monthly: consecutive **due** days where the habit reached
 *   its daily goal, counting back from today (or from yesterday when today is
 *   still open) and skipping days the habit is not scheduled on. Off-day bonus
 *   logs never extend or break it.
 * - weeklyQuota: consecutive ISO weeks (Mon–Sun) where the quota was met
 *   (the current week counts once it is met; while it is still open the chain
 *   runs from last week).
 *
 * A day logged below the goal does not break or extend the streak — only
 * goal-met days count.
 */
export function currentStreak(
	completions: CompletionLike[],
	goal: number,
	today: Date = new Date(),
	schedule: HabitSchedule = DAILY_SCHEDULE
): number {
	const g = Math.max(1, goal || 1);
	const counts = new Map<string, number>();
	for (const completion of completions) {
		const key = completionDateKey(completion);
		if (!key) continue;
		counts.set(key, (counts.get(key) ?? 0) + completionUnits(completion));
	}
	if (counts.size === 0) return 0;

	if (schedule.freq === 'weeklyQuota') {
		const goalUnits = Math.max(1, schedule.count || 1);
		const weekUnits = (monday: Date): number => {
			let total = 0;
			for (let i = 0; i < 7; i++) {
				const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
				total += counts.get(toLocalDateKey(d)) ?? 0;
			}
			return total;
		};
		const monday = startOfIsoWeek(today);
		// The current week is open until Sunday: start from it only once it is met
		if (weekUnits(monday) < goalUnits) monday.setDate(monday.getDate() - 7);
		let streak = 0;
		while (weekUnits(monday) >= goalUnits && streak < 520) {
			streak++;
			monday.setDate(monday.getDate() - 7);
		}
		return streak;
	}

	const met = (d: Date) => (counts.get(toLocalDateKey(d)) ?? 0) >= g;
	const due = (d: Date) => isDueOn({ id: '', schedule }, toLocalDateKey(d));

	const day = new Date(today.getFullYear(), today.getMonth(), today.getDate());
	// Today is not over yet: if it is due and not met, the chain may end yesterday
	if (due(day) && !met(day)) day.setDate(day.getDate() - 1);

	let streak = 0;
	// ~11 years covers a yearly habit counting four occurrences back
	for (let guard = 0; guard < 4000; guard++) {
		if (met(day) && due(day)) {
			streak++;
		} else if (due(day)) {
			break;
		}
		day.setDate(day.getDate() - 1);
	}
	return streak;
}

import type { HabitsRecord as Habit, HabitCompletionsRecord as HabitCompletion } from '$lib/types';

export type WeekDayState = 'done' | 'partial' | 'missed';

export type WeekDot = {
	/** Local `YYYY-MM-DD` */
	date: string;
	state: WeekDayState;
};

export type CompletionsByHabit = Record<string, HabitCompletion[]>;

/** Local `YYYY-MM-DD` key for a date — the convention the data layer stores in `localDate`. */
export function toLocalDateKey(date: Date): string {
	return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
		date.getDate()
	).padStart(2, '0')}`;
}

/** Local date key of one completion record. */
export function completionDateKey(completion: HabitCompletion): string {
	const raw = completion.localDate || completion.completedAt;
	if (!raw) return '';
	// A pure date string is already the local day (parsing it as UTC would shift it)
	if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
	const date = new Date(raw);
	if (Number.isNaN(date.getTime())) return '';
	return toLocalDateKey(date);
}

/** Sum of the completions logged for one habit on one local day. */
export function countCompletionsOnDate(completions: HabitCompletion[], dayKey: string): number {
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
export function completionUnits(completion: HabitCompletion): number {
	const raw = completion as HabitCompletion & { count?: number };
	return raw.completionCount ?? raw.count ?? 1;
}

/**
 * The week at a glance: the last `days` local days, oldest first, ending on `today`.
 *
 * `done`    every non-archived habit reached its daily goal that day
 * `partial` at least one completion was logged that day
 * `missed`  nothing logged
 */
export function getWeekDots(
	habits: Habit[],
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

		for (const habit of active) {
			const goal = Math.max(1, habit.dailyCompletionGoal || 1);
			const count = countCompletionsOnDate(completions[habit.id] ?? [], key);
			if (count > 0) any++;
			if (count >= goal) complete++;
		}

		const state: WeekDayState =
			active.length > 0 && complete === active.length ? 'done' : any > 0 ? 'partial' : 'missed';
		dots.push({ date: key, state });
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

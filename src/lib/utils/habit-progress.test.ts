import { describe, it, expect } from 'vitest';
import {
	completionDateKey,
	completionUnits,
	countCompletionsOnDate,
	getWeekDots,
	toLocalDateKey,
	withAlpha
} from './habit-progress';
import type { HabitsRecord as Habit, HabitCompletionsRecord as HabitCompletion } from '$lib/types';

const habit = (over: Partial<Habit> = {}): Habit =>
	({
		archived: false,
		color: 'green',
		createdAt: '2026-01-01 00:00:00.000Z',
		dailyCompletionGoal: 1,
		icon: 'dumbbell',
		id: 'h1',
		name: 'Gym',
		updatedAt: '2026-01-01 00:00:00.000Z',
		...over
	}) as Habit;

const completion = (habitId: string, localDate: string, completionCount = 1): HabitCompletion =>
	({
		completedAt: localDate,
		completionCount,
		createdAt: localDate,
		habitId,
		id: `c-${habitId}-${localDate}-${completionCount}`,
		localDate,
		updatedAt: localDate
	}) as HabitCompletion;

describe('toLocalDateKey', () => {
	it('formats a date as a zero-padded local YYYY-MM-DD', () => {
		expect(toLocalDateKey(new Date(2026, 11, 3))).toBe('2026-12-03');
	});
});

describe('completionDateKey / countCompletionsOnDate', () => {
	it('sums the completion counts logged on one day, weighted by completionCount', () => {
		const completions = [
			completion('h1', '2026-12-23', 2),
			completion('h1', '2026-12-23', 1),
			completion('h1', '2026-12-22', 4)
		];
		expect(countCompletionsOnDate(completions, '2026-12-23')).toBe(3);
		expect(countCompletionsOnDate(completions, '2026-12-22')).toBe(4);
		expect(countCompletionsOnDate(completions, '2026-12-21')).toBe(0);
	});

	it('treats a missing completionCount as one', () => {
		const c = completion('h1', '2026-12-23');
		delete (c as Partial<HabitCompletion>).completionCount;
		expect(countCompletionsOnDate([c], '2026-12-23')).toBe(1);
	});

	it('reads the Dexie `count` field when there is no completionCount', () => {
		// The local store hands components Dexie-shaped records (`count`), not PB-shaped ones.
		const local = {
			habitId: 'h1',
			id: 'c-local',
			localDate: '2026-12-23',
			count: 3
		} as unknown as HabitCompletion;
		expect(completionUnits(local)).toBe(3);
		expect(countCompletionsOnDate([local], '2026-12-23')).toBe(3);
		// PB-shaped still wins when both are present
		expect(completionUnits({ completionCount: 2, count: 5 } as unknown as HabitCompletion)).toBe(2);
	});

	it('keeps a date-only localDate on that exact day', () => {
		expect(completionDateKey(completion('h1', '2026-12-23'))).toBe('2026-12-23');
	});

	it('returns an empty key for an unparseable date', () => {
		expect(completionDateKey({ localDate: 'not-a-date', completedAt: '' } as HabitCompletion)).toBe(
			''
		);
	});
});

describe('getWeekDots', () => {
	const today = new Date(2026, 11, 23); // Wed 23 Dec 2026, local

	const gym = habit({ id: 'h1' });
	const water = habit({ id: 'h2', dailyCompletionGoal: 4, name: 'Water' });

	it('returns seven days, oldest first, ending on today', () => {
		const dots = getWeekDots([gym], {}, today);
		expect(dots).toHaveLength(7);
		expect(dots[0].date).toBe('2026-12-17');
		expect(dots[6].date).toBe('2026-12-23');
	});

	it('marks a day done only when every active habit reached its goal', () => {
		const completions = {
			h1: [
				completion('h1', '2026-12-23'),
				completion('h1', '2026-12-22'),
				completion('h1', '2026-12-21')
			],
			h2: [
				completion('h2', '2026-12-23', 4), // 4 of 4 → done
				completion('h2', '2026-12-22', 2), // 2 of 4 → partial for the day
				completion('h2', '2026-12-21', 4) // done
			]
		};
		const dots = getWeekDots([gym, water], completions, today);
		const states = Object.fromEntries(dots.map((d) => [d.date, d.state]));
		expect(states['2026-12-23']).toBe('done');
		expect(states['2026-12-22']).toBe('partial');
		expect(states['2026-12-21']).toBe('done');
		expect(states['2026-12-20']).toBe('missed');
	});

	it('ignores archived habits', () => {
		const archived = habit({ id: 'h3', archived: true });
		const completions = { h1: [completion('h1', '2026-12-23')] };
		const dots = getWeekDots([gym, archived], completions, today);
		expect(dots[6].state).toBe('done');
	});

	it('is all missed when there are no habits', () => {
		const dots = getWeekDots([], {}, today);
		expect(dots.every((d) => d.state === 'missed')).toBe(true);
	});
});

describe('withAlpha', () => {
	it('turns an rgb triple into rgba with the requested alpha', () => {
		expect(withAlpha('rgb(34, 197, 94)', 0.14)).toBe('rgba(34, 197, 94, 0.14)');
	});
});

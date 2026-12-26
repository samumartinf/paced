import { describe, it, expect } from 'vitest';
import {
	completionDateKey,
	completionUnits,
	countCompletionsOnDate,
	currentStreak,
	dateFromKey,
	dayKeyDiff,
	daysEndingOn,
	getWeekDots,
	stateForUnits,
	tintAlpha,
	toLocalDateKey,
	unitTintAlpha,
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

describe('daysEndingOn / dayKeyDiff / dateFromKey / stateForUnits', () => {
	it('returns n consecutive days, oldest first, ending on the key', () => {
		expect(daysEndingOn('2026-12-24', 7)).toEqual([
			'2026-12-18',
			'2026-12-19',
			'2026-12-20',
			'2026-12-21',
			'2026-12-22',
			'2026-12-23',
			'2026-12-24'
		]);
	});

	it('crosses month and year boundaries', () => {
		expect(daysEndingOn('2027-01-02', 4)).toEqual([
			'2026-12-30',
			'2026-12-31',
			'2027-01-01',
			'2027-01-02'
		]);
		expect(daysEndingOn('2026-03-02', 3)).toEqual(['2026-02-28', '2026-03-01', '2026-03-02']);
	});

	it('returns an empty list for a bad key', () => {
		expect(daysEndingOn('nope')).toEqual([]);
	});

	it('computes the day difference between keys', () => {
		expect(dayKeyDiff('2026-12-23', '2026-12-24')).toBe(1);
		expect(dayKeyDiff('2026-12-24', '2026-12-23')).toBe(-1);
		expect(dayKeyDiff('2026-12-24', '2026-12-24')).toBe(0);
		expect(dayKeyDiff('2026-12-31', '2027-01-01')).toBe(1);
		expect(dayKeyDiff('bad', '2026-12-24')).toBeNull();
	});

	it('parses a key into a local midnight Date', () => {
		const d = dateFromKey('2026-12-24');
		expect(d?.getFullYear()).toBe(2026);
		expect(d?.getMonth()).toBe(11);
		expect(d?.getDate()).toBe(24);
		expect(dateFromKey('x')).toBeNull();
	});

	it('classifies units against the goal', () => {
		expect(stateForUnits(0, 1)).toBe('missed');
		expect(stateForUnits(1, 4)).toBe('partial');
		expect(stateForUnits(4, 4)).toBe('done');
		expect(stateForUnits(3, 0)).toBe('done');
	});
});

describe('currentStreak', () => {
	const today = new Date(2026, 11, 23, 12, 0); // Wed 23 Dec 2026, local

	it('counts consecutive goal-met days ending today (or yesterday when today is open)', () => {
		const completions = [
			completion('h1', '2026-12-23'),
			completion('h1', '2026-12-22'),
			completion('h1', '2026-12-21')
		];
		expect(currentStreak(completions, 1, today)).toBe(3);
		// without today: the chain still stands until the day is over
		expect(currentStreak(completions.slice(1), 1, today)).toBe(2);
	});

	it('breaks on a missed day and collapses to 0 when the last chain is stale', () => {
		const completions = [
			completion('h1', '2026-12-23'),
			completion('h1', '2026-12-22'),
			completion('h1', '2026-12-20')
		];
		expect(currentStreak(completions, 1, today)).toBe(2);
		expect(currentStreak([completion('h1', '2026-12-20')], 1, today)).toBe(0);
	});

	it('only counts days that reached the daily goal for multi-unit habits', () => {
		const completions = [
			completion('h2', '2026-12-23', 2), // 2 of 4 → not met
			completion('h2', '2026-12-22', 4), // met
			completion('h2', '2026-12-21', 4), // met
			completion('h2', '2026-12-20', 1) // not met
		];
		expect(currentStreak(completions, 4, today)).toBe(2);
	});

	it('is 0 with no completions', () => {
		expect(currentStreak([], 1, today)).toBe(0);
	});
});

describe('unitTintAlpha / tintAlpha', () => {
	it('deepens with every unit and lands solid at the goal', () => {
		expect(unitTintAlpha(0, 4)).toBe(0);
		expect(unitTintAlpha(1, 4)).toBe(0.39);
		expect(unitTintAlpha(2, 4)).toBe(0.55);
		expect(unitTintAlpha(3, 4)).toBe(0.72);
		expect(unitTintAlpha(4, 4)).toBe(1);
		expect(unitTintAlpha(9, 4)).toBe(1);
	});

	it('is monotonic for every goal from 2 to 6', () => {
		for (let goal = 2; goal <= 6; goal++) {
			let prev = 0;
			for (let count = 1; count <= goal; count++) {
				const alpha = unitTintAlpha(count, goal);
				expect(alpha).toBeGreaterThan(prev);
				prev = alpha;
			}
			expect(prev).toBe(1);
		}
	});

	it('keeps 0 and 1 exact and ignores fractions outside 0..1', () => {
		expect(tintAlpha(0)).toBe(0);
		expect(tintAlpha(1)).toBe(1);
		expect(tintAlpha(-2)).toBe(0);
		expect(tintAlpha(4)).toBe(1);
		expect(tintAlpha(0.5)).toBe(0.55);
	});
});

describe('getWeekDots intensity', () => {
	it('grades each day by the share of units logged against the units needed', () => {
		const today = new Date(2026, 11, 23); // Wed 23 Dec 2026, local
		const gym = habit({ id: 'h1' }); // goal 1
		const water = habit({ id: 'h2', dailyCompletionGoal: 4 }); // goal 4
		const completions = {
			h1: [completion('h1', '2026-12-22')],
			h2: [completion('h2', '2026-12-22', 2)]
		};
		const dots = getWeekDots([gym, water], completions, today);
		const byDate = Object.fromEntries(dots.map((d) => [d.date, d]));
		// 1 of 1 + 2 of 4 = 3 of 5 units
		expect(byDate['2026-12-22'].intensity).toBe(0.6);
		expect(byDate['2026-12-22'].state).toBe('partial');
		expect(byDate['2026-12-21'].intensity).toBe(0);
		expect(byDate['2026-12-21'].state).toBe('missed');
	});

	it('is 1 on a fully complete day and 0 with no habits', () => {
		const today = new Date(2026, 11, 23);
		const gym = habit({ id: 'h1' });
		const dots = getWeekDots([gym], { h1: [completion('h1', '2026-12-23')] }, today);
		expect(dots[6].intensity).toBe(1);
		expect(getWeekDots([], {}, today)[0].intensity).toBe(0);
	});
});

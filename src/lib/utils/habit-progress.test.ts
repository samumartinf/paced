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
	isDueOn,
	isOpenOn,
	normaliseSchedule,
	quotaProgress,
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

	it('is all off when there are no habits', () => {
		const dots = getWeekDots([], {}, today);
		expect(dots.every((d) => d.state === 'off')).toBe(true);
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
		expect(getWeekDots([], {}, today)[0].intensity).toBeUndefined();
	});
});

describe('schedules (docs/design/habit-schedules.md)', () => {
	const weds = habit({ id: 'w', schedule: { freq: 'weekly', days: [1, 3] } });
	const quota = habit({ id: 'q', schedule: { freq: 'weeklyQuota', count: 3 } });
	const monthly = habit({ id: 'm', schedule: { freq: 'monthly', day: 15 } });
	const lastDay = habit({ id: 'l', schedule: { freq: 'monthly', day: -1 } });
	const quarterly = habit({
		id: 'qq',
		schedule: { freq: 'monthly', day: 1, months: [1, 4, 7, 10] }
	});
	const yearly = habit({ id: 'y', schedule: { freq: 'monthly', day: 15, months: [3] } });

	it('normalises degenerate or malformed input back to daily', () => {
		expect(normaliseSchedule(null)).toEqual({ freq: 'daily' });
		expect(normaliseSchedule({})).toEqual({ freq: 'daily' });
		expect(normaliseSchedule({ freq: 'weekly', days: [] })).toEqual({ freq: 'daily' });
		expect(normaliseSchedule({ freq: 'weekly', days: [1, 2, 3, 4, 5, 6, 7] })).toEqual({
			freq: 'daily'
		});
		expect(normaliseSchedule({ freq: 'weekly', days: [3, 1, 3, 9] })).toEqual({
			freq: 'weekly',
			days: [1, 3]
		});
		expect(normaliseSchedule({ freq: 'weeklyQuota', count: 99 })).toEqual({
			freq: 'weeklyQuota',
			count: 7
		});
		expect(normaliseSchedule({ freq: 'monthly', day: 32 })).toEqual({ freq: 'daily' });
		expect(normaliseSchedule({ freq: 'monthly', day: 15, months: [] })).toEqual({
			freq: 'monthly',
			day: 15
		});
		expect(normaliseSchedule({ freq: 'nope' })).toEqual({ freq: 'daily' });
	});

	it('isDueOn: weekly fixed days, quota never due, monthly skips missing days', () => {
		// 2026-12-23 is a Wednesday (ISO 3) · 2026-12-21 Monday (ISO 1)
		expect(isDueOn(weds, '2026-12-23')).toBe(true);
		expect(isDueOn(weds, '2026-12-21')).toBe(true);
		expect(isDueOn(weds, '2026-12-22')).toBe(false);
		expect(isDueOn(quota, '2026-12-23')).toBe(false);
		expect(isDueOn(habit(), '2026-12-23')).toBe(true);
		expect(isDueOn(monthly, '2026-12-15')).toBe(true);
		expect(isDueOn(monthly, '2026-12-16')).toBe(false);
		// 31st does not exist in April, February or November → not an occurrence, never clamped
		const m31 = habit({ id: 'm31', schedule: { freq: 'monthly', day: 31 } });
		expect(isDueOn(m31, '2026-01-31')).toBe(true);
		expect(isDueOn(m31, '2026-04-30')).toBe(false);
		expect(isDueOn(m31, '2026-04-31')).toBe(false);
		expect(isDueOn(m31, '2026-02-28')).toBe(false);
		expect(isDueOn(m31, '2026-03-31')).toBe(true);
		// last day of the month
		expect(isDueOn(lastDay, '2026-02-28')).toBe(true);
		expect(isDueOn(lastDay, '2026-04-30')).toBe(true);
		expect(isDueOn(lastDay, '2028-02-29')).toBe(true);
		expect(isDueOn(lastDay, '2026-04-29')).toBe(false);
		// quarter starts: Jan/Apr/Jul/Oct 1st only
		expect(isDueOn(quarterly, '2026-01-01')).toBe(true);
		expect(isDueOn(quarterly, '2026-04-01')).toBe(true);
		expect(isDueOn(quarterly, '2026-05-01')).toBe(false);
		expect(isDueOn(quarterly, '2026-04-02')).toBe(false);
		// yearly: 15 March only
		expect(isDueOn(yearly, '2026-03-15')).toBe(true);
		expect(isDueOn(yearly, '2026-03-16')).toBe(false);
		expect(isDueOn(yearly, '2026-04-15')).toBe(false);
	});

	it('quotaProgress counts units in the ISO week (Mon–Sun) containing the date', () => {
		// week Mon 2026-12-21 … Sun 2026-12-27
		const completions = [
			completion('q', '2026-12-21'),
			completion('q', '2026-12-23', 2),
			completion('q', '2026-12-20'), // previous Sunday — out
			completion('q', '2026-12-28') // next Monday — out
		];
		expect(quotaProgress(quota, completions, '2026-12-23')).toEqual({ done: 3, goal: 3 });
		expect(quotaProgress(quota, completions, '2026-12-27')).toEqual({ done: 3, goal: 3 });
		expect(quotaProgress(quota, completions, '2026-12-25')).toEqual({ done: 3, goal: 3 });
		expect(quotaProgress(quota, completions, '2026-12-28')).toEqual({ done: 1, goal: 3 });
	});

	it('getWeekDots: off on days with nothing due, done/partial/missed across schedules', () => {
		const today = new Date(2026, 11, 23); // Wednesday
		const dots = getWeekDots([weds], {}, today);
		const byDate = Object.fromEntries(dots.map((d) => [d.date, d]));
		// Mon 21 & Wed 23 due (missed), the rest off
		expect(byDate['2026-12-21'].state).toBe('missed');
		expect(byDate['2026-12-22'].state).toBe('off');
		expect(byDate['2026-12-23'].state).toBe('missed');
		expect(byDate['2026-12-20'].state).toBe('off');
		// a bonus log on an off day makes it partial
		const bonus = getWeekDots([weds], { w: [completion('w', '2026-12-22')] }, today);
		expect(bonus.find((d) => d.date === '2026-12-22')!.state).toBe('partial');
		// a quota-only habit: nothing logged → off; logged → partial
		const q0 = getWeekDots([quota], {}, today);
		expect(q0.every((d) => d.state === 'off')).toBe(true);
		const qlogged = getWeekDots([quota], { q: [completion('q', '2026-12-22')] }, today);
		expect(qlogged.find((d) => d.date === '2026-12-22')!.state).toBe('partial');
		expect(qlogged.find((d) => d.date === '2026-12-22')!.intensity).toBeUndefined();
		// quota units never satisfy a due habit's day
		const both = getWeekDots(
			[weds, quota],
			{ w: [completion('w', '2026-12-23')], q: [completion('q', '2026-12-23')] },
			today
		);
		expect(both.find((d) => d.date === '2026-12-23')!.state).toBe('done');
		expect(both.find((d) => d.date === '2026-12-22')!.state).toBe('off');
	});

	it('currentStreak skips off days for fixed-day habits', () => {
		const today = new Date(2026, 11, 23); // Wednesday
		// Mon 21, Wed 23 logged; Tue 22 was off → streak 2
		const completions = [completion('w', '2026-12-21'), completion('w', '2026-12-23')];
		expect(currentStreak(completions, 1, today, { freq: 'weekly', days: [1, 3] })).toBe(2);
		// today still open: only Monday logged → 1
		expect(
			currentStreak([completion('w', '2026-12-21')], 1, today, { freq: 'weekly', days: [1, 3] })
		).toBe(1);
		// a bonus log on an off day neither extends nor breaks the streak
		const bonus = [
			completion('w', '2026-12-21'),
			completion('w', '2026-12-22'),
			completion('w', '2026-12-23')
		];
		expect(currentStreak(bonus, 1, today, { freq: 'weekly', days: [1, 3] })).toBe(2);
		// missed a due day → 1 (today only)
		expect(
			currentStreak([completion('w', '2026-12-23')], 1, today, { freq: 'weekly', days: [1, 3] })
		).toBe(1);
	});

	it('currentStreak counts consecutive quota weeks (current week only once met)', () => {
		const today = new Date(2026, 11, 23); // Wednesday of week Dec 21–27
		const q = { freq: 'weeklyQuota' as const, count: 3 };
		// this week 1 of 3; last week 3 of 3; week before 2 of 3 → 1
		const c1 = [
			completion('q', '2026-12-22'),
			completion('q', '2026-12-14'),
			completion('q', '2026-12-16'),
			completion('q', '2026-12-18'),
			completion('q', '2026-12-07'),
			completion('q', '2026-12-09')
		];
		expect(currentStreak(c1, 1, today, q)).toBe(1);
		// this week met (3 units) + last week met + week before met → 3
		const c2 = [
			completion('q', '2026-12-21'),
			completion('q', '2026-12-22', 2),
			completion('q', '2026-12-14'),
			completion('q', '2026-12-16'),
			completion('q', '2026-12-18'),
			completion('q', '2026-12-07'),
			completion('q', '2026-12-08'),
			completion('q', '2026-12-09')
		];
		expect(currentStreak(c2, 1, today, q)).toBe(3);
	});
});

describe('isOpenOn', () => {
	const today = '2026-12-23';

	it('is open while below the daily goal and closed once it is reached', () => {
		const water = habit({ id: 'w', dailyCompletionGoal: 3 });
		expect(isOpenOn(water, [], today)).toBe(true);
		expect(isOpenOn(water, [completion('w', today, 2)], today)).toBe(true);
		expect(isOpenOn(water, [completion('w', today, 3)], today)).toBe(false);
	});

	it('is closed when archived or not due today', () => {
		const weds = habit({ schedule: { freq: 'weekly', days: [3] } });
		expect(isOpenOn(weds, [], '2026-12-23')).toBe(true); // Wednesday
		expect(isOpenOn(weds, [], '2026-12-22')).toBe(false); // Tuesday
		expect(isOpenOn(habit({ archived: true }), [], today)).toBe(false);
	});

	it('quota habits stay open until their daily goal is met', () => {
		const quota = habit({
			id: 'q',
			schedule: { freq: 'weeklyQuota', count: 3 },
			dailyCompletionGoal: 2
		});
		expect(isOpenOn(quota, [], today)).toBe(true);
		expect(isOpenOn(quota, [completion('q', today, 1)], today)).toBe(true);
		expect(isOpenOn(quota, [completion('q', today, 2)], today)).toBe(false);
	});
});

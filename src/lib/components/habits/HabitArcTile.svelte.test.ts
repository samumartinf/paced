import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/svelte';

const { handleCompletion, deleteDailyCompletions } = vi.hoisted(() => ({
	handleCompletion: vi.fn().mockResolvedValue(undefined),
	deleteDailyCompletions: vi.fn().mockResolvedValue(undefined)
}));

vi.mock('$lib/stores/habits.svelte', () => ({
	habitsActions: { handleCompletion, deleteDailyCompletions }
}));
// `$lib/utils/utils` pulls in the paraglide messages index (408 re-exports), which does
// not settle in the jsdom test runner; the tile only needs the colour lookup.
vi.mock('$lib/utils/utils', () => ({ getColorRGB: () => 'rgb(34, 197, 94)' }));

import HabitArcTile from './HabitArcTile.svelte';
import { toLocalDateKey } from '$lib/utils/habit-progress';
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

const today = () => toLocalDateKey(new Date());

const completion = (count = 1): HabitCompletion =>
	({
		completedAt: new Date().toISOString(),
		completionCount: count,
		createdAt: new Date().toISOString(),
		habitId: 'h1',
		id: `c-${count}`,
		localDate: today(),
		updatedAt: new Date().toISOString()
	}) as HabitCompletion;

beforeEach(() => {
	handleCompletion.mockClear();
	deleteDailyCompletions.mockClear();
});

describe('HabitArcTile', () => {
	it('renders an accessible toggle for an incomplete habit', () => {
		const { getByRole } = render(HabitArcTile, {
			props: { habit: habit(), completions: [] }
		});
		const button = getByRole('button');
		expect(button.getAttribute('aria-label')).toBe('Gym, 0 of 1');
		expect(button.getAttribute('aria-pressed')).toBe('false');
	});

	it('shows one arc segment per completion unit of the goal', () => {
		const { container } = render(HabitArcTile, {
			props: {
				habit: habit({ dailyCompletionGoal: 4, name: 'Water' }),
				completions: [completion(2)]
			}
		});
		// 1 track circle + 2 filled segments
		expect(container.querySelectorAll('circle')).toHaveLength(3);
	});

	it('marks the habit done when the goal is reached', () => {
		const { getByRole, container } = render(HabitArcTile, {
			props: { habit: habit(), completions: [completion(1)] }
		});
		expect(getByRole('button').getAttribute('aria-pressed')).toBe('true');
		expect(getByRole('button').getAttribute('aria-label')).toBe('Gym, 1 of 1');
		// track + full ring + the check badge icon
		expect(container.querySelectorAll('svg')).toHaveLength(3);
	});

	it('hides the label by default and shows it with showLabel', () => {
		const { container: bare } = render(HabitArcTile, { props: { habit: habit() } });
		expect(bare.textContent).not.toContain('Gym');

		const { container: labelled } = render(HabitArcTile, {
			props: { habit: habit(), showLabel: true }
		});
		expect(labelled.textContent).toContain('Gym');
	});

	it('completes the habit on click when it is not done yet', async () => {
		const { getByRole } = render(HabitArcTile, {
			props: { habit: habit(), completions: [] }
		});
		await fireEvent.click(getByRole('button'));
		expect(handleCompletion).toHaveBeenCalledWith('h1', expect.any(Date));
		expect(deleteDailyCompletions).not.toHaveBeenCalled();
	});

	it('clears the day on click when it is already done', async () => {
		const { getByRole } = render(HabitArcTile, {
			props: { habit: habit(), completions: [completion(1)] }
		});
		await fireEvent.click(getByRole('button'));
		expect(deleteDailyCompletions).toHaveBeenCalledWith('h1', expect.any(Date));
	});

	it('fires onLongPress after a 500 ms hold and swallows the click', async () => {
		vi.useFakeTimers();
		try {
			const onLongPress = vi.fn();
			const { getByRole } = render(HabitArcTile, {
				props: { habit: habit(), completions: [], onLongPress }
			});
			const button = getByRole('button');

			await fireEvent.pointerDown(button, { button: 0 });
			vi.advanceTimersByTime(499);
			expect(onLongPress).not.toHaveBeenCalled();
			vi.advanceTimersByTime(1);
			expect(onLongPress).toHaveBeenCalledTimes(1);

			await fireEvent.pointerUp(button);
			await fireEvent.click(button);
			expect(handleCompletion).not.toHaveBeenCalled();
		} finally {
			vi.useRealTimers();
		}
	});

	it('does not fire onLongPress on a short press', async () => {
		vi.useFakeTimers();
		try {
			const onLongPress = vi.fn();
			const { getByRole } = render(HabitArcTile, {
				props: { habit: habit(), completions: [], onLongPress }
			});
			const button = getByRole('button');

			await fireEvent.pointerDown(button, { button: 0 });
			await fireEvent.pointerUp(button);
			vi.advanceTimersByTime(600);
			expect(onLongPress).not.toHaveBeenCalled();

			await fireEvent.click(button);
			expect(handleCompletion).toHaveBeenCalledWith('h1', expect.any(Date));
		} finally {
			vi.useRealTimers();
		}
	});
});

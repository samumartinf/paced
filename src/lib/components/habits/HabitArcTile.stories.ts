import type { Meta, StoryObj } from '@storybook/svelte';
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

const today = toLocalDateKey(new Date());

const completionsFor = (habitId: string, count: number): HabitCompletion[] =>
	Array.from(
		{ length: count },
		(_, i) =>
			({
				completedAt: new Date().toISOString(),
				completionCount: 1,
				createdAt: new Date().toISOString(),
				habitId,
				id: `${habitId}-${i}`,
				localDate: today,
				updatedAt: new Date().toISOString()
			}) as HabitCompletion
	);

const meta = {
	title: 'Components/Habits/HabitArcTile',
	component: HabitArcTile,
	parameters: {
		layout: 'centered',
		docs: {
			description: {
				component:
					'The condensed arc tile from the widget direction A: a segmented completion ring around the habit icon, a check badge when the daily goal is reached, and an optional label. Same tap-to-complete behaviour as HabitRow.'
			}
		}
	},
	tags: ['autodocs'],
	argTypes: {
		size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
		showLabel: { control: 'boolean' }
	}
} satisfies Meta<typeof HabitArcTile>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
	args: {
		habit: habit(),
		completions: []
	}
};

export const Done: Story = {
	args: {
		habit: habit(),
		completions: completionsFor('h1', 1)
	}
};

export const PartiallyDoneMultiGoal: Story = {
	args: {
		habit: habit({ name: 'Water', icon: 'droplet', color: 'cyan', dailyCompletionGoal: 4 }),
		completions: completionsFor('h1', 2)
	}
};

export const DoneMultiGoalWithLabel: Story = {
	args: {
		habit: habit({ name: 'Water', icon: 'droplet', color: 'cyan', dailyCompletionGoal: 4 }),
		completions: completionsFor('h1', 4),
		showLabel: true
	}
};

export const Small: Story = {
	args: {
		habit: habit({ name: 'Journal', icon: 'pen-line', color: 'purple' }),
		completions: completionsFor('h1', 1),
		size: 'sm',
		showLabel: true
	}
};

export const Large: Story = {
	args: {
		habit: habit({ name: 'Stretch', icon: 'activity', color: 'orange' }),
		completions: [],
		size: 'lg',
		showLabel: true
	}
};

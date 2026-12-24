import type { Meta, StoryObj } from '@storybook/svelte';
import WeekDotRow from './WeekDotRow.svelte';
import type { WeekDot } from '$lib/utils/habit-progress';

const days: WeekDot[] = [
	{ date: '2026-12-17', state: 'done' },
	{ date: '2026-12-18', state: 'done' },
	{ date: '2026-12-19', state: 'missed' },
	{ date: '2026-12-20', state: 'partial' },
	{ date: '2026-12-21', state: 'done' },
	{ date: '2026-12-22', state: 'missed' },
	{ date: '2026-12-23', state: 'partial' }
];

const meta = {
	title: 'Components/Habits/WeekDotRow',
	component: WeekDotRow,
	parameters: {
		layout: 'centered',
		docs: {
			description: {
				component:
					'The week as one line: seven dots, oldest first ending on today. Filled = every habit done that day, half = at least one completion, track = missed; today has a soft ring. Feed it `getWeekDots(habits, completions)`.'
			}
		}
	},
	tags: ['autodocs'],
	argTypes: {
		size: { control: 'inline-radio', options: ['sm', 'md'] }
	}
} satisfies Meta<typeof WeekDotRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
	args: { days }
};

export const Small: Story = {
	args: { days, size: 'sm' }
};

export const AllDone: Story = {
	args: { days: days.map((d) => ({ ...d, state: 'done' as const })) }
};

export const EmptyWeek: Story = {
	args: { days: days.map((d) => ({ ...d, state: 'missed' as const })) }
};

export const SpanishSummary: Story = {
	args: { days, summary: 'Últimos 7 días: 3 de 7 completos' }
};

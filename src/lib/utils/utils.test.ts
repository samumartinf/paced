import { describe, it, expect, vi } from 'vitest';
import { getLocalDateString } from './date-utils';
import {
	formatDueDate,
	toPocketBaseDate,
	getIcon,
	getLocalDateFromUTC,
	groupCompletionsByDay,
	getPriorityIcon,
	getPriorityColor,
	getSizeColor,
	getHabitColorFromString,
	getColor,
	getTextColorClass,
	getColorRGB
} from './utils';
import { HabitsColorOptions, TasksSizeOptions } from '$lib/types';
import type { TasksRecord as Task, HabitCompletionsRecord as HabitCompletion } from '$lib/types';
import { Activity, AlertTriangle } from '@lucide/svelte';
import { TasksPriorityOptions } from '$lib/types';

// Mock the messages module
vi.mock('$lib/paraglide/messages', () => ({
	task_due_today: () => 'Due today',
	task_due_tomorrow: () => 'Due tomorrow',
	task_due_days_ago: ({ days }: { days: number }) => `${days} days ago`,
	task_due_in_days: ({ days }: { days: number }) => `In ${days} days`
}));

describe('formatDueDate', () => {
	const mockTask: Task = {
		id: '1',
		title: 'Test Task',
		status: 'todo',
		priority: 'medium'
	} as Task;

	it('returns empty result for null/undefined dates', () => {
		expect(formatDueDate(null, mockTask)).toEqual({ text: '', isOverdue: false });
		expect(formatDueDate(undefined, mockTask)).toEqual({ text: '', isOverdue: false });
	});

	it('handles string dates by converting to Date', () => {
		const result = formatDueDate('2024-12-25', mockTask);
		expect(result.text).toBeTruthy();
	});

	it('identifies today correctly', () => {
		const today = new Date();
		const result = formatDueDate(today, mockTask);
		expect(result.text).toBe('Due today');
		expect(result.isOverdue).toBe(false);
	});

	it('identifies tomorrow correctly', () => {
		const tomorrow = new Date();
		tomorrow.setDate(tomorrow.getDate() + 1);
		const result = formatDueDate(tomorrow, mockTask);
		expect(result.text).toBe('Due tomorrow');
		expect(result.isOverdue).toBe(false);
	});

	it('identifies overdue tasks', () => {
		const yesterday = new Date();
		yesterday.setDate(yesterday.getDate() - 1);
		const result = formatDueDate(yesterday, mockTask);
		expect(result.text).toBe('1 days ago');
		expect(result.isOverdue).toBe(true);
	});

	it('does not mark done tasks as overdue', () => {
		const yesterday = new Date();
		yesterday.setDate(yesterday.getDate() - 1);
		const doneTask = { ...mockTask, status: 'done' } as Task;
		const result = formatDueDate(yesterday, doneTask);
		expect(result.isOverdue).toBe(false);
	});

	it('handles future dates within 7 days', () => {
		const futureDate = new Date();
		futureDate.setDate(futureDate.getDate() + 3);
		const result = formatDueDate(futureDate, mockTask);
		expect(result.text).toBe('In 3 days');
		expect(result.isOverdue).toBe(false);
	});
});

describe('toPocketBaseDate', () => {
	it('converts Date to PocketBase format', () => {
		const date = new Date('2024-12-25T10:30:00.000Z');
		const result = toPocketBaseDate(date);
		expect(result).toBe('2024-12-25 10:30:00.000Z');
	});

	it('uses current date when no date provided', () => {
		const result = toPocketBaseDate();
		expect(result).toMatch(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.\d{3}Z/);
	});
});

describe('getLocalDateFromUTC', () => {
	it('converts UTC date to local date string', () => {
		const utcString = '2024-12-25T10:30:00.000Z';
		const timezoneOffset = 300; // 5 hours in minutes
		const result = getLocalDateFromUTC(utcString, timezoneOffset);
		expect(result).toBe('2024-12-25');
	});

	it('handles zero timezone offset', () => {
		const utcString = '2024-12-25T10:30:00.000Z';
		const result = getLocalDateFromUTC(utcString, 0);
		expect(result).toBe('2024-12-25');
	});
});

describe('getLocalDateString', () => {
	it('returns date in YYYY-MM-DD format', () => {
		const result = getLocalDateString();
		expect(result).toMatch(/^\d{4}-\d{2}-\d{2}$/);
	});

	it('returns today date', () => {
		const result = getLocalDateString();
		const expected = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`;
		expect(result).toBe(expected);
	});
});

describe('groupCompletionsByDay', () => {
	it('groups completions by local date', () => {
		const completions: HabitCompletion[] = [
			{
				id: '1',
				completedAt: '2024-12-25T10:00:00.000Z',
				localDate: '2024-12-25',
				timezoneOffsetInMinutes: 0
			},
			{
				id: '2',
				completedAt: '2024-12-25T15:00:00.000Z',
				localDate: '2024-12-25',
				timezoneOffsetInMinutes: 0
			},
			{
				id: '3',
				completedAt: '2024-12-26T10:00:00.000Z',
				localDate: '2024-12-26',
				timezoneOffsetInMinutes: 0
			}
		] as HabitCompletion[];

		const result = groupCompletionsByDay(completions);
		
		expect(Object.keys(result)).toHaveLength(2);
		expect(result['2024-12-25']).toHaveLength(2);
		expect(result['2024-12-26']).toHaveLength(1);
	});

	it('handles empty completions array', () => {
		const result = groupCompletionsByDay([]);
		expect(result).toEqual({});
	});
});

describe('getIcon', () => {
	it('returns correct icon for valid icon name', () => {
		expect(getIcon('activity')).toBe(Activity);
		expect(getIcon('alert-triangle')).toBe(AlertTriangle);
	});

	it('returns default icon for invalid icon name', () => {
		expect(getIcon('invalid-icon')).toBe(Activity);
	});
});

describe('priority functions', () => {
	describe('getPriorityColor', () => {
		it('returns correct colors for each priority', () => {
			expect(getPriorityColor('urgent' as TasksPriorityOptions)).toBe('text-red-400');
			expect(getPriorityColor(TasksPriorityOptions.high)).toBe('text-orange-400');
			expect(getPriorityColor(TasksPriorityOptions.medium)).toBe('text-yellow-400');
			expect(getPriorityColor(TasksPriorityOptions.low)).toBe('');
		});

		it('returns default color for invalid priority', () => {
			expect(getPriorityColor('invalid' as any)).toBe('text-gray-400');
		});
	});
});

describe('size functions', () => {
	describe('getSizeColor', () => {
		it('returns correct colors for each size', () => {
			expect(getSizeColor(TasksSizeOptions.XS)).toBe('text-emerald-500');
			expect(getSizeColor(TasksSizeOptions.S)).toBe('text-lime-500');
			expect(getSizeColor(TasksSizeOptions.M)).toBe('text-yellow-500');
			expect(getSizeColor(TasksSizeOptions.L)).toBe('text-orange-500');
			expect(getSizeColor(TasksSizeOptions.XL)).toBe('text-red-500');
		});
	});
});

describe('color functions', () => {
	describe('getHabitColorFromString', () => {
		it('returns valid HabitsColorOptions for valid color strings', () => {
			expect(getHabitColorFromString('blue')).toBe(HabitsColorOptions.blue);
			expect(getHabitColorFromString('green')).toBe(HabitsColorOptions.green);
			expect(getHabitColorFromString('red')).toBe(HabitsColorOptions.red);
		});

		it('returns default blue for invalid color strings', () => {
			expect(getHabitColorFromString('invalid-color')).toBe(HabitsColorOptions.blue);
			expect(getHabitColorFromString('')).toBe(HabitsColorOptions.blue);
		});
	});

	describe('getColor', () => {
		it('returns correct CSS classes for colors', () => {
			expect(getColor(HabitsColorOptions.blue)).toBe('bg-blue-500');
			expect(getColor(HabitsColorOptions.green)).toBe('bg-green-500');
			expect(getColor(HabitsColorOptions.red)).toBe('bg-red-500');
		});
	});

	describe('getTextColorClass', () => {
		it('returns correct text color classes', () => {
			expect(getTextColorClass(HabitsColorOptions.blue)).toBe('text-blue-500');
			expect(getTextColorClass(HabitsColorOptions.green)).toBe('text-green-500');
			expect(getTextColorClass(HabitsColorOptions.red)).toBe('text-red-500');
		});
	});

	describe('getColorRGB', () => {
		it('returns correct RGB values', () => {
			expect(getColorRGB(HabitsColorOptions.blue)).toBe('rgb(59, 130, 246)');
			expect(getColorRGB(HabitsColorOptions.green)).toBe('rgb(34, 197, 94)');
			expect(getColorRGB(HabitsColorOptions.red)).toBe('rgb(239, 68, 68)');
		});

		it('returns default color for invalid input', () => {
			expect(getColorRGB('invalid' as any)).toBe('rgb(107, 114, 128)');
		});
	});
});
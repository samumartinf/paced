import type { HabitCompletionsRecord as HabitCompletion, IsoAutoDateString } from '$lib/types';
import * as m from '$lib/paraglide/messages';
import {
	AlertTriangle,
	Activity,
	Book,
	Calendar,
	Coffee,
	Heart,
	Moon,
	Music,
	Sun,
	Target,
	User,
	Zap,
	Check,
	CheckCircle,
	CheckSquare,
	CheckSquare2,
	ChevronsUp,
	Equal,
	ChevronDown,
	ChevronsDown,
	ChevronUp
} from '@lucide/svelte';
import { HabitsColorOptions, TasksSizeOptions } from '$lib/types';
import type { TasksRecord as Task } from '$lib/types';

export interface DueInfo {
	text: string;
	isOverdue: boolean;
}

// format date for taskslititem and kanban card
export function formatDueDate(date: Date | string | undefined | null, task: Task): DueInfo {
	if (!date) return { text: '', isOverdue: false };
	if (typeof date === 'string') {
		date = new Date(date);
	}

	const now = new Date();
	const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
	const tomorrow = new Date(today);
	tomorrow.setDate(tomorrow.getDate() + 1);
	const taskDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());

	const isOverdue = taskDate < today && task.status !== 'done' && task.status !== 'archived';

	if (taskDate.getTime() === today.getTime()) {
		return { text: m.task_due_today(), isOverdue: false };
	} else if (taskDate.getTime() === tomorrow.getTime()) {
		return { text: m.task_due_tomorrow(), isOverdue: false };
	} else if (isOverdue) {
		const diffTime = today.getTime() - taskDate.getTime();
		const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
		return { text: m.task_due_days_ago({ days: diffDays }), isOverdue: true };
	} else {
		// Future date
		const daysDiff = Math.floor((taskDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
		if (daysDiff <= 7) {
			return { text: m.task_due_in_days({ days: daysDiff }), isOverdue: false };
		}

		// Use formatted date for dates further out
		if (date.getFullYear() === today.getFullYear()) {
			return {
				text: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
				isOverdue: false
			};
		}
	}
	return { text: '', isOverdue: false };
}

// Pocketbase dates
export function toPocketBaseDate(date: Date = new Date()): IsoAutoDateString {
  return date.toISOString().replace('T', ' ') as IsoAutoDateString;
}

// Icon Helper
export const iconList = [
	'activity',
	'alert-triangle',
	'book',
	'calendar',
	'coffee',
	'heart',
	'moon',
	'music',
	'sun',
	'target',
	'user',
	'zap',
	'check',
	'check-circle',
	'check-square',
	'check-square-2'
] as const;

export function getIcon(icon: string) {
	switch (icon) {
		case 'activity':
			return Activity;
		case 'alert-triangle':
			return AlertTriangle;
		case 'book':
			return Book;
		case 'calendar':
			return Calendar;
		case 'coffee':
			return Coffee;
		case 'heart':
			return Heart;
		case 'moon':
			return Moon;
		case 'music':
			return Music;
		case 'sun':
			return Sun;
		case 'target':
			return Target;
		case 'user':
			return User;
		case 'zap':
			return Zap;
		case 'check':
			return Check;
		case 'check-circle':
			return CheckCircle;
		case 'check-square':
			return CheckSquare;
		case 'check-square-2':
			return CheckSquare2;
		default:
			return Activity;
	}
}
// Helper for consistent date handling
export function getLocalDateFromUTC(isoString: string, timezoneOffset: number): string {
	const date = new Date(isoString);
	// Adjust for the stored timezone offset
	const localDate = new Date(date.getTime() - timezoneOffset * 60000);
	return localDate.toISOString().split('T')[0]; // YYYY-MM-DD
}

// For grouping completions by day
export function groupCompletionsByDay(
	completions: HabitCompletion[]
): Record<string, HabitCompletion[]> {
	return completions.reduce(
		(groups, completion) => {
			const localDate = getLocalDateFromUTC(
				completion.completedAt,
				completion.timezoneOffsetInMinutes || 0
			);
			groups[localDate] = groups[localDate] || [];
			groups[localDate].push(completion);
			return groups;
		},
		{} as Record<string, HabitCompletion[]>
	);
}

// Priority
export function getPriorityIcon(priority: Task['priority']) {
		switch (priority) {
			case 'urgent':
				return ChevronsUp;
			case 'high':
				return ChevronUp;
			case 'medium':
				return Equal;
			case 'low':
				return ChevronDown;
			default:
				return ChevronsDown;
		}
	}

export function getPriorityColor(priority: Task['priority']) {
		switch (priority) {
			case 'urgent':
				return 'text-red-400';
			case 'high':
				return 'text-orange-400';
			case 'medium':
				return 'text-yellow-400';
			case 'low':
				return '';
			default:
				return 'text-gray-400';
		}
	}

// Sizes
export function getSizes(): Array<{ value: Task['size'] }> {
	return [{ value: TasksSizeOptions.XS }, { value: TasksSizeOptions.S }, { value: TasksSizeOptions.M }, { value: TasksSizeOptions.L }, { value: TasksSizeOptions.XL }];
}

export function getSizeColor(size: Task['size']) {
	switch (size) {
		case 'XS':
			return 'text-emerald-500';
		case 'S':
			return 'text-lime-500';
		case 'M':
			return 'text-yellow-500';
		case 'L':
			return 'text-orange-500';
		case 'XL':
			return 'text-red-500';
	}
}

export function mapRecordToArray<T, R extends Omit<T, K>, K extends keyof T>(
	record: Record<string, R>,
	recordKeyName: K
) {
	return Object.keys(record).map((key) => ({
		...record[key as keyof typeof record],
		[recordKeyName]: key
	})) as T[];
}

export function getHabitColorFromString(colorString: string): HabitsColorOptions {
	if (Object.values(HabitsColorOptions).includes(colorString as HabitsColorOptions)) {
		return colorString as HabitsColorOptions;
	}
	return HabitsColorOptions.blue;
}

export function getColor(color: HabitsColorOptions): string {
	const colorMap = {
		// Original colors
		[HabitsColorOptions.green]: `bg-green-500`,
		[HabitsColorOptions.purple]: `bg-purple-500`,
		[HabitsColorOptions.red]: `bg-red-500`,
		[HabitsColorOptions.orange]: `bg-orange-500`,
		[HabitsColorOptions.blue]: `bg-blue-500`,
		[HabitsColorOptions.teal]: `bg-teal-500`,
		[HabitsColorOptions.yellow]: `bg-yellow-500`,
		[HabitsColorOptions.pink]: `bg-pink-500`,
		[HabitsColorOptions.indigo]: `bg-indigo-500`,
		[HabitsColorOptions.cyan]: `bg-cyan-500`,

		// Additional colors
		[HabitsColorOptions.amber]: `bg-amber-500`,
		[HabitsColorOptions.lime]: `bg-lime-500`,
		[HabitsColorOptions.emerald]: `bg-emerald-500`,
		[HabitsColorOptions.sky]: `bg-sky-500`,
		[HabitsColorOptions.violet]: `bg-violet-500`,
		[HabitsColorOptions.fuchsia]: `bg-fuchsia-500`,
		[HabitsColorOptions.rose]: `bg-rose-500`,
		[HabitsColorOptions.slate]: `bg-slate-400`,
		[HabitsColorOptions.gray]: `bg-gray-400`,
		[HabitsColorOptions.stone]: `bg-stone-400`,
		[HabitsColorOptions.neutral]: `bg-neutral-400`
	};

	return colorMap[color];
}

export function getTextColorClass(color: HabitsColorOptions): string {
	const colorMap = {
		// Original colors
		[HabitsColorOptions.green]: `text-green-500`,
		[HabitsColorOptions.purple]: `text-purple-500`,
		[HabitsColorOptions.red]: `text-red-500`,
		[HabitsColorOptions.orange]: `text-orange-500`,
		[HabitsColorOptions.blue]: `text-blue-500`,
		[HabitsColorOptions.teal]: `text-teal-500`,
		[HabitsColorOptions.yellow]: `text-yellow-500`,
		[HabitsColorOptions.pink]: `text-pink-500`,
		[HabitsColorOptions.indigo]: `text-indigo-500`,
		[HabitsColorOptions.cyan]: `text-cyan-500`,

		// Additional colors
		[HabitsColorOptions.amber]: `text-amber-500`,
		[HabitsColorOptions.lime]: `text-lime-500`,
		[HabitsColorOptions.emerald]: `text-emerald-500`,
		[HabitsColorOptions.sky]: `text-sky-500`,
		[HabitsColorOptions.violet]: `text-violet-500`,
		[HabitsColorOptions.fuchsia]: `text-fuchsia-500`,
		[HabitsColorOptions.rose]: `text-rose-500`,
		[HabitsColorOptions.slate]: `text-slate-400`,
		[HabitsColorOptions.gray]: `text-gray-400`,
		[HabitsColorOptions.stone]: `text-stone-400`,
		[HabitsColorOptions.neutral]: `text-neutral-400`
	};

	return colorMap[color];
}

export function getColorWithBrightness(color: HabitsColorOptions, brightness: number): string {
	const colorMap = {
		// Original colors
		[HabitsColorOptions.green]: `bg-green-${brightness}00`,
		[HabitsColorOptions.purple]: `bg-purple-${brightness}00`,
		[HabitsColorOptions.red]: `bg-red-${brightness}00`,
		[HabitsColorOptions.orange]: `bg-orange-${brightness}00`,
		[HabitsColorOptions.blue]: `bg-blue-${brightness}00`,
		[HabitsColorOptions.teal]: `bg-teal-${brightness}00`,
		[HabitsColorOptions.yellow]: `bg-yellow-${brightness}00`,
		[HabitsColorOptions.pink]: `bg-pink-${brightness}00`,
		[HabitsColorOptions.indigo]: `bg-indigo-${brightness}00`,
		[HabitsColorOptions.cyan]: `bg-cyan-${brightness}00`,

		// Additional colors
		[HabitsColorOptions.amber]: `bg-amber-${brightness}00`,
		[HabitsColorOptions.lime]: `bg-lime-${brightness}00`,
		[HabitsColorOptions.emerald]: `bg-emerald-${brightness}00`,
		[HabitsColorOptions.sky]: `bg-sky-${brightness}00`,
		[HabitsColorOptions.violet]: `bg-violet-${brightness}00`,
		[HabitsColorOptions.fuchsia]: `bg-fuchsia-${brightness}00`,
		[HabitsColorOptions.rose]: `bg-rose-${brightness}00`,
		[HabitsColorOptions.slate]: `bg-slate-${brightness}00`,
		[HabitsColorOptions.gray]: `bg-gray-${brightness}00`,
		[HabitsColorOptions.stone]: `bg-stone-${brightness}00`,
		[HabitsColorOptions.neutral]: `bg-neutral-${brightness}00`
	};

	return colorMap[color];
}

/**
 * Returns a Tailwind CSS class for a color with specified alpha transparency
 *
 * @param color - The base color type to use
 * @param alpha - The alpha transparency value (0-100)
 * @returns A Tailwind CSS class string with the color and alpha value
 */
export function getColorWithAlpha(color: HabitsColorOptions, alpha: number): string {
	const colorMap = {
		// Original colors
		[HabitsColorOptions.green]: `bg-green-500/${alpha}`,
		[HabitsColorOptions.purple]: `bg-purple-500/${alpha}`,
		[HabitsColorOptions.red]: `bg-red-500/${alpha}`,
		[HabitsColorOptions.orange]: `bg-orange-500/${alpha}`,
		[HabitsColorOptions.blue]: `bg-blue-500/${alpha}`,
		[HabitsColorOptions.teal]: `bg-teal-500/${alpha}`,
		[HabitsColorOptions.yellow]: `bg-yellow-500/${alpha}`,
		[HabitsColorOptions.pink]: `bg-pink-500/${alpha}`,
		[HabitsColorOptions.indigo]: `bg-indigo-500/${alpha}`,
		[HabitsColorOptions.cyan]: `bg-cyan-500/${alpha}`,

		// Additional colors
		[HabitsColorOptions.amber]: `bg-amber-500/${alpha}`,
		[HabitsColorOptions.lime]: `bg-lime-500/${alpha}`,
		[HabitsColorOptions.emerald]: `bg-emerald-500/${alpha}`,
		[HabitsColorOptions.sky]: `bg-sky-500/${alpha}`,
		[HabitsColorOptions.violet]: `bg-violet-500/${alpha}`,
		[HabitsColorOptions.fuchsia]: `bg-fuchsia-500/${alpha}`,
		[HabitsColorOptions.rose]: `bg-rose-500/${alpha}`,
		[HabitsColorOptions.slate]: `bg-slate-400/${alpha}`,
		[HabitsColorOptions.gray]: `bg-gray-400/${alpha}`,
		[HabitsColorOptions.stone]: `bg-stone-400/${alpha}`,
		[HabitsColorOptions.neutral]: `bg-neutral-400/${alpha}`
	};

	return colorMap[color];
}

export function getColorRGB(color: HabitsColorOptions): string {
	const colorMap = {
		[HabitsColorOptions.green]: `rgb(34, 197, 94)`,
		[HabitsColorOptions.purple]: `rgb(168, 85, 247)`,
		[HabitsColorOptions.red]: `rgb(239, 68, 68)`,
		[HabitsColorOptions.orange]: `rgb(255, 165, 0)`,
		[HabitsColorOptions.blue]: `rgb(59, 130, 246)`,
		[HabitsColorOptions.teal]: `rgb(20, 138, 178)`,
		[HabitsColorOptions.yellow]: `rgb(255, 215, 0)`,
		[HabitsColorOptions.pink]: `rgb(244, 114, 182)`,
		[HabitsColorOptions.indigo]: `rgb(99, 102, 241)`,
		[HabitsColorOptions.cyan]: `rgb(59, 130, 246)`,
		[HabitsColorOptions.amber]: `rgb(255, 193, 7)`,
		[HabitsColorOptions.lime]: `rgb(163, 230, 53)`,
		[HabitsColorOptions.emerald]: `rgb(34, 197, 94)`,
		[HabitsColorOptions.sky]: `rgb(59, 130, 246)`,
		[HabitsColorOptions.violet]: `rgb(168, 85, 247)`,
		[HabitsColorOptions.fuchsia]: `rgb(244, 114, 182)`,
		[HabitsColorOptions.rose]: `rgb(244, 114, 182)`,
		[HabitsColorOptions.slate]: `rgb(100, 116, 139)`,
		[HabitsColorOptions.gray]: `rgb(107, 114, 128)`,
		[HabitsColorOptions.stone]: `rgb(107, 114, 128)`,
		[HabitsColorOptions.neutral]: `rgb(107, 114, 128)`
	};

	return colorMap[color] ?? `rgb(107, 114, 128)`;
}

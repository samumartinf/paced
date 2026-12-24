/**
 * Habit colour palette → `rgb(...)` strings.
 *
 * Kept out of `utils.ts` on purpose: that module imports the Lucide icon set and
 * the i18n messages, so anything that only needs a colour (the widget snapshot,
 * unit tests in Node) stays light by importing this file instead.
 */
import { HabitsColorOptions } from '$lib/types';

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

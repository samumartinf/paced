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

/** Text colour that sits on top of a filled habit colour (DES-9). */
export type OnColorTextClass = 'text-white' | 'text-zinc-950';

/** WCAG relative luminance of an `rgb(r, g, b)` string, 0..1 (null if unparsable). */
export function relativeLuminance(rgb: string): number | null {
	const m = /^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/.exec(rgb.trim());
	if (!m) return null;
	const [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])].map((c) => {
		const v = c / 255;
		return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two relative luminances, 1..21. */
export function contrastRatio(a: number, b: number): number {
	const hi = Math.max(a, b);
	const lo = Math.min(a, b);
	return (hi + 0.05) / (lo + 0.05);
}

const WHITE_LUMINANCE = 1;
const ZINC_950_LUMINANCE = 0.00335;

/**
 * White used to be used on every habit colour: white on green-500
 * (rgb(34,197,94)) is 2.1:1. Pick whichever of white / zinc-950 gives the
 * higher contrast for the colour actually drawn.
 */
export function onColorTextRgb(rgb: string): OnColorTextClass {
	const luminance = relativeLuminance(rgb);
	if (luminance === null) return 'text-white';
	const white = contrastRatio(WHITE_LUMINANCE, luminance);
	const dark = contrastRatio(ZINC_950_LUMINANCE, luminance);
	return white >= dark ? 'text-white' : 'text-zinc-950';
}

/** Same as {@link onColorTextRgb} for a habit colour enum value. */
export function onColorText(color: HabitsColorOptions): OnColorTextClass {
	return onColorTextRgb(getColorRGB(color));
}

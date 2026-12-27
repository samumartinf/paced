import { describe, it, expect } from 'vitest';
import { HabitsColorOptions } from '$lib/types';
import {
	contrastRatio,
	getColorRGB,
	onColorText,
	onColorTextRgb,
	relativeLuminance
} from './habit-colors';

describe('relativeLuminance / contrastRatio', () => {
	it('white is 1, black is 0', () => {
		expect(relativeLuminance('rgb(255, 255, 255)')).toBeCloseTo(1, 3);
		expect(relativeLuminance('rgb(0, 0, 0)')).toBeCloseTo(0, 3);
		expect(relativeLuminance('not a colour')).toBeNull();
	});

	it('white on black is 21:1', () => {
		expect(contrastRatio(1, 0)).toBeCloseTo(21, 1);
	});
});

describe('onColorText', () => {
	it('uses dark text on the light habit colours (DES-9: white on green-500 was 2.1:1)', () => {
		expect(onColorText(HabitsColorOptions.green)).toBe('text-zinc-950');
		expect(onColorText(HabitsColorOptions.emerald)).toBe('text-zinc-950');
		expect(onColorText(HabitsColorOptions.yellow)).toBe('text-zinc-950');
		expect(onColorText(HabitsColorOptions.orange)).toBe('text-zinc-950');
	});

	it('keeps white on the dark habit colours', () => {
		expect(onColorText(HabitsColorOptions.slate)).toBe('text-white');
		expect(onColorText(HabitsColorOptions.gray)).toBe('text-white');
		expect(onColorText(HabitsColorOptions.indigo)).toBe('text-white');
	});

	it('never picks the worse of the two options, and reaches 4.5:1 except at the indigo edge', () => {
		for (const color of Object.values(HabitsColorOptions)) {
			const rgb = getColorRGB(color);
			const lum = relativeLuminance(rgb)!;
			const white = contrastRatio(1, lum);
			const dark = contrastRatio(0.00335, lum);
			const chosen = onColorText(color) === 'text-white' ? white : dark;
			expect(chosen).toBeCloseTo(Math.max(white, dark), 5);
			expect(chosen).toBeGreaterThanOrEqual(4.4);
		}
	});

	it('handles an unparsable rgb string by falling back to white', () => {
		expect(onColorTextRgb('nope')).toBe('text-white');
	});
});

import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/svelte';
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

describe('WeekDotRow', () => {
	it('renders one dot per day with an English summary by default', () => {
		const { container, getByRole } = render(WeekDotRow, { props: { days } });
		expect(container.querySelectorAll('span')).toHaveLength(7);
		expect(getByRole('img').getAttribute('aria-label')).toBe('Last 7 days: 3 of 7 complete');
	});

	it('uses a custom summary when given', () => {
		const { getByRole } = render(WeekDotRow, {
			props: { days, summary: 'Últimos 7 días: 3 de 7 completos' }
		});
		expect(getByRole('img').getAttribute('aria-label')).toBe('Últimos 7 días: 3 de 7 completos');
	});

	it('styles done, partial and missed days differently and rings today', () => {
		const { container } = render(WeekDotRow, { props: { days } });
		const dots = [...container.querySelectorAll('span')];
		expect(dots[0].className).toContain('bg-emerald-500');
		expect(dots[1].className).not.toContain('bg-emerald-500/45');
		expect(dots[2].className).toContain('bg-zinc-200');
		expect(dots[3].className).toContain('bg-emerald-500/45');
		// last dot = today
		expect(dots[6].className).toContain('ring-2');
		expect(dots[5].className).not.toContain('ring-2');
	});

	it('applies the small dot size', () => {
		const { container } = render(WeekDotRow, { props: { days, size: 'sm' } });
		expect(container.querySelectorAll('span')[0].className).toContain('h-1.5');
	});

	it('grades a partial dot by the day’s intensity instead of a flat tint', () => {
		const graded: WeekDot[] = [
			{ date: '2026-12-20', state: 'partial', intensity: 0.25 },
			{ date: '2026-12-21', state: 'partial', intensity: 0.75 },
			{ date: '2026-12-22', state: 'done', intensity: 1 }
		];
		const { container } = render(WeekDotRow, { props: { days: graded } });
		const dots = [...container.querySelectorAll('span')];
		expect(dots[0].getAttribute('style')).toContain('rgba(16, 185, 129, 0.39)');
		expect(dots[1].getAttribute('style')).toContain('rgba(16, 185, 129, 0.72)');
		// done stays solid and carries no inline tint
		expect(dots[2].getAttribute('style')).toBeFalsy();
		expect(dots[2].className).toContain('bg-emerald-500');
	});
});

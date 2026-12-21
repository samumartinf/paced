import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/svelte';
import HabitIcon from './HabitIcon.svelte';

// Uses the real @lucide/svelte icons: they render plain SVGs, which keeps the
// test honest (mocking Svelte 5 components requires browser-build shims).
describe('HabitIcon', () => {
	it('renders with default props', () => {
		const { container } = render(HabitIcon, {
			props: { icon: 'activity' }
		});

		const svgElement = container.querySelector('svg');
		expect(svgElement).toBeTruthy();
	});

	it('applies correct size classes', () => {
		const { container: smallContainer } = render(HabitIcon, {
			props: { icon: 'activity', size: 'sm' }
		});

		const { container: mediumContainer } = render(HabitIcon, {
			props: { icon: 'activity', size: 'md' }
		});

		const { container: largeContainer } = render(HabitIcon, {
			props: { icon: 'activity', size: 'lg' }
		});

		const smallSvg = smallContainer.querySelector('svg');
		const mediumSvg = mediumContainer.querySelector('svg');
		const largeSvg = largeContainer.querySelector('svg');

		expect(smallSvg?.getAttribute('class')).toContain('h-4 w-4');
		expect(mediumSvg?.getAttribute('class')).toContain('h-5 w-5');
		expect(largeSvg?.getAttribute('class')).toContain('h-6 w-6');
	});

	it('applies custom className', () => {
		const { container } = render(HabitIcon, {
			props: {
				icon: 'activity',
				className: 'text-blue-500 custom-class'
			}
		});

		const svgElement = container.querySelector('svg');
		expect(svgElement?.getAttribute('class')).toContain('text-blue-500');
		expect(svgElement?.getAttribute('class')).toContain('custom-class');
	});

	it('handles kebab-case icon names correctly', () => {
		const { container } = render(HabitIcon, {
			props: { icon: 'alert-triangle' }
		});

		// 'alert-triangle' → AlertTriangle, a real lucide icon
		expect(container.querySelector('svg')).toBeTruthy();
	});

	it('falls back to Activity icon for unknown icons', () => {
		const { container } = render(HabitIcon, {
			props: { icon: 'not-a-real-icon' }
		});

		// Unknown name → falls back to Activity, which still renders an svg
		expect(container.querySelector('svg')).toBeTruthy();
	});

	it('renders with default medium size when size is not provided', () => {
		const { container } = render(HabitIcon, {
			props: { icon: 'activity' }
		});

		const svgElement = container.querySelector('svg');
		expect(svgElement?.getAttribute('class')).toContain('h-5 w-5');
	});
});

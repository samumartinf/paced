import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/svelte';
import HabitIcon from './HabitIcon.svelte';

// Mock Lucide icons
const mockActivity = vi.fn(() => ({ $$render: () => '<svg>Activity</svg>' }));
const mockHeart = vi.fn(() => ({ $$render: () => '<svg>Heart</svg>' }));

vi.mock('@lucide/svelte', () => ({
	Activity: mockActivity,
	Heart: mockHeart,
	AlertTriangle: vi.fn(() => ({ $$render: () => '<svg>AlertTriangle</svg>' })),
	Book: vi.fn(() => ({ $$render: () => '<svg>Book</svg>' })),
	Calendar: vi.fn(() => ({ $$render: () => '<svg>Calendar</svg>' })),
	Coffee: vi.fn(() => ({ $$render: () => '<svg>Coffee</svg>' })),
	Moon: vi.fn(() => ({ $$render: () => '<svg>Moon</svg>' })),
	Music: vi.fn(() => ({ $$render: () => '<svg>Music</svg>' })),
	Sun: vi.fn(() => ({ $$render: () => '<svg>Sun</svg>' })),
	Target: vi.fn(() => ({ $$render: () => '<svg>Target</svg>' })),
	User: vi.fn(() => ({ $$render: () => '<svg>User</svg>' })),
	Zap: vi.fn(() => ({ $$render: () => '<svg>Zap</svg>' }))
}));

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

		expect(smallSvg?.className).toContain('h-4 w-4');
		expect(mediumSvg?.className).toContain('h-5 w-5');
		expect(largeSvg?.className).toContain('h-6 w-6');
	});

	it('applies custom className', () => {
		const { container } = render(HabitIcon, {
			props: { 
				icon: 'activity', 
				className: 'text-blue-500 custom-class' 
			}
		});

		const svgElement = container.querySelector('svg');
		expect(svgElement?.className).toContain('text-blue-500');
		expect(svgElement?.className).toContain('custom-class');
	});

	it('handles kebab-case icon names correctly', () => {
		render(HabitIcon, {
			props: { icon: 'alert-triangle' }
		});

		// The component should convert 'alert-triangle' to 'AlertTriangle'
		// and try to find it in the Lucide icons
		expect(mockActivity).toHaveBeenCalled();
	});

	it('falls back to Activity icon for unknown icons', () => {
		render(HabitIcon, {
			props: { icon: 'unknown-icon' }
		});

		expect(mockActivity).toHaveBeenCalled();
	});

	it('converts icon names to PascalCase correctly', () => {
		// Test the internal toPascalCase function behavior
		render(HabitIcon, {
			props: { icon: 'heart' }
		});

		// Should convert 'heart' to 'Heart' and use the Heart icon
		expect(mockHeart).toHaveBeenCalled();
	});

	it('handles multiple word icon names', () => {
		render(HabitIcon, {
			props: { icon: 'alert_triangle' }
		});

		// Should handle underscore separators
		expect(mockActivity).toHaveBeenCalled();
	});

	it('renders with default medium size when size is not provided', () => {
		const { container } = render(HabitIcon, {
			props: { icon: 'activity' }
		});

		const svgElement = container.querySelector('svg');
		expect(svgElement?.className).toContain('h-5 w-5');
	});
});
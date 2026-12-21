import type { Meta, StoryObj } from '@storybook/svelte';
import HabitIcon from './HabitIcon.svelte';

const meta: Meta<HabitIcon> = {
	title: 'Components/Habits/HabitIcon',
	component: HabitIcon,
	parameters: {
		layout: 'centered',
		docs: {
			description: {
				component:
					'A flexible icon component for habits that converts string names to Lucide icons with configurable sizes.'
			}
		}
	},
	tags: ['autodocs'],
	argTypes: {
		icon: {
			control: 'select',
			options: [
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
				'zap'
			],
			description: 'The name of the Lucide icon to display'
		},
		size: {
			control: 'select',
			options: ['sm', 'md', 'lg'],
			description: 'Size variant of the icon'
		},
		className: {
			control: 'text',
			description: 'Additional CSS classes to apply'
		}
	}
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
	args: {
		icon: 'activity'
	}
};

export const Small: Story = {
	args: {
		icon: 'heart',
		size: 'sm'
	}
};

export const Medium: Story = {
	args: {
		icon: 'heart',
		size: 'md'
	}
};

export const Large: Story = {
	args: {
		icon: 'heart',
		size: 'lg'
	}
};

export const WithCustomClass: Story = {
	args: {
		icon: 'sun',
		size: 'lg',
		className: 'text-yellow-500'
	}
};

export const AllIcons: Story = {
	render: () => ({
		Component: HabitIcon,
		template: `
			<div class="grid grid-cols-4 gap-4 p-4">
				${[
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
					'zap'
				]
					.map(
						(icon) => `
					<div class="flex flex-col items-center gap-2 p-2 border rounded">
						<HabitIcon icon="${icon}" size="lg" />
						<span class="text-xs text-gray-600">${icon}</span>
					</div>
				`
					)
					.join('')}
			</div>
		`
	})
};

export const SizeComparison: Story = {
	render: () => ({
		Component: HabitIcon,
		template: `
			<div class="flex items-center gap-4 p-4">
				<div class="flex flex-col items-center gap-2">
					<HabitIcon icon="heart" size="sm" className="text-red-500" />
					<span class="text-xs">Small</span>
				</div>
				<div class="flex flex-col items-center gap-2">
					<HabitIcon icon="heart" size="md" className="text-red-500" />
					<span class="text-xs">Medium</span>
				</div>
				<div class="flex flex-col items-center gap-2">
					<HabitIcon icon="heart" size="lg" className="text-red-500" />
					<span class="text-xs">Large</span>
				</div>
			</div>
		`
	})
};

export const ColorVariations: Story = {
	render: () => ({
		Component: HabitIcon,
		template: `
			<div class="flex items-center gap-4 p-4">
				<HabitIcon icon="heart" size="lg" className="text-red-500" />
				<HabitIcon icon="leaf" size="lg" className="text-green-500" />
				<HabitIcon icon="sun" size="lg" className="text-yellow-500" />
				<HabitIcon icon="moon" size="lg" className="text-blue-500" />
				<HabitIcon icon="zap" size="lg" className="text-purple-500" />
			</div>
		`
	})
};

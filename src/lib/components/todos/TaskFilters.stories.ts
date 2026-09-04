import type { Meta, StoryObj } from '@storybook/svelte';
import TaskFilters from './TaskFilters.svelte';
import type { ProjectsRecord as Project } from '$lib/types';
import { TasksPriorityOptions, TasksSizeOptions } from '$lib/types';

const meta: Meta<TaskFilters> = {
	title: 'Components/Todos/TaskFilters',
	component: TaskFilters,
	parameters: {
		layout: 'centered',
		docs: {
			description: {
				component:
					'Filter component for tasks that allows filtering by project, priority, and size with clear all functionality.'
			}
		}
	},
	tags: ['autodocs']
};

export default meta;
type Story = StoryObj<typeof meta>;

const mockProjects: Project[] = [
	{
		id: '1',
		name: 'Personal Website',
		description: 'My portfolio site',
		color: 'blue',
		status: 'active',
		userId: 'user1',
		createdAt: '2024-12-25 10:00:00.000Z',
		updatedAt: '2024-12-25 10:00:00.000Z'
	},
	{
		id: '2',
		name: 'Mobile App',
		description: 'React Native app',
		color: 'green',
		status: 'active',
		userId: 'user1',
		createdAt: '2024-12-25 10:00:00.000Z',
		updatedAt: '2024-12-25 10:00:00.000Z'
	},
	{
		id: '3',
		name: 'API Development',
		description: 'REST API backend',
		color: 'purple',
		status: 'active',
		userId: 'user1',
		createdAt: '2024-12-25 10:00:00.000Z',
		updatedAt: '2024-12-25 10:00:00.000Z'
	}
];

export const Default: Story = {
	args: {
		projects: mockProjects,
		onFilterChange: () => console.log('Filter changed'),
		onClearAllFilters: () => console.log('Filters cleared'),
		onCreateProject: () => console.log('Create project'),
		onEditProject: (project) => console.log('Edit project:', project)
	}
};

export const WithSelectedFilters: Story = {
	args: {
		projects: mockProjects,
		selectedProjectId: '1',
		selectedPriority: TasksPriorityOptions.high,
		selectedSize: TasksSizeOptions.L,
		onFilterChange: () => console.log('Filter changed'),
		onClearAllFilters: () => console.log('Filters cleared'),
		onCreateProject: () => console.log('Create project'),
		onEditProject: (project) => console.log('Edit project:', project)
	}
};

export const NoProjects: Story = {
	args: {
		projects: [],
		onFilterChange: () => console.log('Filter changed'),
		onClearAllFilters: () => console.log('Filters cleared'),
		onCreateProject: () => console.log('Create project')
	}
};

export const WithoutCreateProject: Story = {
	args: {
		projects: mockProjects,
		onFilterChange: () => console.log('Filter changed'),
		onClearAllFilters: () => console.log('Filters cleared')
		// No onCreateProject - button should not appear
	}
};

export const WithoutEditProject: Story = {
	args: {
		projects: mockProjects,
		onFilterChange: () => console.log('Filter changed'),
		onClearAllFilters: () => console.log('Filters cleared'),
		onCreateProject: () => console.log('Create project')
		// No onEditProject - edit buttons should not appear
	}
};

export const ManyProjects: Story = {
	args: {
		projects: [
			...mockProjects,
			{
				id: '4',
				name: 'E-commerce Site',
				color: 'red',
				status: 'active',
				userId: 'user1',
				createdAt: '2024-12-25 10:00:00.000Z',
				updatedAt: '2024-12-25 10:00:00.000Z'
			},
			{
				id: '5',
				name: 'Data Analytics Dashboard',
				color: 'yellow',
				status: 'active',
				userId: 'user1',
				createdAt: '2024-12-25 10:00:00.000Z',
				updatedAt: '2024-12-25 10:00:00.000Z'
			},
			{
				id: '6',
				name: 'Machine Learning Model',
				color: 'indigo',
				status: 'active',
				userId: 'user1',
				createdAt: '2024-12-25 10:00:00.000Z',
				updatedAt: '2024-12-25 10:00:00.000Z'
			}
		] as Project[],
		onFilterChange: () => console.log('Filter changed'),
		onClearAllFilters: () => console.log('Filters cleared'),
		onCreateProject: () => console.log('Create project'),
		onEditProject: (project) => console.log('Edit project:', project)
	}
};

// Interactive story to test filter interactions
export const Interactive: Story = {
	render: () => ({
		Component: TaskFilters,
		template: `
			<div class="w-96 p-4">
				<TaskFilters 
					{projects}
					bind:selectedProjectId
					bind:selectedPriority
					bind:selectedSize
					onFilterChange={() => console.log('Filters:', { selectedProjectId, selectedPriority, selectedSize })}
					onClearAllFilters={() => {
						selectedProjectId = undefined;
						selectedPriority = undefined;
						selectedSize = undefined;
						console.log('Filters cleared');
					}}
					onCreateProject={() => console.log('Create new project')}
					onEditProject={(project) => console.log('Edit project:', project)}
				/>
				
				<div class="mt-4 text-sm space-y-1">
					<div>Project: {selectedProjectId ? projects.find(p => p.id === selectedProjectId)?.name : 'All'}</div>
					<div>Priority: {selectedPriority || 'All'}</div>
					<div>Size: {selectedSize || 'All'}</div>
				</div>
			</div>
		`,
		props: {
			projects: mockProjects,
			selectedProjectId: undefined,
			selectedPriority: undefined,
			selectedSize: undefined
		}
	})
};

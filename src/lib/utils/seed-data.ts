import { pb } from '$lib/pocketbase';
import * as m from '$lib/paraglide/messages';

/**
 * Seeds sample tasks, habits, and a project for new users.
 * Checks if the user already has data to avoid polluting existing accounts.
 */
export async function seedOnboardingData(userId: string): Promise<void> {
	try {
		// Check if user already has tasks or habits — skip seeding if so
		const [existingTasks, existingHabits] = await Promise.all([
			pb.collection('tasks').getList(1, 1, { filter: `userId = "${userId}"` }),
			pb.collection('habits').getList(1, 1, { filter: `userId = "${userId}"` })
		]);

		if (existingTasks.totalItems > 0 || existingHabits.totalItems > 0) {
			console.log('User already has data, skipping seed');
			return;
		}

		// Create sample project
		const project = await pb.collection('projects').create({
			name: m.seed_project_name(),
			description: m.seed_project_description(),
			color: '#3b82f6',
			status: 'active',
			userId
		});

		// Create sample tasks
		const taskDefs = [
			{
				title: m.seed_task_explore_board(),
				description: m.seed_task_explore_board_desc(),
				priority: 'medium',
				size: 'S',
				status: 'todo'
			},
			{
				title: m.seed_task_create_first(),
				description: m.seed_task_create_first_desc(),
				priority: 'low',
				size: 'XS',
				status: 'todo'
			},
			{
				title: m.seed_task_check_habits(),
				description: m.seed_task_check_habits_desc(),
				priority: 'medium',
				size: 'S',
				status: 'in-progress'
			},
			{
				title: m.seed_task_set_due_date(),
				description: m.seed_task_set_due_date_desc(),
				priority: 'low',
				size: 'XS',
				status: 'todo'
			}
		];

		await Promise.all(
			taskDefs.map((task) =>
				pb.collection('tasks').create({
					...task,
					projectId: project.id,
					userId
				})
			)
		);

		// Create sample habits
		const habitDefs = [
			{
				name: m.seed_habit_exercise(),
				description: m.seed_habit_exercise_desc(),
				icon: 'dumbbell',
				color: 'green',
				dailyCompletionGoal: 1,
				weeklyCompletionGoal: 5
			},
			{
				name: m.seed_habit_read(),
				description: m.seed_habit_read_desc(),
				icon: 'book-open',
				color: 'blue',
				dailyCompletionGoal: 1,
				weeklyCompletionGoal: 7
			},
			{
				name: m.seed_habit_water(),
				description: m.seed_habit_water_desc(),
				icon: 'droplets',
				color: 'cyan',
				dailyCompletionGoal: 8
			}
		];

		await Promise.all(
			habitDefs.map((habit) =>
				pb.collection('habits').create({
					...habit,
					userId
				})
			)
		);

		console.log('Onboarding seed data created successfully');
	} catch (error) {
		console.error('Failed to seed onboarding data:', error);
	}
}

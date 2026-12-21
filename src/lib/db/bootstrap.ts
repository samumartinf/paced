import { db } from '$lib/db/schema';
import { pb } from '$lib/pocketbase';
import { pbToHabit, pbToTask, pbToProject, pbToCompletion } from '$lib/db/mappers';

export async function bootstrap(): Promise<void> {
	const user = pb.authStore.record;
	const userId = user?.id;

	const meta = await db.syncMeta.get('lastUserId');
	const lastUserId = meta?.value;
	if (lastUserId && userId && lastUserId !== userId) {
		await db.delete();
		await db.open();
	}

	// Record the owner of the local DB on every bootstrap (not only on
	// logout) so a session swapped without an explicit logout — e.g. token
	// expiry followed by a different login — still triggers the wipe above.
	if (userId) {
		await db.syncMeta.put({ key: 'lastUserId', value: userId });
	}

	const bootstrapKey = userId ? `bootstrapped:${userId}` : 'bootstrapped';

	const bootstrapped = await db.syncMeta.get(bootstrapKey);
	if (bootstrapped) return;

	try {
		const [habits, tasks, projects, completions] = await Promise.all([
			pb.collection('habits').getFullList({ requestKey: 'bootstrap_habits' }),
			pb.collection('tasks').getFullList({ requestKey: 'bootstrap_tasks' }),
			pb.collection('projects').getFullList({ requestKey: 'bootstrap_projects' }),
			pb.collection('habit_completions').getFullList({ requestKey: 'bootstrap_completions' })
		]);

		await Promise.all([
			db.habits.bulkAdd(habits.map((h) => pbToHabit(h as Record<string, unknown>))),
			db.tasks.bulkAdd(tasks.map((t) => pbToTask(t as Record<string, unknown>))),
			db.projects.bulkAdd(projects.map((p) => pbToProject(p as Record<string, unknown>))),
			db.habitCompletions.bulkAdd(
				completions.map((c) => pbToCompletion(c as Record<string, unknown>))
			)
		]);

		await db.syncMeta.put({ key: bootstrapKey, value: 'true' });
	} catch (error) {
		console.warn('Bootstrap: PocketBase unreachable, will sync later', error);
	}
}

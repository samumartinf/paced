import { pb } from '$lib/pocketbase';
import { db } from '$lib/db/schema';
import { pbToHabit, pbToTask, pbToProject, pbToCompletion } from '$lib/db/mappers';
import { shouldApplyRemote } from '$lib/db/lww';

type TableName = 'habits' | 'tasks' | 'projects' | 'habit_completions';

const COLLECTIONS: TableName[] = ['habits', 'tasks', 'projects', 'habit_completions'];
const unsubscribes: (() => void)[] = [];
let active = false;

function getDexieTable(table: TableName) {
	switch (table) {
		case 'habits':
			return db.habits;
		case 'tasks':
			return db.tasks;
		case 'projects':
			return db.projects;
		case 'habit_completions':
			return db.habitCompletions;
	}
}

function mapRecord(table: TableName, record: Record<string, unknown>): Record<string, unknown> {
	switch (table) {
		case 'habits':
			return pbToHabit(record) as unknown as Record<string, unknown>;
		case 'tasks':
			return pbToTask(record) as unknown as Record<string, unknown>;
		case 'projects':
			return pbToProject(record) as unknown as Record<string, unknown>;
		case 'habit_completions':
			return pbToCompletion(record) as unknown as Record<string, unknown>;
	}
}

export async function startRTBridge(): Promise<void> {
	// Idempotent: repeated calls (initAuth + onChange) would otherwise stack
	// duplicate realtime subscriptions for every collection.
	if (active) return;
	active = true;
	const unsubs = await Promise.all(
		COLLECTIONS.map((collection) =>
			pb.collection(collection).subscribe('*', async (event) => {
				const record = event.record as Record<string, unknown>;
				const dexieTable = getDexieTable(collection);

				switch (event.action) {
					case 'create':
					case 'update': {
						const mapped = mapRecord(collection, record);
						const existing = await (dexieTable as any).get(record.id as string);
						if (shouldApplyRemote(existing, mapped)) {
							await (dexieTable as any).put(mapped);
						}
						break;
					}
					case 'delete':
						await dexieTable.delete(record.id as string);
						break;
				}
			})
		)
	);
	unsubscribes.push(...unsubs);
}

export function stopRTBridge(): void {
	for (const unsub of unsubscribes) {
		unsub();
	}
	unsubscribes.length = 0;
	active = false;
}

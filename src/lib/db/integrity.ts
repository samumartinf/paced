import { db } from '$lib/db/schema';
import { pb } from '$lib/pocketbase';

export interface IntegrityDiff {
	type: 'local_only' | 'remote_only' | 'mismatch';
	table: string;
	id: string;
	local?: Record<string, unknown>;
	remote?: Record<string, unknown>;
}

type TableName = 'habits' | 'tasks' | 'projects' | 'habit_completions';

const TABLES: TableName[] = ['habits', 'tasks', 'projects', 'habit_completions'];

const META_FIELDS = new Set([
	'_synced',
	'_updatedAt',
	'created',
	'updated',
	'updatedAt',
	'createdAt',
	'collectionId',
	'collectionName',
	'expand'
]);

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

function normalizeRecord(
	record: Record<string, unknown>
): Record<string, unknown> {
	const result: Record<string, unknown> = {};
	for (const [key, value] of Object.entries(record)) {
		if (!META_FIELDS.has(key)) {
			result[key] = value;
		}
	}
	return result;
}

export async function integrityCheck(): Promise<{
	passed: boolean;
	diffs: IntegrityDiff[];
	checkedAt: string;
}> {
	const diffs: IntegrityDiff[] = [];
	const checkedAt = new Date().toISOString();

	for (const table of TABLES) {
		const dexieTable = getDexieTable(table);
		const [localRecords, remoteRecords] = await Promise.all([
			dexieTable.toArray(),
			pb.collection(table).getFullList().catch(() => [] as Record<string, unknown>[])
		]);

		const localMap = new Map(
			(localRecords as unknown as Record<string, unknown>[]).map((r) => [r.id as string, r])
		);
		const remoteMap = new Map(
			(remoteRecords as unknown as Record<string, unknown>[]).map((r) => [r.id as string, r])
		);

		for (const [id, local] of localMap) {
			const remote = remoteMap.get(id);
			if (!remote) {
				diffs.push({
					type: 'local_only',
					table,
					id,
					local: normalizeRecord(local)
				});
			} else {
				const localNorm = normalizeRecord(local);
				const remoteNorm = normalizeRecord(remote);
				if (JSON.stringify(localNorm) !== JSON.stringify(remoteNorm)) {
					diffs.push({
						type: 'mismatch',
						table,
						id,
						local: localNorm,
						remote: remoteNorm
					});
				}
			}
		}

		for (const [id, remote] of remoteMap) {
			if (!localMap.has(id)) {
				diffs.push({
					type: 'remote_only',
					table,
					id,
					remote: normalizeRecord(remote)
				});
			}
		}
	}

	if (diffs.length > 0) {
		console.table(diffs);
	}

	try {
		await pb
			.collection('sync_integrity_logs')
			.create({
				diffs,
				checkedAt,
				userId: (pb.authStore.record as Record<string, unknown> | null)?.id
			});
	} catch {
		console.log(
			'Integrity check: sync_integrity_logs collection not available, results logged to console'
		);
	}

	return { passed: diffs.length === 0, diffs, checkedAt };
}

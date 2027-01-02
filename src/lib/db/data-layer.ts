import { db } from '$lib/db/schema';
import { pb } from '$lib/pocketbase';
import { syncQueue } from '$lib/db/sync-queue';
import { triggerDrain } from '$lib/db/sync-trigger';
import { generateRecordId } from '$lib/utils/record-id';
import { getUser } from '$lib/stores/auth-pocketbase.svelte';
import { useDexieReads } from '$lib/db/flags';
import { getLocalDateString } from '$lib/utils/date-utils';
import { pbToHabit, pbToTask, pbToProject, pbToCompletion } from '$lib/db/mappers';
import type { HabitRecord, TaskRecord, ProjectRecord, HabitCompletionRecord } from '$lib/db/schema';

function mapPBToRecord<T>(record: Record<string, unknown>): T {
	return { ...record, _synced: true, _updatedAt: Date.now() } as unknown as T;
}

// Svelte 5 `$state` values are Proxies, and Proxies cannot be structured-
// cloned into IndexedDB: Dexie rejects them with "DataCloneError: ... could
// not be cloned". Every payload that arrives from a component/store (and the
// copy stored in the sync queue) is normalised to a plain value first.
function plainClone<T>(value: T): T {
	if (value === null || typeof value !== 'object') return value;
	try {
		return structuredClone(value);
	} catch {
		return JSON.parse(JSON.stringify(value)) as T;
	}
}

/**
 * Queue one write. The sync queue is the only writer to PocketBase (SYNC-3):
 * the record already exists locally under a client-generated PocketBase id,
 * so a retry after a lost response hits the same id instead of duplicating.
 */
async function queueWrite(
	op: 'create' | 'update' | 'delete' | 'increment',
	table: 'habits' | 'tasks' | 'projects' | 'habit_completions',
	recordId: string,
	payload: Record<string, unknown>
): Promise<void> {
	await syncQueue.enqueue({ op, table, recordId, payload, timestamp: Date.now() });
}

/**
 * Unique id for one habit tick (SYNC-9). The complete route saves it with the
 * increment in the same transaction: a retried send (lost reply, crash, resend)
 * finds the id and returns the day's record without adding again.
 */
function newOpId(): string {
	const c = (globalThis as { crypto?: Crypto }).crypto;
	if (c && typeof c.randomUUID === 'function') return c.randomUUID();
	return `op-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

// Shared projects are visible to the people listed in `sharedWith`
// (emails), mirroring the PocketBase list rules. Offline reads must apply
// the same visibility rules as the server or collaborators lose access to
// shared projects/tasks whenever Dexie reads are on.
function isSharedWithUser(
	project: { sharedWith?: string[] | null } | undefined,
	email?: string | null
): boolean {
	if (!email || !project || !Array.isArray(project.sharedWith)) return false;
	const target = email.toLowerCase();
	return project.sharedWith.some((e) => String(e).toLowerCase() === target);
}

function visibleProjectIds(
	projects: ProjectRecord[],
	userId: string,
	email?: string | null
): Set<string> {
	return new Set(
		projects.filter((p) => p.userId === userId || isSharedWithUser(p, email)).map((p) => p.id)
	);
}

function getDexieTable(table: string) {
	switch (table) {
		case 'habits':
			return db.habits;
		case 'tasks':
			return db.tasks;
		case 'projects':
			return db.projects;
		case 'habit_completions':
			return db.habitCompletions;
		default:
			throw new Error(`Unknown table: ${table}`);
	}
}

/**
 * Remap a locally-created record to the server-assigned id.
 *
 * With client-generated ids (SYNC-3) new creates already carry their final
 * PocketBase id, so this only runs for queue items written by older app
 * versions (uuid ids) still pending on a device. Kept for one release.
 */
export async function replaceLocalId(
	table: string,
	localId: string,
	serverId: string
): Promise<void> {
	await db.transaction(
		'rw',
		[db.habits, db.tasks, db.projects, db.habitCompletions, db.syncQueue],
		async () => {
			const dexieTable = getDexieTable(table);
			const record = await dexieTable.get(localId);
			if (!record) return;
			await dexieTable.delete(localId);
			await dexieTable.put({ ...record, id: serverId } as any);

			if (table === 'habits') {
				await db.habitCompletions.where('habitId').equals(localId).modify({ habitId: serverId });
			} else if (table === 'projects') {
				await db.habits.where('projectId').equals(localId).modify({ projectId: serverId });
				await db.tasks.where('projectId').equals(localId).modify({ projectId: serverId });
			}

			const pendingItems = await db.syncQueue.where('status').equals('pending').toArray();
			for (const item of pendingItems) {
				const update: Record<string, unknown> = {};
				let needsUpdate = false;

				if (item.table === table && item.recordId === localId) {
					update.recordId = serverId;
					needsUpdate = true;
				}

				if (item.payload) {
					const payload = { ...item.payload };
					if (payload.id === localId) {
						payload.id = serverId;
						needsUpdate = true;
					}
					if (payload.habitId === localId) {
						payload.habitId = serverId;
						needsUpdate = true;
					}
					if (payload.projectId === localId) {
						payload.projectId = serverId;
						needsUpdate = true;
					}
					if (needsUpdate && payload !== item.payload) {
						update.payload = payload;
					}
				}

				if (needsUpdate) {
					await db.syncQueue.update(item.id!, update as any);
				}
			}
		}
	);
}

export const dataLayer = {
	async getHabits(): Promise<HabitRecord[]> {
		const userId = getUser()?.id;
		if (!useDexieReads()) {
			try {
				const records = await pb.collection('habits').getFullList();
				const mapped = records.map((r: any) => mapPBToRecord<HabitRecord>(r));
				return userId ? mapped.filter((r) => r.userId === userId) : mapped;
			} catch {
				return [];
			}
		}
		if (!userId) return [];
		return db.habits.where('userId').equals(userId).toArray();
	},

	async getTasks(status?: string): Promise<TaskRecord[]> {
		const user = getUser();
		if (!useDexieReads()) {
			try {
				const records = await pb.collection('tasks').getFullList();
				let mapped = records.map((r: any) => mapPBToRecord<TaskRecord>(r));
				if (status) mapped = mapped.filter((t) => t.status === status);
				return mapped;
			} catch {
				return [];
			}
		}
		if (!user?.id) return [];
		const [tasks, projects] = await Promise.all([db.tasks.toArray(), db.projects.toArray()]);
		const projectIds = visibleProjectIds(projects, user.id, user.email);
		let results = tasks.filter(
			(t) => t.userId === user.id || (!!t.projectId && projectIds.has(t.projectId))
		);
		if (status) {
			results = results.filter((t) => t.status === status);
		}
		return results;
	},

	async getProjects(): Promise<ProjectRecord[]> {
		const user = getUser();
		if (!useDexieReads()) {
			try {
				const records = await pb.collection('projects').getFullList();
				return records.map((r: any) => mapPBToRecord<ProjectRecord>(r));
			} catch {
				return [];
			}
		}
		if (!user?.id) return [];
		const projects = await db.projects.toArray();
		return projects.filter((p) => p.userId === user.id || isSharedWithUser(p, user.email));
	},

	async getCompletions(habitId: string, date?: string): Promise<HabitCompletionRecord[]> {
		const userId = getUser()?.id;
		if (!useDexieReads()) {
			try {
				const records = await pb.collection('habit_completions').getFullList({
					filter: `habitId = "${habitId}"`
				});
				let mapped = records.map((r: any) => mapPBToRecord<HabitCompletionRecord>(r));
				if (userId) mapped = mapped.filter((c) => c.userId === userId);
				if (date) mapped = mapped.filter((c) => c.localDate === date);
				return mapped;
			} catch {
				return [];
			}
		}
		if (!userId) return [];
		const completions = await db.habitCompletions.where('habitId').equals(habitId).toArray();
		const userCompletions = completions.filter((c) => c.userId === userId);
		if (date) {
			return userCompletions.filter((c) => {
				const cd = c.localDate ? c.localDate.slice(0, 10) : '';
				return cd === date;
			});
		}
		return userCompletions;
	},

	async getTodayProgress(): Promise<{ habitId: string; completions: HabitCompletionRecord[] }[]> {
		const today = getLocalDateString();
		const userId = getUser()?.id;
		if (!useDexieReads()) {
			try {
				const records = await pb.collection('habit_completions').getFullList({
					filter: `localDate = "${today}"`
				});
				const mapped = records.map((r: any) => mapPBToRecord<HabitCompletionRecord>(r));
				const filtered = userId ? mapped.filter((c) => c.userId === userId) : mapped;
				const grouped: Record<string, HabitCompletionRecord[]> = {};
				for (const completion of filtered) {
					if (!grouped[completion.habitId]) {
						grouped[completion.habitId] = [];
					}
					grouped[completion.habitId].push(completion);
				}
				return Object.entries(grouped).map(([habitId, completions]) => ({
					habitId,
					completions
				}));
			} catch {
				return [];
			}
		}
		if (!userId) return [];
		const todayCompletions = await db.habitCompletions.where('userId').equals(userId).toArray();
		const todayOnly = todayCompletions.filter((c) => {
			const cd = c.localDate ? c.localDate.slice(0, 10) : '';
			return cd === today;
		});

		const grouped: Record<string, HabitCompletionRecord[]> = {};
		for (const completion of todayOnly) {
			if (!grouped[completion.habitId]) {
				grouped[completion.habitId] = [];
			}
			grouped[completion.habitId].push(completion);
		}

		return Object.entries(grouped).map(([habitId, completions]) => ({
			habitId,
			completions
		}));
	},

	async createHabit(data: Record<string, unknown>): Promise<HabitRecord> {
		const id = generateRecordId();
		const record = {
			id,
			...plainClone(data),
			_synced: false,
			_updatedAt: Date.now()
		} as HabitRecord;
		await db.habits.add(record);
		await queueWrite('create', 'habits', id, record as unknown as Record<string, unknown>);
		await triggerDrain();
		return (await db.habits.get(id)) ?? record;
	},

	async updateHabit(id: string, data: Record<string, unknown>): Promise<HabitRecord> {
		const plainData = plainClone(data);
		await db.habits.update(id, { ...plainData, _synced: false, _updatedAt: Date.now() });
		await queueWrite('update', 'habits', id, plainData);
		await triggerDrain();
		const record = await db.habits.get(id);
		return (record ?? { id, ...plainData }) as HabitRecord;
	},

	async deleteHabit(id: string): Promise<void> {
		const completions = await db.habitCompletions.where('habitId').equals(id).toArray();
		for (const comp of completions) {
			await db.habitCompletions.delete(comp.id);
			await queueWrite('delete', 'habit_completions', comp.id, { id: comp.id });
		}
		await db.habits.delete(id);
		await queueWrite('delete', 'habits', id, { id });
		await triggerDrain();
	},

	async completeHabit(
		habitId: string,
		date: string,
		userId: string
	): Promise<HabitCompletionRecord> {
		const existing = await db.habitCompletions.where('habitId').equals(habitId).toArray();
		const existingCompletion = existing.find((c) => {
			const cd = c.localDate ? c.localDate.slice(0, 10) : '';
			return cd === date;
		});

		if (existingCompletion) {
			// The server owns the count: the increment route adds 1 atomically
			// (SYNC-5c); two devices completing the same habit on one day must
			// not both write "my count + 1".
			await db.habitCompletions.update(existingCompletion.id, {
				count: (existingCompletion.count || 0) + 1,
				_synced: false,
				_updatedAt: Date.now()
			});
			await queueWrite('increment', 'habit_completions', existingCompletion.id, {
				habitId,
				localDate: date,
				opId: newOpId()
			});
			await triggerDrain();
			return (await db.habitCompletions.get(existingCompletion.id)) ?? existingCompletion;
		}

		const id = generateRecordId();
		const record = {
			id,
			habitId,
			localDate: date,
			count: 1,
			userId,
			_synced: false,
			_updatedAt: Date.now()
		} as HabitCompletionRecord;
		await db.habitCompletions.add(record);
		await queueWrite(
			'create',
			'habit_completions',
			id,
			record as unknown as Record<string, unknown>
		);
		await triggerDrain();
		return (await db.habitCompletions.get(id)) ?? record;
	},

	/**
	 * Add a completion as-is (import, FEAT-1) instead of counting +1: the file
	 * already carries the day and the count, and the sync queue's create sends
	 * it to PocketBase unchanged.
	 */
	async createCompletion(data: Record<string, unknown>): Promise<HabitCompletionRecord> {
		const id = generateRecordId();
		const record = {
			id,
			habitId: String(data.habitId ?? ''),
			localDate: String(data.localDate ?? ''),
			count: typeof data.count === 'number' && data.count >= 1 ? data.count : 1,
			completedAt:
				typeof data.completedAt === 'string' ? data.completedAt : new Date().toISOString(),
			timezoneOffsetInMinutes:
				typeof data.timezoneOffsetInMinutes === 'number' ? data.timezoneOffsetInMinutes : 0,
			userId: data.userId,
			_synced: false,
			_updatedAt: Date.now()
		} as HabitCompletionRecord;
		await db.habitCompletions.add(record);
		await queueWrite(
			'create',
			'habit_completions',
			id,
			record as unknown as Record<string, unknown>
		);
		await triggerDrain();
		return (await db.habitCompletions.get(id)) ?? record;
	},

	async deleteCompletion(id: string): Promise<void> {
		await db.habitCompletions.delete(id);
		await queueWrite('delete', 'habit_completions', id, { id });
		await triggerDrain();
	},

	async deleteDailyCompletions(habitId: string, date: string): Promise<void> {
		const completions = await db.habitCompletions.where('habitId').equals(habitId).toArray();
		const toDelete = completions.filter((c) => {
			const cd = c.localDate ? c.localDate.slice(0, 10) : '';
			return cd === date;
		});
		for (const completion of toDelete) {
			await db.habitCompletions.delete(completion.id);
			await queueWrite('delete', 'habit_completions', completion.id, { id: completion.id });
		}
		if (toDelete.length > 0) await triggerDrain();
	},

	async createTask(data: Record<string, unknown>): Promise<TaskRecord> {
		const id = generateRecordId();
		const record = {
			id,
			...plainClone(data),
			_synced: false,
			_updatedAt: Date.now()
		} as TaskRecord;
		// A task created already done still needs its completion time (FEAT-2).
		if (record.status === 'done' && !record.completedAt) {
			record.completedAt = new Date().toISOString();
		}
		await db.tasks.add(record);
		await queueWrite('create', 'tasks', id, record as unknown as Record<string, unknown>);
		await triggerDrain();
		return (await db.tasks.get(id)) ?? record;
	},

	async updateTask(id: string, data: Record<string, unknown>): Promise<TaskRecord> {
		const plainData = plainClone(data);
		// Completion time follows the status edge: set when the task becomes done,
		// cleared when it leaves done (FEAT-2 — Done today on Home).
		if (typeof plainData.status === 'string') {
			const existing = await db.tasks.get(id);
			const wasDone = existing?.status === 'done';
			if (plainData.status === 'done' && !wasDone) {
				plainData.completedAt = new Date().toISOString();
			} else if (plainData.status !== 'done' && wasDone) {
				plainData.completedAt = null;
			}
		}
		await db.tasks.update(id, { ...plainData, _synced: false, _updatedAt: Date.now() });
		await queueWrite('update', 'tasks', id, plainData);
		await triggerDrain();
		const record = await db.tasks.get(id);
		return (record ?? { id, ...plainData }) as TaskRecord;
	},

	async deleteTask(id: string): Promise<void> {
		await db.tasks.delete(id);
		await queueWrite('delete', 'tasks', id, { id });
		await triggerDrain();
	},

	async createProject(data: Record<string, unknown>): Promise<ProjectRecord> {
		const id = generateRecordId();
		const record = {
			id,
			...plainClone(data),
			_synced: false,
			_updatedAt: Date.now()
		} as ProjectRecord;
		await db.projects.add(record);
		await queueWrite('create', 'projects', id, record as unknown as Record<string, unknown>);
		await triggerDrain();
		return (await db.projects.get(id)) ?? record;
	},

	async updateProject(id: string, data: Record<string, unknown>): Promise<ProjectRecord> {
		const plainData = plainClone(data);
		await db.projects.update(id, { ...plainData, _synced: false, _updatedAt: Date.now() });
		await queueWrite('update', 'projects', id, plainData);
		await triggerDrain();
		const record = await db.projects.get(id);
		return (record ?? { id, ...plainData }) as ProjectRecord;
	},

	async deleteProject(id: string): Promise<void> {
		await db.projects.delete(id);
		await queueWrite('delete', 'projects', id, { id });
		await triggerDrain();
	}
};

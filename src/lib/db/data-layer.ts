import { db } from '$lib/db/schema';
import { pb } from '$lib/pocketbase';
import { syncQueue } from '$lib/db/sync-queue';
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
		const localId = crypto.randomUUID();
		const now = Date.now();
		const plainData = plainClone(data);
		const record = { id: localId, ...plainData, _synced: false, _updatedAt: now } as HabitRecord;
		await db.habits.add(record);
		const qid = await syncQueue.enqueue({
			op: 'create',
			table: 'habits',
			recordId: localId,
			payload: record as unknown as Record<string, unknown>,
			timestamp: Date.now()
		});
		try {
			const pbRecord = await pb.collection('habits').create(plainData as any);
			const serverId = pbRecord.id;
			await replaceLocalId('habits', localId, serverId);
			const mapped = pbToHabit(pbRecord as unknown as Record<string, unknown>);
			await db.habits.put(mapped);
			await syncQueue.markSynced(qid);
			return mapped;
		} catch (e) {
			console.error('[dataLayer.createHabit] PocketBase create failed:', e);
			return record;
		}
	},

	async updateHabit(id: string, data: Record<string, unknown>): Promise<HabitRecord> {
		const now = Date.now();
		const plainData = plainClone(data);
		await db.habits.update(id, { ...plainData, _synced: false, _updatedAt: now });
		const qid = await syncQueue.enqueue({
			op: 'update',
			table: 'habits',
			recordId: id,
			payload: plainData,
			timestamp: Date.now()
		});
		try {
			const pbRecord = await pb.collection('habits').update(id, plainData);
			const mapped = pbToHabit(pbRecord as unknown as Record<string, unknown>);
			await db.habits.put(mapped);
			await syncQueue.markSynced(qid);
			return mapped;
		} catch {
			const record = await db.habits.get(id);
			return { ...record, _synced: false } as HabitRecord;
		}
	},

	async deleteHabit(id: string): Promise<void> {
		const completions = await db.habitCompletions.where('habitId').equals(id).toArray();
		for (const comp of completions) {
			await db.habitCompletions.delete(comp.id);
			const cqid = await syncQueue.enqueue({
				op: 'delete',
				table: 'habit_completions',
				recordId: comp.id,
				payload: { id: comp.id },
				timestamp: Date.now()
			});
			try {
				await pb.collection('habit_completions').delete(comp.id);
				await syncQueue.markSynced(cqid);
			} catch (e: any) {
				if (e?.status === 404) await syncQueue.markSynced(cqid);
			}
		}

		await db.habits.delete(id);
		const qid = await syncQueue.enqueue({
			op: 'delete',
			table: 'habits',
			recordId: id,
			payload: { id },
			timestamp: Date.now()
		});
		try {
			await pb.collection('habits').delete(id);
			await syncQueue.markSynced(qid);
		} catch (e: any) {
			if (e?.status === 404) await syncQueue.markSynced(qid);
		}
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
			const newCount = (existingCompletion.count || 0) + 1;
			await db.habitCompletions.update(existingCompletion.id, {
				count: newCount,
				_synced: false,
				_updatedAt: Date.now()
			});
			// The server owns the count: ask it to increment atomically rather than
			// sending "my count + 1", which lost an increment when two devices
			// completed the same habit on the same day (SYNC-5c).
			const qid = await syncQueue.enqueue({
				op: 'increment',
				table: 'habit_completions',
				recordId: existingCompletion.id,
				payload: { habitId, localDate: date },
				timestamp: Date.now()
			});
			try {
				const pbRecord = (await pb.send(`/api/paced/habits/${habitId}/complete`, {
					method: 'POST',
					body: { localDate: date }
				})) as unknown as Record<string, unknown>;
				const mapped = pbToCompletion(pbRecord);
				if (mapped.id !== existingCompletion.id) {
					// A completion created offline still had its local id; keep the queue
					// and local row pointing at the server id.
					await replaceLocalId('habit_completions', existingCompletion.id, mapped.id);
				}
				await db.habitCompletions.put(mapped);
				await syncQueue.markSynced(qid);
				return mapped;
			} catch (e) {
				console.error('[dataLayer.completeHabit] PocketBase increment failed:', e);
				return { ...existingCompletion, count: newCount, _synced: false } as HabitCompletionRecord;
			}
		} else {
			const localId = crypto.randomUUID();
			const now = Date.now();
			const record = {
				id: localId,
				habitId,
				localDate: date,
				count: 1,
				userId,
				_synced: false,
				_updatedAt: now
			} as HabitCompletionRecord;
			await db.habitCompletions.add(record);
			const qid = await syncQueue.enqueue({
				op: 'create',
				table: 'habit_completions',
				recordId: localId,
				payload: record as unknown as Record<string, unknown>,
				timestamp: Date.now()
			});
			try {
				const pbRecord = await pb.collection('habit_completions').create({
					habitId,
					userId,
					localDate: date,
					completionCount: 1,
					completedAt: new Date().toISOString(),
					timezoneOffsetInMinutes: new Date().getTimezoneOffset()
				} as any);
				const serverId = pbRecord.id;
				await replaceLocalId('habit_completions', localId, serverId);
				const mapped = pbToCompletion(pbRecord as unknown as Record<string, unknown>);
				await db.habitCompletions.put(mapped);
				await syncQueue.markSynced(qid);
				return mapped;
			} catch (e) {
				console.error('[dataLayer.completeHabit] PocketBase create failed:', e);
				return record;
			}
		}
	},

	async deleteCompletion(id: string): Promise<void> {
		await db.habitCompletions.delete(id);
		const qid = await syncQueue.enqueue({
			op: 'delete',
			table: 'habit_completions',
			recordId: id,
			payload: { id },
			timestamp: Date.now()
		});
		try {
			await pb.collection('habit_completions').delete(id);
			await syncQueue.markSynced(qid);
		} catch (e: any) {
			if (e?.status === 404) await syncQueue.markSynced(qid);
		}
	},

	async deleteDailyCompletions(habitId: string, date: string): Promise<void> {
		const completions = await db.habitCompletions.where('habitId').equals(habitId).toArray();
		const toDelete = completions.filter((c) => {
			const cd = c.localDate ? c.localDate.slice(0, 10) : '';
			return cd === date;
		});
		for (const completion of toDelete) {
			await db.habitCompletions.delete(completion.id);
			const qid = await syncQueue.enqueue({
				op: 'delete',
				table: 'habit_completions',
				recordId: completion.id,
				payload: { id: completion.id },
				timestamp: Date.now()
			});
			try {
				await pb.collection('habit_completions').delete(completion.id);
				await syncQueue.markSynced(qid);
			} catch (e: any) {
				if (e?.status === 404) await syncQueue.markSynced(qid);
				console.warn(
					'[dataLayer.deleteDailyCompletions] PB delete failed (record may not exist on server):',
					e
				);
			}
		}
	},

	async createTask(data: Record<string, unknown>): Promise<TaskRecord> {
		const localId = crypto.randomUUID();
		const now = Date.now();
		const plainData = plainClone(data);
		const record = { id: localId, ...plainData, _synced: false, _updatedAt: now } as TaskRecord;
		await db.tasks.add(record);
		const qid = await syncQueue.enqueue({
			op: 'create',
			table: 'tasks',
			recordId: localId,
			payload: record as unknown as Record<string, unknown>,
			timestamp: Date.now()
		});
		try {
			const pbRecord = await pb.collection('tasks').create(plainData as any);
			const serverId = pbRecord.id;
			await replaceLocalId('tasks', localId, serverId);
			const mapped = pbToTask(pbRecord as unknown as Record<string, unknown>);
			await db.tasks.put(mapped);
			await syncQueue.markSynced(qid);
			return mapped;
		} catch (e) {
			console.error('[dataLayer.createTask] PocketBase create failed:', e);
			return record;
		}
	},

	async updateTask(id: string, data: Record<string, unknown>): Promise<TaskRecord> {
		const now = Date.now();
		const plainData = plainClone(data);
		await db.tasks.update(id, { ...plainData, _synced: false, _updatedAt: now });
		const qid = await syncQueue.enqueue({
			op: 'update',
			table: 'tasks',
			recordId: id,
			payload: plainData,
			timestamp: Date.now()
		});
		try {
			const pbRecord = await pb.collection('tasks').update(id, plainData);
			const mapped = pbToTask(pbRecord as unknown as Record<string, unknown>);
			await db.tasks.put(mapped);
			await syncQueue.markSynced(qid);
			return mapped;
		} catch {
			const record = await db.tasks.get(id);
			return { ...record, _synced: false } as TaskRecord;
		}
	},

	async deleteTask(id: string): Promise<void> {
		await db.tasks.delete(id);
		const qid = await syncQueue.enqueue({
			op: 'delete',
			table: 'tasks',
			recordId: id,
			payload: { id },
			timestamp: Date.now()
		});
		try {
			await pb.collection('tasks').delete(id);
			await syncQueue.markSynced(qid);
		} catch (e: any) {
			if (e?.status === 404) await syncQueue.markSynced(qid);
		}
	},

	async createProject(data: Record<string, unknown>): Promise<ProjectRecord> {
		const localId = crypto.randomUUID();
		const now = Date.now();
		const plainData = plainClone(data);
		const record = { id: localId, ...plainData, _synced: false, _updatedAt: now } as ProjectRecord;
		await db.projects.add(record);
		const qid = await syncQueue.enqueue({
			op: 'create',
			table: 'projects',
			recordId: localId,
			payload: record as unknown as Record<string, unknown>,
			timestamp: Date.now()
		});
		try {
			const pbRecord = await pb.collection('projects').create(plainData as any);
			const serverId = pbRecord.id;
			await replaceLocalId('projects', localId, serverId);
			const mapped = pbToProject(pbRecord as unknown as Record<string, unknown>);
			await db.projects.put(mapped);
			await syncQueue.markSynced(qid);
			return mapped;
		} catch (e) {
			console.error('[dataLayer.createProject] PocketBase create failed:', e);
			return record;
		}
	},

	async updateProject(id: string, data: Record<string, unknown>): Promise<ProjectRecord> {
		const now = Date.now();
		const plainData = plainClone(data);
		await db.projects.update(id, { ...plainData, _synced: false, _updatedAt: now });
		const qid = await syncQueue.enqueue({
			op: 'update',
			table: 'projects',
			recordId: id,
			payload: plainData,
			timestamp: Date.now()
		});
		try {
			const pbRecord = await pb.collection('projects').update(id, plainData);
			const mapped = pbToProject(pbRecord as unknown as Record<string, unknown>);
			await db.projects.put(mapped);
			await syncQueue.markSynced(qid);
			return mapped;
		} catch {
			const record = await db.projects.get(id);
			return { ...record, _synced: false } as ProjectRecord;
		}
	},

	async deleteProject(id: string): Promise<void> {
		await db.projects.delete(id);
		const qid = await syncQueue.enqueue({
			op: 'delete',
			table: 'projects',
			recordId: id,
			payload: { id },
			timestamp: Date.now()
		});
		try {
			await pb.collection('projects').delete(id);
			await syncQueue.markSynced(qid);
		} catch (e: any) {
			if (e?.status === 404) await syncQueue.markSynced(qid);
		}
	}
};

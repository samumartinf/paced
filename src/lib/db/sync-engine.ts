import { pb } from '$lib/pocketbase';
import { db } from '$lib/db/schema';
import { syncQueue } from '$lib/db/sync-queue';
import { replaceLocalId } from '$lib/db/data-layer';
import {
	pbToHabit,
	pbToTask,
	pbToProject,
	pbToCompletion,
	recordToPBPayload
} from '$lib/db/mappers';
import { shouldApplyRemote } from '$lib/db/lww';
import { registerDrain } from '$lib/db/sync-trigger';
import { classifySyncError, hasFieldError } from '$lib/utils/sync-errors';
import { isValidRecordId } from '$lib/utils/record-id';
import type { RecordTable } from '$lib/db/mappers';
import type { SyncQueueItem } from '$lib/db/schema';

type TableName = 'habits' | 'tasks' | 'projects' | 'habit_completions';

const TABLES: TableName[] = ['habits', 'tasks', 'projects', 'habit_completions'];

/**
 * Network errors, timeouts, 408, 429 and 5xx are transient: the item stays
 * pending and is retried forever with capped backoff. Anything else is a
 * validation/permission error (4xx) and stops retrying until the user acts.
 * PocketBase client errors carry an HTTP `status`; a bare TypeError/fetch
 * failure has none.
 */
export function isTransientError(error: unknown): boolean {
	const status = (error as { status?: number } | null | undefined)?.status;
	if (status === undefined || status === null || status === 0) return true;
	if (status === 408 || status === 429) return true;
	if (status >= 500) return true;
	return false;
}

/**
 * PocketBase answers a create with a taken id with 400 and
 * `id: validation_not_unique` (verified on PB 0.40). Read the field through
 * `hasFieldError`: with the JS SDK the field map sits at `error.data.data.id`,
 * not `error.data.id` — reading the wrong level made every "already exists"
 * retry look like a permanent failure (SYNC-7).
 */
export function isDuplicateIdError(error: unknown): boolean {
	const status = (error as { status?: number } | null | undefined)?.status;
	return status === 400 && hasFieldError(error, 'id', 'validation_not_unique');
}

/** Key for "this record" inside one drain pass. */
function queueKey(table: string, recordId: string): string {
	return `${table}:${recordId}`;
}

/**
 * The record a queued change needs on the server first, if the change names one
 * (a completion needs its habit; a habit or task needs its project).
 */
function parentRef(
	item: Pick<SyncQueueItem, 'table' | 'payload'>
): { table: TableName; id: string } | null {
	const payload = (item.payload ?? {}) as Record<string, unknown>;
	if (item.table === 'habit_completions') {
		const id = String(payload.habitId ?? '');
		return id ? { table: 'habits', id } : null;
	}
	if (item.table === 'habits' || item.table === 'tasks') {
		const id = String(payload.projectId ?? '');
		return id ? { table: 'projects', id } : null;
	}
	return null;
}

export class SyncEngine {
	private isSyncing = false;
	private pullInterval: ReturnType<typeof setInterval> | null = null;
	private readonly PULL_INTERVAL_MS = 30_000;
	private handleOnline: (() => void) | null = null;
	private handleVisibilityChange: (() => void) | null = null;

	/**
	 * Flush the outbox. A write that lands while a drain is in flight (or a
	 * create whose response is lost) must not wait for the 30 s poll: a second
	 * call sets `drainAgain` and the loop runs once more when this pass ends.
	 */
	async drainOutbox(): Promise<void> {
		if (this.isSyncing) {
			this.drainAgain = true;
			return;
		}
		this.isSyncing = true;
		try {
			do {
				this.drainAgain = false;
				await this.drainOnce();
			} while (this.drainAgain);
		} finally {
			this.isSyncing = false;
		}
	}

	private drainAgain = false;

	private async drainOnce(): Promise<void> {
		try {
			// An item stuck in `syncing` means the app closed mid-drain. Nothing
			// is in flight now, so put it back in the queue before reading it.
			await syncQueue.resetSyncing();
			// Every pending item, oldest first — not just the due ones. An item that
			// is waiting out its backoff, or an earlier change that failed, has to hold
			// every later change to the same record, and the records that depend on it,
			// instead of letting them overtake it (SYNC-8).
			const pending = await syncQueue.getPendingInOrder();
			const now = Date.now();
			const held = new Set<string>();
			// Records whose create has not reached the server in this pass: children
			// (a habit's first tick, a task's project) wait for them.
			const pendingCreates = new Set<string>();
			for (const snapshot of pending) {
				if (snapshot.op === 'create')
					pendingCreates.add(queueKey(snapshot.table, snapshot.recordId));
			}
			for (const snapshot of pending) {
				const key = queueKey(snapshot.table, snapshot.recordId);
				// An earlier change to this record is waiting or failed: hold.
				if (held.has(key)) continue;
				// Still waiting out its backoff: hold this record for the rest of the pass.
				if ((snapshot.nextAttemptAt ?? 0) > now) {
					held.add(key);
					continue;
				}
				// The parent's create has not synced yet: sending this now would fail with a
				// missing relation. It stays pending (due) until the parent lands.
				const parent = parentRef(snapshot);
				if (parent && pendingCreates.has(queueKey(parent.table, parent.id))) {
					held.add(key);
					continue;
				}
				await db.syncQueue.update(snapshot.id!, { status: 'syncing' });
				// Re-read the item: an earlier item's replaceLocalId may have remapped
				// this item's recordId/payload (e.g. a completion whose habitId pointed
				// at a habit that just got its server id). Processing the snapshot would
				// push stale local ids to the server.
				const item = (await db.syncQueue.get(snapshot.id!)) ?? snapshot;
				try {
					const collection = pb.collection(item.table);
					switch (item.op) {
						case 'create': {
							// New items carry a client-generated PocketBase id (15 chars):
							// send it, so if the first response was lost the retry hits
							// "already exists" for our own row instead of duplicating.
							// Older queued items (uuid ids) still create server-side and get
							// their id remapped by replaceLocalId.
							const payloadId = String(item.payload?.id ?? '');
							const useClientId = isValidRecordId(payloadId) && payloadId === item.recordId;
							const cleanPayload = recordToPBPayload(item.table as RecordTable, item.payload, {
								includeId: useClientId
							});
							let pbRecord: { id?: string };
							try {
								pbRecord = await collection.create(cleanPayload);
							} catch (e: any) {
								if (!useClientId || !isDuplicateIdError(e)) throw e;
								// The record already exists under our id. It is ours (the id is
								// client-generated and random) — confirm the owner, then done.
								const existing = await collection.getOne(item.recordId);
								if (String(existing?.userId ?? '') !== String(pb.authStore.record?.id ?? '')) {
									throw e;
								}
								pbRecord = existing;
							}
							const serverId = pbRecord.id ?? item.recordId;
							if (serverId !== item.recordId) {
								await replaceLocalId(item.table, item.recordId, serverId);
							}
							await syncQueue.markSynced(item.id!);
							await this.markRecordSynced(item.table, serverId);
							// The record exists on the server now: its children may go.
							pendingCreates.delete(key);
							break;
						}
						case 'increment': {
							// Atomic server-side count+1; the server owns the number.
							const payload = item.payload as {
								habitId?: string;
								localDate?: string;
								opId?: string;
							};
							// The opId makes the tick idempotent: the server records it with the
							// increment, so a resend after a lost reply adds nothing (SYNC-9).
							const body: Record<string, string> = { localDate: String(payload.localDate ?? '') };
							if (payload.opId) body.opId = payload.opId;
							const pbRecord = (await pb.send(`/api/paced/habits/${payload.habitId}/complete`, {
								method: 'POST',
								body
							})) as unknown as Record<string, unknown> | null;
							if (!pbRecord) {
								// Replayed op whose day row has since been deleted: nothing left to write.
								await syncQueue.markSynced(item.id!);
								break;
							}
							const serverId = String(pbRecord.id || item.recordId);
							if (serverId !== item.recordId) {
								await replaceLocalId(item.table, item.recordId, serverId);
							}
							await db.habitCompletions.put(pbToCompletion(pbRecord));
							await syncQueue.markSynced(item.id!);
							await this.markRecordSynced(item.table, serverId);
							break;
						}
						case 'update':
							await collection.update(
								item.recordId,
								recordToPBPayload(item.table as RecordTable, item.payload)
							);
							await syncQueue.markSynced(item.id!);
							await this.markRecordSynced(item.table, item.recordId);
							break;
						case 'delete':
							await collection.delete(item.recordId);
							await syncQueue.markSynced(item.id!);
							await this.markRecordSynced(item.table, item.recordId);
							break;
					}
				} catch (e: any) {
					const errorMsg = e instanceof Error ? e.message : String(e);
					if ((item.op === 'delete' || item.op === 'update') && e?.status === 404) {
						// 404 on delete means it's already gone — idempotent, mark synced.
						// 404 on update means the record was deleted on the server while we
						// were offline — also terminal: don't retry it forever (the local row
						// is removed by the tombstone pull / stays flagged until then).
						await syncQueue.markSynced(item.id!);
					} else if (isTransientError(e)) {
						// Outage, rate limit, server error: retry forever with backoff.
						await syncQueue.scheduleRetry(item.id!, errorMsg);
						held.add(key);
					} else {
						// Validation/permission error: surface it rather than spin.
						await syncQueue.markFailed(item.id!, errorMsg, classifySyncError(e).kind);
						held.add(key);
					}
				}
			}
			await syncQueue.clearSynced();
		} catch (e) {
			console.warn('[sync] drain failed:', e);
		}
	}

	private async markRecordSynced(table: TableName, recordId: string): Promise<void> {
		const dexieTable = this.getDexieTable(table);
		if (dexieTable) {
			await dexieTable.update(recordId, { _synced: true });
		}
	}

	private getDexieTable(table: TableName) {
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

	/** Re-read a small overlap window so rows sharing (or just behind) the cursor are not skipped. */
	private readonly OVERLAP_MS = 5 * 60 * 1000;

	private cursorKey(name: string): string {
		return `last_sync_token:${name}`;
	}

	/** Cursor for one stream: its own key, falling back to the legacy shared token. */
	private async readCursor(name: string): Promise<string | undefined> {
		const own = await db.syncMeta.get(this.cursorKey(name));
		const raw = own?.value ?? (await db.syncMeta.get('last_sync_token'))?.value;
		// PocketBase stores dates as "YYYY-MM-DD HH:MM:SS.sssZ" and compares
		// filter values lexicographically: an ISO 'T' separator sorts AFTER
		// the space, so an ISO token matches nothing for rows written later
		// the same day (measured). Normalise to PB's format.
		return raw ? raw.replace('T', ' ') : undefined;
	}

	/** Query lower bound: cursor minus the overlap window, in PB's date format. */
	private cursorQueryValue(cursor: string): string {
		const cursorMs = new Date(cursor.replace(' ', 'T')).getTime();
		if (!Number.isFinite(cursorMs)) return cursor;
		return new Date(cursorMs - this.OVERLAP_MS).toISOString().replace('T', ' ');
	}

	private async writeCursor(name: string, cursorMs: number): Promise<void> {
		await db.syncMeta.put({
			key: this.cursorKey(name),
			value: new Date(cursorMs).toISOString().replace('T', ' ')
		});
	}

	async pullChanges(): Promise<void> {
		// One cursor per table: a table that fails keeps its own cursor, so its
		// rows are re-read on the next pull instead of being lost forever.
		for (const tableName of TABLES) {
			try {
				const cursor = await this.readCursor(tableName);
				const cursorMs = cursor ? new Date(cursor.replace(' ', 'T')).getTime() : NaN;
				const query = cursor ? this.cursorQueryValue(cursor) : undefined;

				let records: Record<string, unknown>[];
				if (query) {
					try {
						records = await pb.collection(tableName).getFullList({
							filter: `updatedAt >= "${query}"`,
							sort: 'updatedAt,id',
							requestKey: `pull_${tableName}`
						});
					} catch {
						const all = await pb.collection(tableName).getFullList({
							sort: 'updatedAt,id',
							requestKey: `pull_all_${tableName}`
						});
						const queryMs = new Date(query.replace(' ', 'T')).getTime();
						records = all.filter((r: any) => {
							const ts = r.updatedAt || r.updated;
							if (!ts) return false;
							const tsMs = new Date(String(ts).replace(' ', 'T')).getTime();
							return Number.isFinite(tsMs) && tsMs >= queryMs;
						});
					}
				} else {
					records = await pb.collection(tableName).getFullList({
						sort: 'updatedAt,id',
						requestKey: `pull_all_${tableName}`
					});
				}

				const dexieTable = this.getDexieTable(tableName);
				if (!dexieTable) continue;

				let maxTimestamp = Number.isFinite(cursorMs) ? cursorMs : 0;
				for (const record of records) {
					const mapped = this.mapRecord(tableName, record);
					const remoteTs = (mapped._updatedAt as number) || 0;
					if (remoteTs > maxTimestamp) maxTimestamp = remoteTs;

					const localRecord = await (dexieTable as any).get(mapped.id);
					if (!shouldApplyRemote(localRecord, mapped)) continue;
					await (dexieTable as any).put(mapped);
				}

				// Advance only this table's cursor, only after its own success.
				if (records.length > 0 && maxTimestamp > 0) await this.writeCursor(tableName, maxTimestamp);
			} catch (e) {
				console.warn(`Pull changes failed for ${tableName}:`, e);
			}
		}

		// Tombstones have their own cursor and overlap window.
		try {
			const cursor = await this.readCursor('deletions');
			const query = cursor ? this.cursorQueryValue(cursor) : undefined;
			const deletions = await pb.collection('deletions').getFullList({
				filter: query ? `created >= "${query}"` : undefined,
				sort: 'created,id',
				requestKey: 'pull_deletions'
			});

			const cursorMs = cursor ? new Date(cursor.replace(' ', 'T')).getTime() : NaN;
			let maxTimestamp = Number.isFinite(cursorMs) ? cursorMs : 0;
			for (const tombstone of deletions) {
				const tableName = tombstone.table as TableName;
				const dexieTable = this.getDexieTable(tableName);
				if (dexieTable) {
					await dexieTable.delete(tombstone.recordId as string);
				}
				if (tableName === 'projects') {
					// The server cascades a project delete to its tasks and habits;
					// their own tombstones may not reach every member (or may not be
					// written at all when the project is already gone) — drop them here.
					await db.tasks
						.where('projectId')
						.equals(tombstone.recordId as string)
						.delete();
					await db.habits
						.where('projectId')
						.equals(tombstone.recordId as string)
						.delete();
				}
				const created = tombstone.created as string;
				if (created) {
					const createdTs = new Date(created).getTime();
					if (createdTs > maxTimestamp) maxTimestamp = createdTs;
				}
			}
			if (deletions.length > 0 && maxTimestamp > 0)
				await this.writeCursor('deletions', maxTimestamp);
		} catch (e: any) {
			if (e?.status === 404) {
				console.warn('deletions collection not found — tombstones skipped (non-fatal)');
			} else {
				console.warn('Pull deletions failed:', e);
			}
		}
	}

	private mapRecord(table: TableName, record: Record<string, unknown>): Record<string, unknown> {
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

	async sync(): Promise<void> {
		if (typeof navigator !== 'undefined' && 'locks' in navigator) {
			return navigator.locks.request('paced-sync', async () => {
				await this.drainOutbox();
				await this.pullChanges();
			});
		}
		await this.drainOutbox();
		await this.pullChanges();
	}

	/**
	 * A recovered connection / foregrounded app / manual retry should not sit
	 * out an item's backoff (up to an hour): wake the waiting items, then sync.
	 * Small jitter keeps clients that were offline together from stampeding.
	 */
	private async wakeAndSync(): Promise<void> {
		try {
			await syncQueue.wakeWaiting(1000);
		} catch {
			// Waking is best effort; sync() still runs.
		}
		await this.sync();
	}

	start(): void {
		// Idempotent: initAuth and its onChange handler can both call start().
		// Without this guard every call stacks another set of listeners.
		if (this.handleOnline) {
			this.startPolling();
			return;
		}
		this.handleOnline = () => {
			void this.wakeAndSync();
		};
		window.addEventListener('online', this.handleOnline);

		this.handleVisibilityChange = () => {
			if (document.visibilityState === 'visible' && navigator.onLine) {
				this.startPolling();
				void this.wakeAndSync();
			} else if (document.visibilityState === 'hidden') {
				this.stopPolling();
			}
		};
		document.addEventListener('visibilitychange', this.handleVisibilityChange);

		this.startPolling();
	}

	stop(): void {
		this.stopPolling();
		if (this.handleOnline) {
			window.removeEventListener('online', this.handleOnline);
			this.handleOnline = null;
		}
		if (this.handleVisibilityChange) {
			document.removeEventListener('visibilitychange', this.handleVisibilityChange);
			this.handleVisibilityChange = null;
		}
	}

	private startPolling(): void {
		if (this.pullInterval) return;
		this.pullInterval = setInterval(() => {
			if (navigator.onLine && document.visibilityState === 'visible') {
				this.sync();
			}
		}, this.PULL_INTERVAL_MS);
	}

	private stopPolling(): void {
		if (this.pullInterval) {
			clearInterval(this.pullInterval);
			this.pullInterval = null;
		}
	}
}

export const syncEngine = new SyncEngine();

// The engine is the only writer to PocketBase (SYNC-3); data-layer kicks it
// after every local write through this registration. Take the cross-tab lock
// when available, like sync() does, so two tabs never drain at the same time.
registerDrain(async () => {
	if (typeof navigator !== 'undefined' && 'locks' in navigator) {
		await navigator.locks.request('paced-sync', () => syncEngine.drainOutbox());
		return;
	}
	await syncEngine.drainOutbox();
});

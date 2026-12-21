# Paced Offline-First Architecture — Spec

> **Branch:** `feat/offline-first`
> **Status:** Spec complete, implementation pending
> **Decisions:** Token-based LWW sync · Dexie.js local store · Write-local-first · RT+periodic pull · Shadow mode migration · Ordered operation log

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│                    Svelte UI Components                  │
│              (read from stores, never directly)          │
└────────────────────┬────────────────────────────────────┘
                     │
┌────────────────────▼────────────────────────────────────┐
│              Svelte 5 Stores (habits / tasks)            │
│           Single data layer abstraction —                │
│           stores call dataLayer, not Dexie or PB         │
└────────────────────┬────────────────────────────────────┘
                     │
┌────────────────────▼────────────────────────────────────┐
│                    Data Layer (new)                      │
│  ┌──────────┐  ┌──────────┐  ┌──────────────────────┐   │
│  │  Dexie   │  │  Sync    │  │  PocketBase          │   │
│  │  (local) │◄─┤  Engine  │─►│  (remote)            │   │
│  │          │  │          │  │  RT via SSE           │   │
│  └──────────┘  └──────────┘  └──────────────────────┘   │
│       ▲                           │                     │
│       │    Phase 1: dual-write    │                     │
│       └───────────────────────────┘                     │
│       Phase 2: Dexie → queue → PB only                  │
└─────────────────────────────────────────────────────────┘
```

All writes go to Dexie first. UI reads from Dexie. PocketBase is a sync target.

---

## Decision Log

| #   | Decision      | Choice                                                          | Rationale                                                                   |
| --- | ------------- | --------------------------------------------------------------- | --------------------------------------------------------------------------- |
| 1   | Sync strategy | Token-based LWW                                                 | Consensus across Todoist/TickTick; CRDT is overkill for single-user habits  |
| 2   | Local storage | Dexie.js (IndexedDB)                                            | Works identically in PWA, Tauri webview, desktop browser. Single code path. |
| 3   | Write pattern | Write-local-first                                               | One code path. Online/offline identical from UI perspective.                |
| 4   | Sync triggers | Push on reconnect + periodic pull (30s) + PocketBase RT → Dexie | Shared edits arrive fast. RT is a key UX differentiator.                    |
| 5   | Migration     | Shadow mode (dual-write)                                        | Safest. Dual-write for confidence, then cut over. Rollback is one boolean.  |
| 6   | Sync queue    | Ordered operation log                                           | Easy to reason about, debug, and retry individual ops.                      |

---

## Dexie Schema (new file: `src/lib/db/schema.ts`)

```typescript
// All tables mirror PocketBase collections, plus sync metadata

interface HabitRecord {
	id: string; // PocketBase ID (UUID)
	userId: string;
	name: string;
	icon: string;
	color: string;
	dailyCompletionGoal: number;
	weeklyCompletionGoal: number;
	description: string;
	isInverse: boolean;
	archived: boolean;
	// Sync metadata
	_synced: boolean; // true when server has this version
	_updatedAt: number; // local timestamp for conflict resolution
}

interface TaskRecord {
	id: string;
	userId: string;
	title: string;
	description: string;
	status: 'todo' | 'in-progress' | 'done' | 'archived';
	priority: 'low' | 'medium' | 'high' | 'urgent';
	size: 'XS' | 'S' | 'M' | 'L' | 'XL';
	projectId: string | null;
	dueDate: string | null;
	reminderDateTime: string | null;
	reminderEnabled: boolean;
	_synced: boolean;
	_updatedAt: number;
}

interface ProjectRecord {
	id: string;
	userId: string;
	name: string;
	description: string;
	color: string;
	status: string;
	_synced: boolean;
	_updatedAt: number;
}

interface HabitCompletionRecord {
	id: string;
	habitId: string;
	userId: string;
	localDate: string; // "YYYY-MM-DD"
	count: number;
	_synced: boolean;
	_updatedAt: number;
}

interface SyncQueueItem {
	id?: number; // auto-increment
	op: 'create' | 'update' | 'delete';
	table: 'habits' | 'tasks' | 'projects' | 'habit_completions';
	recordId: string;
	payload: Record<string, unknown>; // full record for create, partial for update
	timestamp: number;
	retries: number;
	status: 'pending' | 'syncing' | 'synced' | 'failed';
	error?: string;
}

interface SyncMeta {
	key: string; // 'last_sync_token'
	value: string;
}
```

---

## Data Layer API (new file: `src/lib/data-layer.ts`)

A thin abstraction that stores call, not Dexie or PocketBase directly.

### Read Operations (always from Dexie)

```typescript
dataLayer.getHabits(): Promise<HabitRecord[]>
dataLayer.getTasks(status?: string): Promise<TaskRecord[]>
dataLayer.getProjects(): Promise<ProjectRecord[]>
dataLayer.getCompletions(habitId: string, date?: string): Promise<HabitCompletionRecord[]>
dataLayer.getTodayProgress(): Promise<{ habitId: string, completions: HabitCompletionRecord[] }[]>
```

### Write Operations (Dexie + queue in Phase 1)

```typescript
dataLayer.createHabit(data): Promise<HabitRecord>
dataLayer.updateHabit(id, data): Promise<HabitRecord>
dataLayer.deleteHabit(id): Promise<void>
dataLayer.completeHabit(habitId, date, count): Promise<HabitCompletionRecord>
dataLayer.createTask(data): Promise<TaskRecord>
dataLayer.updateTask(id, data): Promise<TaskRecord>
dataLayer.deleteTask(id): Promise<void>
```

### Bootstrap

```typescript
dataLayer.bootstrap(): Promise<void>
// Called on first launch. Pulls all PocketBase data into Dexie.
// Sets last_sync_token.
```

### Integrity Check (Phase 1 only)

```typescript
dataLayer.integrityCheck(): Promise<Diffs[]>
// Compares Dexie vs PocketBase for every table.
// Logs discrepancies to PocketBase collection: sync_integrity_logs
```

---

## Sync Engine (new file: `src/lib/sync-engine.ts`)

### Outbox Processor

```typescript
class SyncEngine {
	// Process all pending queue items in order
	async drainOutbox(): Promise<void>;

	// Pull changes from server since last token
	async pullChanges(): Promise<void>;

	// Full sync cycle
	async sync(): Promise<void> {
		await this.drainOutbox(); // push local changes
		await this.pullChanges(); // pull remote changes
	}
}
```

### Drain Logic

```
For each pending queue item (sorted by timestamp):
  1. Mark status: 'syncing'
  2. Execute PocketBase op (create/update/delete)
  3. On success: mark status: 'synced', set _synced: true on Dexie record
  4. On failure: increment retries, set status: 'failed'
     - If retries < 5: will retry next cycle
     - If retries >= 5: log error, keep as 'failed' for manual inspection
```

### Pull Logic

```
1. Get last_sync_token from SyncMeta table
2. Send token to PocketBase (or custom endpoint)
3. Receive changes since token:
   - New records → upsert into Dexie
   - Updated records → update Dexie (only if remote is newer)
   - Deleted records → remove from Dexie
4. Update last_sync_token
```

### Trigger Points

- **On connectivity change:** `window.addEventListener('online', () => engine.sync())`
- **Periodic pull:** Every 30s while online + tab visible (respect visibility API)
- **RT bridge:** PocketBase SSE events → Dexie upsert (bypasses queue for incoming changes)
- **Manual:** User pulls to refresh

---

## Phase 1: Shadow Mode Implementation

### Phase 1A: Foundation (~1 week)

| Task | Description                                                            |
| ---- | ---------------------------------------------------------------------- |
| T1   | Install Dexie.js: `pnpm add dexie`                                     |
| T2   | Create `src/lib/db/schema.ts` — Dexie DB definition with all tables    |
| T3   | Create `src/lib/db/bootstrap.ts` — pull all PocketBase data into Dexie |
| T4   | Add bootstrap call to app init (after auth)                            |
| T5   | Create `src/lib/data-layer.ts` — read ops, delegate to Dexie           |

### Phase 1B: Dual-Write Wrapper (~3 days)

| Task | Description                                                               |
| ---- | ------------------------------------------------------------------------- |
| T6   | Add write ops to data layer: write to Dexie + PB simultaneously           |
| T7   | Update `habits.svelte.ts` to use `dataLayer` for all reads and writes     |
| T8   | Update `tasks.svelte.ts` to use `dataLayer` for all reads and writes      |
| T9   | Update UI components if they call PocketBase directly (audit for escapes) |

### Phase 1C: Sync Queue (~3 days)

| Task | Description                                                           |
| ---- | --------------------------------------------------------------------- |
| T10  | Create `src/lib/db/sync-queue.ts` — enqueue/dequeue/replay operations |
| T11  | Wire data layer writes to also enqueue sync ops                       |
| T12  | Create `src/lib/sync-engine.ts` — outbox drain + pull                 |
| T13  | Wire connectivity + visibility listeners to sync engine               |

### Phase 1D: RT Bridge (~2 days)

| Task | Description                                                       |
| ---- | ----------------------------------------------------------------- |
| T14  | PocketBase SSE subscription → Dexie upsert (real-time stay alive) |
| T15  | Ensure RT updates don't create duplicate sync queue entries       |

### Phase 1E: Integrity & Safety (~2 days)

| Task | Description                                                       |
| ---- | ----------------------------------------------------------------- |
| T16  | Build `dataLayer.integrityCheck()` — diff Dexie vs PocketBase     |
| T17  | Create `sync_integrity_logs` PocketBase collection                |
| T18  | Build `/app/debug/sync` page showing discrepancies + queue status |
| T19  | Add `USE_DEXIE_READS` feature flag for instant rollback           |

---

## Phase 2: Cutover (after Phase 1 validated)

| Task | Description                                                     |
| ---- | --------------------------------------------------------------- |
| T20  | Remove direct PocketBase writes from data layer                 |
| T21  | Writes now: Dexie → sync queue → background sync → PocketBase   |
| T22  | Keep integrity checker running for 1 more week                  |
| T23  | After confidence: remove integrity checker, remove feature flag |

---

## Testing Strategy

Every store action gets a test following TDD:

1. **Unit tests for data layer** — mock Dexie, verify reads/writes
2. **Unit tests for sync queue** — enqueue, replay, retry, max retries
3. **Unit tests for sync engine** — mock PocketBase, verify drain + pull
4. **Store integration tests** — stores call data layer, verify state updates
5. **Offline simulation tests** — disconnect, mutate, reconnect, verify sync

Test commands:

```bash
pnpm test:unit -- src/lib/db/
pnpm test:unit -- src/lib/stores/
```

---

## Rollback Plan

If anything goes wrong:

1. Set `USE_DEXIE_READS = false` in data layer
2. App reverts to PocketBase reads/writes
3. Dexie data is preserved (not deleted) for diagnostics
4. Fix issue, toggle flag back, verify integrity checker passes

No data loss. PocketBase has every write from Phase 1.

---

## Open Questions (for later)

1. **Custom sync endpoint on PocketBase** — Current PocketBase API doesn't support token-based delta queries natively. We either need a PocketBase hook/extension for `GET /api/sync?since=<token>`, or a secondary endpoint. Likely a PocketBase JS hook.
2. **Conflict visualization** — If two devices edit the same task while offline, LWW means one wins silently. Do we surface conflicts in a "conflict log" UI?
3. **Large initial bootstrap** — Heavy users with years of data. Bootstrap might be slow. Consider chunked pull + progress indicator on first launch.

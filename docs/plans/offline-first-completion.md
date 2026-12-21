# Offline-First Completion Plan

> **Branch:** `feat/offline-first` (29 commits ahead of main; 2 are unrelated notification work: `663e4e1`, `1f92d70`)
> **Reviewed by:** Claude Fable 5, 2026-06-11
> **Status:** Phase 1 shadow mode mostly built, 118 unit tests passing. **Not mergeable yet** — blockers below.

## Blocking defects

| #   | Severity     | Defect                                                                                                                                                                                                                                                                         | Where                                                                                                                      |
| --- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| B1  | **Critical** | Cross-account data leak: logout only calls `stopRTBridge()`. Dexie never cleared, `syncEngine.stop()` never called, `bootstrapped` flag is global not per-user, reads have no `userId` filter. User B sees user A's data; user A's pending queue drains under B's token.       | `src/lib/stores/auth-pocketbase.svelte.ts` (onChange), `src/lib/db/data-layer.ts` (all reads), `src/lib/db/bootstrap.ts:5` |
| B2  | **Critical** | Queue replays already-synced dual-writes → server duplicates. Only `completeHabit` captures the queue id and marks it synced after direct PB success. All other creates leave `pending` items that `drainOutbox()` re-POSTs; replayed deletes 404 → retry ×5 → `failed` noise. | `src/lib/db/data-layer.ts`, `src/lib/sync-engine.ts:drainOutbox`                                                           |
| B3  | **Critical** | No LWW. `pullChanges()` and the RT bridge do unconditional `put` — dirty local records (`_synced:false`) are clobbered by stale remote state → offline edits lost.                                                                                                             | `src/lib/sync-engine.ts:pullChanges`, `src/lib/db/rt-bridge.ts`                                                            |
| B4  | **High**     | Remote deletes never propagate via pull (`updatedAt > token` can't express deletions; RT covers them only while connected).                                                                                                                                                    | `src/lib/sync-engine.ts:pullChanges`                                                                                       |
| B5  | **High**     | Offline ID lifecycle: drained creates get a server ID but local client-UUID record is only marked `_synced` — next pull inserts server copy as second row; FKs never remapped. Offline deletes impossible (rethrow + restore).                                                 | `src/lib/sync-engine.ts:drainOutbox`, `src/lib/db/data-layer.ts`                                                           |
| B6  | **High**     | Bootstrap drops fields: habits lose `orderIndex`, `streak`, `lastCompletedAt`, `startDate/endDate`, `reminder*`, `projectId`; tasks lose `labels`, `effortCount`, `reminderType`; completions lose `completedAt`/`timezoneOffsetInMinutes`.                                    | `src/lib/db/bootstrap.ts`                                                                                                  |
| B7  | **Medium**   | RT bridge writes raw PB records: `completionCount` instead of `count`, PB `updated`/`created` leak in, `_updatedAt = Date.now()` instead of record timestamp, no `localDate` normalization. Three record shapes coexist.                                                       | `src/lib/db/rt-bridge.ts`                                                                                                  |
| B8  | **Medium**   | UI never updates from background sync — RT/pull write to Dexie only; `habits.svelte.ts` loads once. `tasks.svelte.ts:121,160` has own direct PB subscriptions bypassing Dexie.                                                                                                 | stores + `rt-bridge.ts`                                                                                                    |

### Secondary issues

- `USE_DEXIE_READS` is `export const ... = true` — rollback requires redeploy
- Sync token = client clock (`new Date().toISOString()`) — clock skew misses changes
- Pull fallback fetches full lists of all 4 tables every 30s if filtered query throws
- `getTodayProgress()` uses UTC; `completeHabit` hardcodes `timezoneOffsetInMinutes: 0`
- `deleteHabit` doesn't cascade completions in Dexie
- `isSyncing` guard is per-tab; two tabs double-drain the shared IndexedDB
- `sync-engine.ts` lives in `src/lib/`, rest in `src/lib/db/`

## The 10 steps

| Step | Focus                                                                                                            | Fixes     |
| ---- | ---------------------------------------------------------------------------------------------------------------- | --------- |
| 1    | **Single mapper module** — `src/lib/db/mappers.ts`                                                               | B6, B7    |
| 2    | **Queue correctness in data layer** — markSynced on direct PB success, ID remap helper, offline-tolerant deletes | B2, B5    |
| 3    | **Drain-side ID remap and idempotency** — `replaceLocalId` on drain, 404 → synced, Web Locks                     | B5, B2    |
| 4    | **Real LWW + tombstones + server token** — guarded upserts, deletions collection, server-derived token           | B3, B4    |
| 5    | **UI reactivity from Dexie** — `liveQuery` into stores, remove tasks-store PB subscriptions                      | B8        |
| 6    | **Session lifecycle** — wipe Dexie on user switch, scope bootstrap/token per user, userId filter on reads        | B1        |
| 7    | **Runtime feature flag** — localStorage-backed `USE_DEXIE_READS`                                                 | Secondary |
| 8    | **Date/timezone correctness** — local-date helper, real `getTimezoneOffset()`                                    | Secondary |
| 9    | **Offline E2E simulation suite** — vitest with mocked PB transport, 4 scenarios, manual QA                       | All       |
| 10   | **Merge** — shadow mode, flag default true, integrity checker ≥1 week in prod                                    | —         |

Full details in the step-by-step section below.

---

## Step-by-step

### Step 1 — Extract a single mapper module

- **New:** `src/lib/db/mappers.ts` — `pbToHabit/Task/Project/Completion` (move `mapRecord` out of `sync-engine.ts`) + `recordToPBPayload(table, record)` (absorbs `stripInternalFields`, `count`↔`completionCount`, `localDate` date-only normalization).
- **Edit:** `bootstrap.ts`, `sync-engine.ts`, `rt-bridge.ts`, `data-layer.ts` to use it. Bootstrap now maps every field in the `schema.ts` interfaces (B6); RT bridge maps before writing and uses the record's `updatedAt` for `_updatedAt` (B7).
- **Tests:** `src/lib/db/mappers.test.ts` — every `schema.ts` interface key present per table; round-trip strips `id/_synced/_updatedAt`; completion rename both directions; `"2026-06-11 00:00:00.000Z"` → `"2026-06-11"`.
- No Dexie version bump needed (indexes unchanged).

### Step 2 — Queue correctness in the data layer

- **Edit:** `src/lib/db/data-layer.ts`:
  - Every write op: `const qid = await syncQueue.enqueue(...)` + `markSynced(qid)` on direct PB success (B2).
  - **New helper** `replaceLocalId(table, localId, serverId)`: swap primary key **and** rewrite `habitCompletions.habitId`, `tasks/habits.projectId`, plus `recordId`/payloads of still-pending queue items (B5a). Use in create success paths.
  - Deletes: stop rethrowing/restoring on PB failure — keep local delete, leave op queued; treat PB 404 as success (B5b). Cascade habit deletion to completions.
- **Tests:** extend `data-layer.test.ts` — create with PB up leaves zero pending items; PB down leaves exactly one; `replaceLocalId` remaps completion FK + pending queue item; offline delete sticks; habit delete removes completions.

### Step 3 — Drain-side ID remap and idempotency

- **Edit:** `src/lib/sync-engine.ts` (move to `src/lib/db/sync-engine.ts`):
  - Drained `create` success → `replaceLocalId(...)` instead of `markRecordSynced`.
  - Drained `delete` 404 → `markSynced` (idempotent), not `markFailed`.
  - Wrap `sync()` in `navigator.locks.request('paced-sync', ...)` for cross-tab serialization.
- **Tests:** drained create rewires id + FKs and a later pull of the same server record does NOT create a second row; 404 delete marked synced; concurrent `sync()` serialized.

### Step 4 — LWW guard + tombstones + server token

- **New:** `applyRemote(table, mapped)` — skip write if local `_synced === false` or `local._updatedAt >= mapped._updatedAt`. Use in `pullChanges` **and** RT bridge (B3).
- **Tombstones (B4):** new PB collection `deletions` (`recordId`, `table`, `userId`, `created`) written by a hook — **new file** `pb_hooks/deletions.pb.js` (`onRecordAfterDeleteSuccess` on the 4 collections). `pullChanges` queries it since token and deletes matching Dexie rows.
- **Token:** set `last_sync_token` to max server `updatedAt` seen, never `new Date()`. Remove the full-list fallback.
- **Tests:** dirty local survives older remote; clean local overwritten by newer remote; deletion entry removes local row; token == max server timestamp. PB hook: manual test against local PB, documented in PR.

### Step 5 — UI reactivity from Dexie

- **Edit:** `habits.svelte.ts`, `tasks.svelte.ts` — subscribe via Dexie `liveQuery` (or a change-event emitter fired by `applyRemote`/RT bridge); delete the direct PB `subscribe` blocks at `tasks.svelte.ts:121` and `:160` (B8).
- **Tests:** out-of-band Dexie write updates store state; tasks store creates no PB subscription.

### Step 6 — Session lifecycle (B1)

- **Edit:** `auth-pocketbase.svelte.ts` onChange:
  - Logout: `syncEngine.stop()` + `stopRTBridge()`; remember last `userId` in `syncMeta`.
  - Login: if `userId` changed, `await db.delete(); db.open()` before `bootstrap()` (warn if pending queue items would be discarded).
- Scope `bootstrapped` / `last_sync_token` keys per user, or rely on the wipe.
- **Edit:** `data-layer.ts` reads filter by current `userId` (defense-in-depth).
- **Tests:** different-user login wipes and re-bootstraps; logout stops polling; reads exclude foreign `userId` rows.

### Step 7 — Runtime feature flag

- **New:** `src/lib/db/flags.ts` — `useDexieReads()` backed by `localStorage('paced:useDexieReads')`, default true; replaces the const at `data-layer.ts:6`.
- **Edit:** `src/routes/app/debug/sync/+page.svelte` — toggle writes the key + reloads.
- **Tests:** data-layer reads under both flag states.

### Step 8 — Date/timezone correctness

- **Edit:** `data-layer.ts` — `getTodayProgress` and `completeHabit` use the local-date helper from `src/lib/utils/date-utils.ts`, real `getTimezoneOffset()` instead of `0`.
- **Tests:** today-progress with mocked timezone west of UTC at 23:00 local.

### Step 9 — Offline simulation suite + merge gate

- **New:** `src/lib/db/offline-e2e.test.ts` (vitest, mocked PB transport):
  1. Offline create habit → complete it → reconnect → drain → exactly one habit + completion on "PB", FKs remapped, queue empty.
  2. Offline edit + newer server edit → pull → newer wins, no resurrections.
  3. Offline delete → reconnect → gone both sides; remote delete while offline → tombstone removes locally.
  4. Account switch wipes local data.
- **Manual QA** (browser offline mode + Tauri build, results in PR): airplane-mode CRUD, reload offline (persists), reconnect (drains, integrity checker **zero diffs**), two-device RT edit, Reset Local Data recovery.
- **Gate:** `pnpm test:unit` green, integrity zero-diff after QA, empty failed queue in debug panel.

### Step 10 — Merge (still in shadow mode)

- Merge with dual-write on, flag default true. Keep integrity checker ≥1 week in prod.
- **Phase 2 (separate branch):** remove direct PB writes from `data-layer.ts` (queue-only), then remove flag + checker.

---

## Architectural risks

1. **Record-level LWW** — concurrent field edits on two devices: one whole record wins silently. Accepted per spec; conflict-log UI stays open.
2. **Dual-write doubles failure modes** — half this branch's fix commits are dual-write reconciliation bugs. Steps 2/3 mitigate; Phase 2 removes the class.
3. **`updatedAt`-filter pull is not a real delta API** — depends on PB allowing that filter + tombstones for deletes. A true sync API hook remains future work.
4. **iOS PWA IndexedDB eviction** — pending queue items could be lost. Consider `navigator.storage.persist()` at bootstrap.
5. **Demo account** (`auth-pocketbase.svelte.ts:406`) — all visitors share one PB user; their Dexie instances will churn via RT/pull. Exclude demo user from sync start, or accept.
6. **Unrelated commits** `663e4e1`/`1f92d70` (Tauri notifications) ride along — rebase out if unintentional.

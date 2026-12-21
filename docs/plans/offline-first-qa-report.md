# Offline-first QA report — `merge/offline-first`

Date: 2026-12-17
Branch: `merge/offline-first` @ `38855a9` + uncommitted fixes on top
Status: **all checked items green after fixes** — not yet committed or merged

## Environment

| Piece      | Setup                                                                                                           |
| ---------- | --------------------------------------------------------------------------------------------------------------- |
| PocketBase | v0.40.6 (darwin-arm64) fresh database, serving this branch's `pb_migrations/` + `pb_hooks/`                     |
| App        | `pnpm dev` against that PB (`PUBLIC_POCKETBASE_URL=http://127.0.0.1:8090`)                                      |
| Driver     | Playwright (headless Chromium), 2 isolated browser contexts = 2 devices; REST calls against PB for ground truth |
| Accounts   | `qa-alice@test.local`, `qa-bob@test.local` (created/wiped per scenario)                                         |

A second PB (prod, `paced-pb.samuelmf.com`) was only probed read-only: it has **no `deletions` collection yet** (404) — the new migrations have not been deployed.

## Static gates (after fixes)

- `pnpm test:unit` — 216/216 pass (was 217; two `getProjects` cases merged into one visibility test, plus new shared-visibility cases)
- `pnpm check` — 0 errors, 0 warnings
- `pnpm build` — ok
- `pnpm lint` — 0 errors (473 warnings, the pre-existing baseline)

## Runtime scenarios — 78 assertions, all passing

| #   | Scenario                            | What it proves                                                                                                                                                                                                                 |
| --- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 01  | Baseline                            | Login → bootstrap; first pull imports server rows; sync token = max server `updatedAt` in PB format; integrityCheck = 0 diffs                                                                                                  |
| 02  | Online CRUD (UI + store)            | Habit created through the real UI gets the server id + `_synced`; project/task create, update, delete land in both stores; delete writes a tombstone; local == PB (canonical compare)                                          |
| 03  | Offline create                      | Offline habit + completion get UUID ids and FK to each other, 2 ordered queue items, PB untouched; reconnect → online event drains automatically; ids and FKs remapped to server ids; exactly one row each side; queue cleared |
| 04  | Conflict & delete                   | A offline edit vs B online edit → converges, drained edit wins on PB (record-level LWW), no failed items; offline delete drains; tombstone written; **B learns the remote delete on reconnect**                                |
| 05  | Remote delete vs pending local edit | Update on a server-deleted row resolves terminally (no retry loop), local row removed by tombstone, no orphan                                                                                                                  |
| 06  | Account isolation                   | Logout→login other user wipes Dexie and shows only the new user's data; **swap without logout** (session swap) also wipes now; UI shows only current user                                                                      |
| 07  | Feature flag rollback               | Debug-panel toggle writes `paced:useDexieReads=false`, reads come from PB, writes still dual-write, flag back on restores Dexie reads                                                                                          |
| 08  | Shared projects                     | Bob sees Alice's shared project + its task (store, dataLayer, both flag states); Bob can add a task in the shared project; Alice sees Bob's task                                                                               |
| 09  | Debug tools                         | Reset Bootstrap clears the per-user marker; Force Sync reports status                                                                                                                                                          |
| 10  | Reload persistence                  | Offline edit drains; hard reload → no duplicate rows, no re-bootstrap, integrityCheck 0 diffs                                                                                                                                  |

## Defects found and fixed

| #   | Severity | Symptom                                                                                                                                                                                               | Root cause                                                                                                                                                                                                                    | Fix                                                                                                                                    |
| --- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Critical | Creating a project failed (PB row created, local kept UUID id + `_synced:false`, pending queue left → would duplicate on drain). Unit tests passed because Dexie was mocked                           | `replaceLocalId('projects')` runs `where('projectId')` on habits/tasks, but `projectId` wasn't indexed in the Dexie schema → `SchemaError`                                                                                    | `schema.ts` version(2) adds `projectId` index (all stores re-declared)                                                                 |
| D2  | Critical | Remote deletes never propagated on reconnect; every pull logged `Pull deletions failed: 400`                                                                                                          | `deletions` collection had no `created` field, so `created > token` filter 400s (and first pull used `"undefined"`)                                                                                                           | New migration `1757160005_add_deletions_created.js` (autodate `created` + SQL backfill); pull skips the filter when no token           |
| D3  | Critical | Delta pull silently returned nothing for rows updated **later the same day** as the token                                                                                                             | PB stores dates `YYYY-MM-DD HH:MM:SS.sssZ` and compares filter strings lexicographically; the client token was ISO `T` format, and `'T' > ' '` so `updatedAt > token` matched zero same-day rows (measured against PB 0.40.6) | Token stored in PB format (space separator); incoming tokens normalised; fallback filter compares parsed times                         |
| D4  | High     | Shared projects + their tasks invisible in the app (both flag states) — regression vs `main`, which queried `sharedWith ~ email`                                                                      | dataLayer reads and store `liveQuery` filters dropped everything not `userId === me`                                                                                                                                          | dataLayer `getProjects`/`getTasks` and the tasks store derive visibility from `sharedWith` (email) + project membership; tests updated |
| D5  | High     | `integrityCheck` reported every record as a mismatch right after an identical pull (key order + `null` vs `''` + `count` vs `completionCount`) — gate unusable                                        | Raw `JSON.stringify` comparison of raw PB rows vs mapped local rows                                                                                                                                                           | Remote rows mapped with the same `pbTo*` mappers, canonical key-sorted serialisation, null/undefined → `''`                            |
| D6  | Medium   | Offline edit of a task deleted on the server: update retried 5×, stayed `failed` forever; local orphan row                                                                                            | 404 on update treated as retryable failure; tombstone path broken (D2)                                                                                                                                                        | 404 on `update` treated as terminal (marked synced); local row removed by tombstone                                                    |
| D7  | Medium   | Session swapped without an explicit logout (token expiry → other user logs in): previous user's rows stayed in Dexie                                                                                  | `lastUserId` only written on logout                                                                                                                                                                                           | `bootstrap()` records `lastUserId` for the current user                                                                                |
| D8  | Medium   | `initAuth` called from root layout, `/app` layout and login page → `pb.authStore.onChange` handler stacked per mount; `syncEngine.start()` / `startRTBridge()` duplicated listeners and subscriptions | No guard / no teardown                                                                                                                                                                                                        | onChange handler replaced (unsubscribe previous); `start()` and `startRTBridge()` idempotent                                           |
| D9  | Low      | Locally created rows were missing `createdAt`/`updatedAt`/`effortCount` until the next pull                                                                                                           | Create path stored the request payload, not the mapped server record                                                                                                                                                          | Create/update paths `put()` the mapper output of the PB response                                                                       |
| D10 | Low      | `pnpm lint` failed on the branch (CI lint job red): prettier + eslint on `pb_migrations`                                                                                                              | JSVM files use `/// <reference>` and PB globals; not ignored                                                                                                                                                                  | `pb_migrations/` + `pb_hooks/` ignored in prettier & eslint; `docs/coolify-deploys.md` formatted                                       |
| D11 | Low      | Debug panel "Reset Bootstrap" did nothing (`bootstrapped` key, actual key is `bootstrapped:<userId>`)                                                                                                 | Stale key name                                                                                                                                                                                                                | Deletes both legacy and per-user keys                                                                                                  |

## Not covered here

- Offline **reload** via the built PWA + service worker (dev server has no SW; needs a preview-build harness)
- Tauri desktop builds (macOS/Linux/Windows) — notifications + Tauri storage integration
- Multi-tab concurrency (Web Locks serialisation) under stress
- Real two-device conflict where both sides stay offline for days (token age, pruned tombstones — no retention policy exists for `deletions` yet)
- Production PB deploy: `paced-pb.samuelmf.com` still lacks the `deletions` collection (`created` field included in the new migration). `deploy-pocketbase.yml` runs `pb_migrations` on push to main (dev automatic, prod after approval) — must be deployed **before or with** the merge, otherwise tombstone pulls 404 on prod (handled, non-fatal, but remote deletes wouldn't propagate).

## Reproducing

Harness scripts live in `~/.hermes/cache/scratch/paced-qa/` (ephemeral): `qa-lib.mjs`, `01-…` to `10-…`, `check-*.mjs`, `create-users.mjs`, `wipe.mjs`; logs + `results.jsonl` copied to `~/src/paced-qa-artifacts/`.

1. `pocketbase serve --http=127.0.0.1:8090 --dir=pb_data2 --migrationsDir=…/pb_migrations --hooksDir=…/pb_hooks`
2. `PUBLIC_POCKETBASE_URL=http://127.0.0.1:8090 pnpm dev --port 5180`
3. `node create-users.mjs` then `node 01-baseline.mjs` … `node 10-reload-persistence.mjs`

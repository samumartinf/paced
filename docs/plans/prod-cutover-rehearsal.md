# Prod PocketBase cutover rehearsal — 2026-12-21

Goal: prove the `merge/offline-first` `pb_migrations/` + `pb_hooks/` run
cleanly on **real production data** before the prod cutover
(PB 0.29.2 → 0.40.3, `ghcr.io/coollabsio/pocketbase:latest` → repo
Dockerfile, no `pb_migrations` volume → baked migrations).

## Method

- Source: latest prod daily backup (`auto_pb_backup_paced_20261221000000`,
  `data.db` taken 2026-12-21 00:00 UTC; SMTP/backups settings, 2 superusers,
  129 users, 181 habits, 87 projects, 851 tasks, 509 completions, 7 mcp_tokens).
- Restored `data.db` + `auxiliary.db` into a scratch `pb_data`, copied
  `pb_migrations/` (incl. this branch) and `pb_hooks/` from the repo.
- Ran **PocketBase 0.40.3** (same `PB_VERSION` as the deploy Dockerfile)
  with `serve --dir=pb_data --migrationsDir=pb_migrations --hooksDir=pb_hooks`.
- Probed via REST as a temporary superuser added to the copy only.
- Nothing in prod was touched.

## Result

All 8 migrations applied, in order, with no errors:

| migration                        | on prod data                                          |
| -------------------------------- | ----------------------------------------------------- |
| 1757160000_init_schema           | skipped (guard: `habits` exists)                      |
| 1757160001_fix_habits_updated    | skipped (`onUpdate` already true)                     |
| 1757160002_add_deletions         | created `deletions` + unique index                    |
| 1757160003_add_indexes           | 6 indexes added (habits/tasks/projects/completions)   |
| 1757160004_completions_cascade   | no-op (`cascadeDelete` already true on prod)          |
| 1757160005_add_deletions_created | `created` autodate field added                        |
| 1757160006_superuser_mfa_off     | `_superusers` mfa.enabled → false                     |
| 1757160007_habits_updatedat_…    | `habits.updatedAt` onCreate=true; 65 rows backfilled  |

Verified on the migrated copy:

- Row counts unchanged for every collection (users 129, habits 181,
  projects 87, tasks 851, completions 509, mcp_tokens 7).
- Collection options preserved (users OAuth2 provider, SMTP settings, backups
  config `0 0 * * *` / max keep 3, meta, rate limits).
- Superuser password login works (no MFA challenge).
- Delta pull (`updatedAt > token`) returns **181/181** habits; a newly created
  habit gets `updatedAt` set and is immediately delta-visible.
- `onRecordAfterDeleteSuccess` hook writes a `deletions` row (table, recordId,
  userId, created) on habit delete.
- Habit delete cascades to its `habit_completions` and writes tombstones for
  both the habit and each completion.

## Defect found and fixed (prod-only schema drift)

Production's `habits.updatedAt` autodate field had `onCreate=false`
(`onUpdate=true`) — the inverse of the dev export that `init_schema` seeds.
`1757160001` only repairs `onUpdate`, so on prod it early-returns and leaves
`onCreate=false`:

- 65 of 181 prod habits already had `updatedAt = ""`;
- every habit created after cutover would get `updatedAt = ""` → **invisible
  to the delta pull (`updatedAt > token`) on every other device**.

Fixed by `1757160007_habits_updatedat_oncreate_backfill.js`: forces
`onCreate=true && onUpdate=true` and backfills empty `updatedAt` from
`createdAt`. Idempotent on dev.

## Before the actual cutover

- Take a **fresh** manual prod backup right before switching (don't reuse the
  daily one), verify it restores into a scratch dir.
- Point prod Coolify service at the repo Dockerfile, keep the existing
  `/app/pb_data` volume, **turn auto-deploy off** (approval-gated workflow
  only).
- After the first prod deploy: confirm `/api/health`, superuser dashboard
  login, and that `deletions` exists; if the dashboard still asks for an MFA
  code, restart the container once (collection cache reload).
- Note: prod `meta.appURL` is still `http://localhost:8090` — set it to
  `https://paced-pb.samuelmf.com` (affects links in emails).

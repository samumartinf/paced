# pb_migrations

PocketBase schema migrations. Files here are applied automatically when
the server starts (`pocketbase serve` runs pending migrations), and they
ship inside the Docker image (`deploy/pocketbase.Dockerfile`), so a
schema change + `git push` is a deployment.

## What is in git

| Migration | Purpose |
|---|---|
| `1757160000_init_schema.js` | Bootstraps a **fresh** database from the exported live schema (12 collections). **Guarded**: no-ops when the app schema already exists — it will never overwrite a live schema. This is what makes a new dev instance self-provision. |
| `1757160001_fix_habits_updated_autodate.js` | `habits.updatedAt` had `onUpdate=false` — habit edits never bumped it, so the offline delta sync (`updatedAt > token`) silently missed every habit update. Flips it to `onUpdate=true`. |
| `1757160002_add_deletions.js` | The tombstone collection for offline-first deletes. Reads are scoped per user (`listRule: userId = @request.auth.id`); writes only via the hook. |
| `1757160003_add_indexes.js` | The live schema had zero indexes; adds `userId` indexes on the owner collections and `(habitId)`, `(habitId, localDate)` on completions. |
| `1757160004_completions_cascade_delete.js` | `habit_completions.habitId` → `onDelete=cascade`: deleting a habit removes its completions (previously left orphan rows) and tombstones both. |

All migrations were verified end-to-end against real PocketBase binaries
(v0.29.2 and v0.40.3) on a fresh database: schema state, API rules,
indexes, tombstone hook firing (including cascade deletes) and
per-user access scoping.

## Adding a schema change

Create migrations with the PB CLI (`pocketbase migrate create <name>`)
or write the JS by hand, commit, push. CI deploys the **dev** instance
automatically; production deploys after your approval (see
`.github/workflows/deploy-pocketbase.yml`).

JSVM notes (learned the hard way, verified empirically):

- Hook files: no file-top-level `const` — pooled runtimes don't share
  them with callbacks (`ReferenceError` at runtime).
- Record events expose `e.record`, not `e.collection` — use
  `e.record.collection().name`.
- Collection-level indexes can't reference the implicit `created`
  system column on PB >= 0.23.
- The generic API error "required relation reference" can mask a hook
  error — run `pocketbase serve --dev` and read the last indented line
  for the real cause.

## Local verification (before pushing schema changes)

```sh
# get a matching PB binary
curl -fsSLO https://github.com/pocketbase/pocketbase/releases/download/v0.40.3/pocketbase_0.40.3_linux_amd64.zip
# unzip in a scratch dir with pb_migrations/ + pb_hooks/ copies, then:
./pocketbase migrate up --dir=pb_data --hooksDir=pb_hooks --migrationsDir="$PWD/pb_migrations"
./pocketbase serve   # migrations auto-run on serve; test against http://127.0.0.1:8090
```

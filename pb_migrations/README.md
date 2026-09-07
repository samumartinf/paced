# pb_migrations

PocketBase schema migrations. Files here are applied automatically when
the server starts (`pocketbase serve` runs pending migrations), and they
ship inside the Docker image (`deploy/pocketbase.Dockerfile`), so a
schema change + `git push` is a deployment.

## Capturing the current live schema (one-time TODO)

The live instance's collections were created via the admin UI, so they
are not yet in git. To make the database rebuildable:

1. Admin UI (https://paced-pb.samuelmf.com/_/) → Settings → **Export
   collections** → download the JSON.
2. Create a new migration file here, e.g. `1730000000_init.js`, using the
   exported JSON with `app.importCollections(json, false)` in the `up`
   handler (check the import API against your PocketBase version).
3. Test locally against a throwaway `pb_data` before committing, then
   push — CI deploys it like any other change.

## Adding a schema change afterwards

Create migrations with the PB CLI (`pocketbase migrate create <name>`)
or write the JS by hand, commit, push. CI redeploys automatically.

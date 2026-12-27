# Coolify deploys (PocketBase dev + prod)

How the hosted PocketBase instances (`paced-pb-dev.samuelmf.com`,
`paced-pb.samuelmf.com`) are built and deployed. The pipeline lives in
`.github/workflows/deploy-pocketbase.yml`; the image in
`deploy/pocketbase.Dockerfile`.

The image bakes `pb_hooks/` and `pb_migrations/` from this repo next to
`/app/pb_data` (a Coolify volume). Deploying a new commit therefore applies any
new migrations and reloads the hooks on the next boot. `PB_VERSION` is pinned in
the Dockerfile — bump it deliberately, let it go to dev first, then approve prod.

## One-time Coolify setup

Two Coolify apps on `https://coolify.samuelmf.com`:

| App             | Domain                      | Health check      |
| --------------- | --------------------------- | ----------------- |
| `paced:dev-pb`  | `paced-pb-dev.samuelmf.com` | `GET /api/health` |
| `paced:prod-pb` | `paced-pb.samuelmf.com`     | `GET /api/health` |

For each app:

1. **Build pack**: Dockerfile. Repository: this repo, branch `main`, Dockerfile
   path `deploy/pocketbase.Dockerfile`. Base directory `/`.
2. **Persistent storage**: mount a volume at `/app/pb_data`
   (prod: the existing pb_data volume; dev: a fresh one).
3. **Domain**: set the table above, port `8090`, and let Coolify handle TLS
   (Traefik). The proxy must forward `X-Forwarded-For` — the people lookup
   trusts the _last_ hop it appends.
4. **Environment** (optional, PocketBase settings can also be set in the admin
   UI): `PB_SENDMAIL_*` / SMTP for OTP mail, `PUBLIC_POCKETBASE_URL` on the web
   app side. Keep `--migrationsDir` / `--hooksDir` at their defaults: the image
   ships them as `/app/pb_hooks` and `/app/pb_migrations` (siblings of
   `pb_data`), which is where PocketBase looks.
5. **Health check**: enable it against `/api/health`; the workflow polls the same
   URL after a deploy.

Note the record of the app UUIDs — the workflow needs them as repository
variables (below).

## GitHub configuration

Secrets and variables used by `deploy-pocketbase.yml`
(Settings → Secrets and variables → Actions):

| Kind     | Name                       | Value                                         |
| -------- | -------------------------- | --------------------------------------------- |
| Secret   | `COOLIFY_API_TOKEN`        | Coolify API token (Bearer), Team → API tokens |
| Variable | `COOLIFY_PB_DEV_APP_UUID`  | Coolify app UUID of `paced:dev-pb`            |
| Variable | `COOLIFY_PB_PROD_APP_UUID` | Coolify app UUID of `paced:prod-pb`           |

A job is inert (skips with a notice) while its app UUID is unset, so an
unconfigured repo is safe.

## What happens on a change

- **Push to `main` touching** `pb_hooks/**`, `pb_migrations/**`,
  `deploy/pocketbase.Dockerfile` or `deploy/pocketbase-entrypoint.sh`:
  `deploy-dev` runs. It calls the Coolify deploy API
  (`POST /api/v1/deploy?uuid=…&force=true`), polls the deployment for up to 15
  minutes, then waits up to 5 minutes for `https://paced-pb-dev.samuelmf.com/api/health`.
- **Production** never deploys from a push. Run the workflow manually:

  Actions → _Deploy PocketBase_ → _Run workflow_ → `target = prod`.

  That deploys **dev first**, then, only if dev came up healthy, `deploy-prod`
  (GitHub environment `production`). The manual dispatch is the approval gate.

## Verifying a deploy

1. The workflow run is green and its "Wait for … healthy" step printed the
   health line.
2. `curl -fsS https://paced-pb-dev.samuelmf.com/api/health` → `200`.
3. In the PocketBase admin UI (Settings → Import collections) the expected
   collections from the latest migration exist (e.g. `deletions.projectId`,
   `project_members`), and Logs show no migration/hook errors.
4. For hooks: the log line on boot, e.g. `deletions_project: rules updated` or
   `habit_completions` route registered — PocketBase logs migrations at startup.

## Rolling back

Coolify keeps the previous image per app: redeploy the previous deployment from
the app's _Deployments_ tab (or re-run the workflow from the last good commit).
Migrations are one-way — a rollback of the image does not undo a schema change,
so treat a migration as append-only and ship a corrective migration instead of
downgrading when data was written.

## If a deploy fails

- **`COOLIFY_API_TOKEN secret is not set`** — add the secret.
- **`no deployment_uuid in Coolify response`** — the UUID variable is wrong or
  the token lacks access to that app; `curl` the response in the run log.
- **Deployment `failed`** — the run log prints the last 100 lines of the Coolify
  deployment JSON; the app's _Logs_ tab in Coolify has the container output
  (migration errors, `unable to open database file` = volume/permissions).
- **Health never returns** — check the container log: a hook syntax error stops
  PocketBase at boot; fix forward on `main` (dev redeploys automatically) before
  dispatching prod again.

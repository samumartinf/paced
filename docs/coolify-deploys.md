# Coolify deploy wiring (interim step of the infra endgame)

Part of the infra endgame (see `docs/plans/` for the full picture):
right-sized Hetzner box running PocketBase + personal-site behind Caddy,
PWA on Vercel, Obsidian on official Sync, Coolify eventually replaced by
a compose stack in git. **This document covers the interim step**: making
deploys to the existing Coolify instance automatic, before that migration.

## What is automated

| What                          | How                                                                                                                                                                                              |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| PocketBase hooks + migrations | `deploy/pocketbase.Dockerfile` builds PB with `pb_hooks/` and `pb_migrations/` baked in; `.github/workflows/deploy-pocketbase.yml` deploys **dev** on push to `main` and **prod** after approval |
| PWA frontend                  | Vercel — already automatic, nothing to do here                                                                                                                                                   |
| personal-site                 | same webhook pattern, applied in the site's own repo (snippet below)                                                                                                                             |

## The promote flow

```
push to main (pb_* paths)
  └─> CI: deploy DEV  (paced-pb-dev.samuelmf.com)  — automatic

manual: Actions -> "Deploy PocketBase" -> Run workflow, target=prod
  └─> CI: deploy DEV, then deploy PROD (paced-pb.samuelmf.com)
```

Both jobs health-check their instance (`/api/health`, 5 min budget) and
fail loudly if it doesn't come back.

## One-time setup

### 1. Create the dev PocketBase in Coolify

New resource from **this repo**, Dockerfile `deploy/pocketbase.Dockerfile`:

- Domain: `paced-pb-dev.samuelmf.com` (Coolify proxy handles TLS)
- New **empty** volume mounted at `/app/pb_data` — on first start the
  `init_schema` migration provisions the full schema automatically
- Nothing else; it should be disposable (delete the volume to reset it)

Optional but recommended once: restore a production backup into the dev
volume (Admin UI → Backups) to rehearse the production upgrade on real
data before touching prod.

### 2. Point production at the repo image

In Coolify, create the production PB as an **application** (not a compose
service) from this repo with `deploy/pocketbase.Dockerfile`, branch
`main`, domain `paced-pb.samuelmf.com`, port `8080`, health check
`/api/health`, and attach the **existing** `pb_data` volume:

- the legacy compose service `pocketbase-paced` created docker volumes
  `eo4c4cokggs8kogs80sskows_pocketbase-data` (and `…_pocketbase-hooks`,
  no longer needed — hooks ship in the image);
- add a persistent storage on the new app with volume name
  `eo4c4cokggs8kogs80sskows_pocketbase-data`, mount path `/app/pb_data`;
- stop the old service (`POST /api/v1/services/{uuid}/applications/{app_uuid}/stop`)
  **before** deploying the new app: both would otherwise claim the same
  Traefik router for the domain. Keep the old service (stopped) until the
  new one is verified — deleting a compose service can remove its volumes;
- the legacy image ran as root, so the volume is root-owned. The image's
  entrypoint chowns `/app/pb_data` to `pb` and drops privileges via
  `su-exec`, so the existing volume works without manual chowning.

Note: the image ships PocketBase **0.40.3** while prod currently runs
0.29.2 — the first prod deploy is also a PB upgrade, which is exactly
why dev exists: rehearse it there first (ideally with the restored
backup), then approve prod.

### 3. Coolify API token, app uuids, approval gate

- Coolify → Keys & Tokens → API tokens: create a token with deploy
  permission.
- Repo → Settings → Secrets and variables → Actions:
  - secret `COOLIFY_API_TOKEN` = that token
  - variable `COOLIFY_PB_DEV_APP_UUID` = Coolify uuid of `paced:dev-pb`
  - variable `COOLIFY_PB_PROD_APP_UUID` = Coolify uuid of `paced:prod-pb`
- Repo → Settings → Environments → **production** (exists; the
  required-reviewer rule is not available for private repos on this
  plan, so it carries no protection rules).
- Prod deploys are gated by the manual `workflow_dispatch` with
  `target=prod` — the workflow is the only deployer.
- The workflow calls `POST /api/v1/deploy?uuid=<app>&force=true` with the
  bearer token, polls `GET /api/v1/deployments/<uuid>` until
  `finished`/`failed`, then health-checks the instance. Coolify's own
  auto-deploy must be **off** on the prod app (it would bypass the gate).

### 4. Trigger once manually

`workflow_dispatch` in the Actions tab; watch both health-check steps.
Subsequently: pushes touching `pb_hooks/**`, `pb_migrations/**` or the
Dockerfile deploy dev automatically; other pushes don't touch the
backend.

## Caveats

- **This repo is private + unpushed at the time of writing.** The
  workflow is armed but inert until the branch merges to `main` and is
  pushed to `origin` (explicit approval required per repo policy).
- **Single-container restart**: Coolify stops the old container before
  starting the new one, so there is a short downtime window on each
  deploy. Acceptable today; the compose/Caddy endgame does not change
  this for a single PB instance.
- **Schema migration safety**: pending migrations run on container
  start. The migrations in `pb_migrations/` are guarded and were
  verified end-to-end locally against real PB binaries (see
  `pb_migrations/README.md`); follow the same procedure for new ones.
- **PB version pinning**: `PB_VERSION` in the Dockerfile is deliberate.
  Bump it, let dev verify it, then approve prod — never as a side
  effect of a hooks deploy.

## personal-site (samuelmf.com)

Same pattern, in the site's own repo — add to
`.github/workflows/deploy.yml`:

```yaml
- name: Trigger Coolify deploy webhook
  run: curl -fsS --max-time 30 -X POST "${{ secrets.COOLIFY_DEPLOY_WEBHOOK }}"
```

with the site resource's deploy webhook URL as the
`COOLIFY_DEPLOY_WEBHOOK` secret.

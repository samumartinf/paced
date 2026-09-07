# Coolify deploy wiring (interim step of the infra endgame)

Part of the infra endgame (see `docs/plans/` for the full picture):
right-sized Hetzner box running PocketBase + personal-site behind Caddy,
PWA on Vercel, Obsidian on official Sync, Coolify eventually replaced by
a compose stack in git. **This document covers the interim step**: making
deploys to the existing Coolify instance automatic, before that migration.

## What is automated

| What | How |
|---|---|
| PocketBase hooks + migrations | `deploy/pocketbase.Dockerfile` builds PB with `pb_hooks/` and `pb_migrations/` baked in; `.github/workflows/deploy-pocketbase.yml` triggers Coolify on push to `main` |
| PWA frontend | Vercel — already automatic, nothing to do here |
| personal-site | same webhook pattern, applied in the site's own repo (snippet below) |

## One-time setup (Coolify side)

1. **Make the PB resource build from this repo.** In Coolify, the
   PocketBase resource must use this repo as its source with Dockerfile
   `deploy/pocketbase.Dockerfile` (instead of a plain image), keeping the
   existing persistent volume mounted at `/app/pb_data`. Data is not in
   the image; only hooks/migrations are.
   - Before switching, note the PB version your live instance runs
     (admin UI footer, or `GET /api/health`) and set `PB_VERSION` in
     `deploy/pocketbase.Dockerfile` to match — the image should not
     upgrade PocketBase as a side effect of a hooks deploy.
2. **Copy the deploy webhook.** Resource → Webhooks → *Deploy Webhook
   URL* (looks like `https://coolify.samuelmf.com/webhook/deploy/...`).
3. **Add the GitHub secret.** Repo → Settings → Secrets and variables →
   Actions → `COOLIFY_PB_DEPLOY_WEBHOOK` = that URL.
4. **Trigger once manually** (`workflow_dispatch` in the Actions tab) and
   watch the health-check step — it polls `/api/health` for up to 5 min.

After that: a push that touches `pb_hooks/**` or `pb_migrations/**`
deploys automatically. Other pushes do not touch the backend.

## Caveats

- **This repo is private + unpushed at the time of writing.** The
  workflow is armed but inert until the branch merges to `main` and is
  pushed to `origin` (explicit approval required per repo policy).
- **Single-container restart**: Coolify stops the old container before
  starting the new one, so there is a short downtime window on each
  deploy. Acceptable today; the compose/Caddy endgame does not change
  this for a single PB instance.
- **Schema migration safety**: pending migrations in `pb_migrations/`
  run on container start. Test migrations locally against a throwaway
  `pb_data` first (see `pb_migrations/README.md`).

## personal-site (samuelmf.com)

Same pattern, in the site's own repo — add to
`.github/workflows/deploy.yml`:

```yaml
- name: Trigger Coolify deploy webhook
  run: curl -fsS --max-time 30 -X POST "${{ secrets.COOLIFY_DEPLOY_WEBHOOK }}"
```

with the site resource's deploy webhook URL as the
`COOLIFY_DEPLOY_WEBHOOK` secret.

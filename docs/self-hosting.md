# Self-hosting Paced

Paced's backend is [PocketBase](https://pocketbase.io). This repository is the
single source of truth for the backend: the collections, API rules and server
hooks live in `pb_migrations/` and `pb_hooks/`, and PocketBase applies them
itself. There is **no schema file to import** — migrations create everything,
and upgrading applies new migrations automatically.

## Quick start (Docker Compose)

Requires Docker with the Compose plugin.

```bash
# PocketBase API + the web app (multi-arch images from GHCR)
docker compose up -d

# Create the admin account (PocketBase admin UI + CLI)
docker compose exec pocketbase pocketbase superuser upsert you@example.com 'a-strong-password'

# Open:
#   http://localhost:8081   — Paced web app
#   http://localhost:8090/_/ — PocketBase admin UI
```

Then point the apps at your server (below).

Environment variables (`docker-compose.yml`):

| Variable               | Default                 | Meaning                                                                        |
| ---------------------- | ----------------------- | ------------------------------------------------------------------------------ |
| `PACED_VERSION`        | `latest`                | Image tag for both `paced-pb` and `paced-web` (e.g. `v0.1.37`)                 |
| `PACED_POCKETBASE_URL` | `http://localhost:8090` | URL the **browser** uses to reach PocketBase (set it to your public https URL) |
| `PB_PORT`              | `8090`                  | Host port for PocketBase                                                       |
| `WEB_PORT`             | `8081`                  | Host port for the web app                                                      |

Data lives in the `pb_data` volume. `docker compose down` keeps it;
`docker compose down -v` deletes it.

### Upgrading

```bash
PACED_VERSION=v0.1.38 docker compose pull
PACED_VERSION=v0.1.38 docker compose up -d
```

New migrations in the image run on start. Take a `pb_data` backup first.

### Backups and restore

- PocketBase is a single SQLite database under `pb_data/`. Either copy the
  volume, or enable **Settings → Backups** in the admin UI (scheduled backups,
  also stored in `pb_data`).
- **Test a restore** after your first backup: stop the stack, replace the
  volume's contents with the backup's `data.db` + `auxiliary.db`, start again,
  and check a habit is still there.

## Manual install (your own PocketBase)

Any PocketBase **v0.40.x** works (pinned: see `deploy/pocketbase.Dockerfile`).

1. Download the binary for your platform from
   [pocketbase.io](https://pocketbase.io/docs/).
2. Put this repository's `pb_migrations/` and `pb_hooks/` next to `pb_data/`:
   ```
   my-paced/
   ├── pocketbase
   ├── pb_hooks/        # from this repo
   ├── pb_migrations/   # from this repo
   └── pb_data/         # created by PocketBase
   ```
3. `./pocketbase superuser upsert you@example.com 'a-strong-password'`
4. `./pocketbase serve --http=127.0.0.1:8090` — migrations run on first start.

## Pointing the apps at your server

**In the app (recommended):** on the sign-in screen choose **Use my own
server**, enter your PocketBase address and press Connect. Paced checks
`/api/health`, requires **https://** (plain `http://` is accepted only for
`localhost` and local-network addresses) and stores the server on the device.
Each server gets its own local database, so switching never mixes data. The
same control is in **Settings → Data → Server**. This is how the App Store /
Play / desktop builds use a self-hosted server without a rebuild.

**Web image, at runtime:** the `paced-web` container writes `/config.js` from
`PACED_POCKETBASE_URL` on start — no rebuild needed.

**At build time (optional):** `PUBLIC_POCKETBASE_URL=https://your-pocketbase pnpm build`
sets the default when no server is chosen in the app.

## Email / OTP sign-in and OAuth

- Sign-in in Paced is a one-time email code (OTP). Configure SMTP in the
  PocketBase admin UI (**Settings → Mail settings**) so codes can be sent.
  Without SMTP, create users from the admin UI or use OAuth.
- **Google (optional):** create an OAuth client (Google Cloud Console) and add
  it in the admin UI under **Settings → Collections → users → Options →
  OAuth2**, redirect URI `https://<your-pocketbase-host>/api/oauth2-redirect`.
- **Disable public sign-up:** in the admin UI open the `users` collection and
  clear its Create rule. Users can then only be created by you or through
  configured OAuth.

## Demo login (optional, for app-store review)

Credentials are injected at **build time** only and never committed:

```bash
PUBLIC_DEMO_EMAILS=review@example.com
PUBLIC_DEMO_EMAIL=review@example.com
PUBLIC_DEMO_PASSWORD=...
```

With these unset, the demo flow is disabled.

## Sharing and the people lookup

Sharing a project stores the other person's email address in `projects.sharedWith`.
That works with no extra setup — visibility is an email match, so it also works
before the other person has signed up.

The Share sheet also offers a name lookup: `POST /api/paced/people/lookup`
tells it whether an account exists for an exact email and, if so, its display
name. It is a PocketBase JS hook (`pb_hooks/people_lookups.pb.js`); the
`people_lookups` collection comes from migration `1757160009_people_lookups.js`
(created automatically). It requires a signed-in user, accepts exact full
addresses only, and answers `{"found":true,"name":"…"}` or `{"found":false}`.
Rate limits: **20/hour per user**, **60/hour per IP**; every lookup is logged
and pruned after 30 days. Without the hook the app still works — the sheet
falls back to the email's local part.

## MCP worker (optional, AI assistants)

The MCP worker is separate from PocketBase — see
[`mcp-worker/README.md`](../mcp-worker/README.md). It needs its own deployment
and an admin token for the PocketBase it talks to.

## Notes

- **HTTPS** is required for every public server (the apps refuse plain `http`
  except on local networks). Put PocketBase and the web app behind a reverse
  proxy (Caddy, Traefik, nginx) for TLS.
- **Upgrades**: each migration is safe to run twice and safe while older app
  versions are still installed.

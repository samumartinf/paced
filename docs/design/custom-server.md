# Custom server ("Use my own server") — HOST-2

**Goal.** A self-hoster can point the **same store apps** (iOS, Android, desktop)
and the web app at their own PocketBase server — no rebuild, no fork.

## Resolution order

The backend URL is resolved at runtime, in this order:

1. `localStorage["paced_server_url"]` — set from the sign-in screen
   ("Use my own server") or Settings → Data → Server. Cleared by "Use the
   default server".
2. `window.__PACED_CONFIG__.pocketbaseUrl` — written by `static/config.js`,
   which a Docker entrypoint / reverse proxy can overwrite so a self-hosted
   **web** image is configurable without rebuilding.
3. `PUBLIC_POCKETBASE_URL` — build-time default (the hosted server for store
   builds).

`src/lib/pocketbase.ts` and `src/lib/db/schema.ts` read the resolved URL at
module load; changing servers clears the auth store and reloads the page so
both are rebuilt against the new server.

## Validation

- `normalizeServerUrl()` accepts `host`, `https://host`, trailing `/`, or a
  pasted `/api`; rejects non-http(s).
- **HTTPS required** unless the host is local: `localhost`, `127.0.0.0/8`,
  `::1`, `*.local`, `10/8`, `172.16/12`, `192.168/16` (self-hosters on a LAN
  can use plain http).
- On connect we `GET <url>/api/health` (5 s timeout) and require a PocketBase
  health payload before saving.

## Local data isolation

Each server gets its own IndexedDB database:

- default server → `PacedDB` (unchanged — existing installs keep their data)
- any custom server → `PacedDB_<fnv1a(url)>`

Switching servers therefore never mixes or deletes another server's data.
Logging out / deleting an account wipes only the active server's database
(SEC-5).

## Where it shows up

- **Sign-in screen**: current server + "Use my own server" → address field →
  Connect (validates, health-checks, saves, reloads).
- **Settings → Data → Server**: active server + same control.

## Out of scope here

- Self-host packaging (docker-compose, published images, migrations-only
  schema) — HOST-1.
- The MCP worker does not follow a custom server (it is hosted per instance).
- Switching servers while edits are queued: the queue belongs to the old
  server's database and stays there; the dialog in SYNC-4/SEC-5 covers logout
  first.

# Self-hosting Paced

Paced uses [PocketBase](https://pocketbase.io) as its backend. Any PocketBase v0.23+ instance works.

## 1. Run PocketBase

```bash
# download from https://pocketbase.io/docs/ then:
./pocketbase serve --http=127.0.0.1:8090
```

## 2. Import the schema

1. Open the admin UI at `http://127.0.0.1:8090/_/` and create an admin account.
2. Go to **Settings → Import collections** and import [`pb_schema.json`](../pb_schema.json) from this repository.
3. Review the API rules — they are user-scoped (`userId = @request.auth.id`), so your data stays yours.

## 3. Configure OAuth (optional)

### Sign in with Google

1. Create an OAuth Client ID in the [Google Cloud Console](https://console.cloud.google.com/apis/credentials).
2. In the PocketBase admin UI, add a Google OAuth2 provider under **Settings → Collections → users → Options → OAuth2** and paste the client ID/secret.
3. Set the redirect URI to:

   ```
   https://<your-pocketbase-host>/api/oauth2-redirect
   ```

### Email / OTP

The schema includes an OTP-based email login. Configure an SMTP provider in **Settings → Mail settings** so PocketBase can deliver one-time passwords.

## 4. Point the app at your instance

```bash
cp .env.example .env
# set PUBLIC_POCKETBASE_URL to your instance
PUBLIC_POCKETBASE_URL=https://your-pocketbase-instance.example.com
```

- Web/PWA: `pnpm build` bakes the URL into the bundle (see your host, e.g. Vercel, for env settings).
- Desktop/mobile: `pnpm tauri build` reads the same variable at build time.

## 5. Demo login (optional, for app-store review)

If you publish to the Apple App Store you may want a review demo account. Credentials are injected at **build time** only and never committed:

```bash
PUBLIC_DEMO_EMAILS=review@example.com
PUBLIC_DEMO_EMAIL=review@example.com
PUBLIC_DEMO_PASSWORD=...
```

With these unset, the demo flow is disabled entirely.

## 6. Sharing and the people lookup

Sharing a project stores the other person's email address in `projects.sharedWith`. That works with no extra setup — visibility is an email match, so it also works before the other person has signed up.

The Share sheet also offers name lookup: `POST /api/paced/people/lookup` tells it whether an account exists for an exact email and, if so, its display name. It is a PocketBase JS hook and needs two things:

1. the `pb_hooks/` folder (`pb_hooks/people_lookups.pb.js`) next to the PocketBase binary — PocketBase loads it on start;
2. the `people_lookups` collection from migration `1757160009_people_lookups.js`. If you imported `pb_schema.json` instead of running migrations, create it by hand with superuser-only API rules.

The hook requires a signed-in user, accepts exact full email addresses only, and answers `{"found":true,"name":"…"}` or `{"found":false}`. It is rate limited to **20 lookups per hour per user** and **60 per hour per IP**. Every lookup is logged in `people_lookups` (email checked, user, IP, timestamp) and pruned after 30 days. Without the hook the app still works — the sheet falls back to the email's local part and shows "we couldn't check" feedback.

## Notes

- **Backups**: PocketBase is a single SQLite file — snapshot `pb_data/` regularly.
- **HTTPS**: put PocketBase behind a reverse proxy (Caddy/nginx) or a host like Coolify/Fly for TLS.
- **MCP integration**: see [`mcp-worker/`](../mcp-worker/README.md) if you want AI agents to interact with your instance.

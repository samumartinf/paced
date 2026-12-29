# Analytics & growth measurement (spec)

**Status:** implemented 30 Dec 2026 (self-hosted Umami on the marketing site + PocketBase aggregates to follow).
**Goal.** Know whether marketing works without breaking the "no tracking"
promise: where visitors come from, whether they install or sign up, whether new
users reach first value, and whether they come back.

## 1. Constraints (non-negotiable)

- **No third-party analytics or tracking SDK in the app**, and none on the web
  app routes. The store listing promises "No third-party analytics, no
  tracking, no ads" — that stays true: no SDK, no pixel, nothing in Tauri.
- **No cookies on the marketing site** — aggregate, cookieless measurement
  only, so no consent banner is needed and the site stays clean.
- **No personal identifiers, no cross-site profiles, no stored IPs.** We count
  things, we do not follow people.
- **Self-host friendly**: a self-hosted Paced deployment gets no analytics
  calls by default (the analytics script is only emitted when its build-time
  env vars are set).
- **Offline-first**: the app behaves identically with network analytics
  blocked. Nothing waits on a beacon.
- **Low maintenance**: one tool, one dashboard, and the weekly review already
  in place should be able to read the numbers.

## 2. Questions we want to answer (v1)

| #   | Question                                                                     | Where it is answered  |
| --- | ---------------------------------------------------------------------------- | --------------------- |
| Q1  | How many people visit paced.app a week, from where, on what device?          | site analytics        |
| Q2  | Of those, how many click through to the App Store / Play / "try in browser"? | site events           |
| Q3  | What share of new users create a task or habit within 7 days?                | PocketBase aggregates |
| Q4  | What share complete something 7+ days after signing up?                      | PocketBase aggregates |
| Q5  | Which marketing pages get traffic (landing, support, privacy)?               | site analytics        |

**Explicitly out of v1:** per-user paths, session recordings, heatmaps, ad
pixels, in-app screen tracking, advertising conversion APIs. If we later want
in-app funnel events, they go to our own PocketBase (first-party), not a
third-party SDK.

## 3. Options considered

| Option                                                           | Gives                                                            | Cost                                    | Ops                          | Notes                                                                           |
| ---------------------------------------------------------------- | ---------------------------------------------------------------- | --------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------- |
| **Self-hosted Umami** (Coolify on the Hetzner box, own Postgres) | pageviews, referrers, countries, custom events, simple dashboard | £0 incremental (same box as PocketBase) | deploy + upgrades + backup   | Cookieless, data stays ours, no banner. Fits the brand story.                   |
| Vercel Web Analytics                                             | pageviews, referrers, basic events                               | included on the Vercel plan             | none                         | Data goes to the host; we are on Vercel today; less control over events/export. |
| Plausible Cloud                                                  | pageviews + custom events, polished                              | about €9/month                          | none                         | EU, cookieless, IP hashed; another subscription and vendor.                     |
| Cloudflare Web Analytics                                         | pageviews                                                        | free                                    | needs the zone on Cloudflare | We are on Vercel; cookieless but no event tracking of note.                     |
| PocketBase server-side queries                                   | activation and retention from the records users already have     | free                                    | SQL only                     | Zero client tracking; cannot see the marketing site.                            |

**Recommendation: self-hosted Umami for the marketing site + PocketBase
aggregate queries for the product side.** The product side needs no new data —
`users`, habits, tasks and completions already carry creation timestamps; we
only read them in aggregate. The site side needs one small script on the
marketing pages and a subdomain (`stats.paced.app`, TLS via Coolify/Traefik).

## 4. What we measure

### Site (Umami — marketing pages only: `/`, `/support`, `/privacy`)

- `pageview` — built in. Never `/app/*`; the script is included only from the
  marketing layout.
- `cta_click` — custom event via `data-umami-event` attributes on the existing
  landing buttons: `data-umami-event="cta_click"`,
  `data-umami-event-placement="hero|footer"`,
  `data-umami-event-target="ios|android|web|support"`.
- No user id, no session stitching, no personal data in event payloads.

### Product (PocketBase aggregates — no schema change, read-only SQL)

- **Signups per week** — users by `created`.
- **Activated within 7 days** — user has a first task or habit created, or a
  first completion, within 7 days of signup (report the split: task /
  habit / completion).
- **Returned after a week** — user has a completion dated ≥ 7 days after
  signup (D7 proxy). Same with 30 days (D30) once there is history.
- **Weekly active writers** — users with at least one completion or new record
  in the last 7 days. (Do not use record `updated`: sync touches rows for
  unrelated reasons.)
- Queries live in `scripts/growth-metrics.sql`; nothing runs in the app.

## 5. Implementation sketch (after sign-off)

1. **Umami app** — Coolify resource on the Hetzner box: Umami image + its
   Postgres database, `stats.paced.app` domain, TLS via Traefik. One admin,
   one website entry. Upgrade policy: same as PocketBase (pin a version, bump
   deliberately). The nightly backup timer should include this database.
2. **Script include** — `src/routes/(marketing)/+layout.svelte` head, gated by
   build-time env (`PUBLIC_UMAMI_SRC`, `PUBLIC_UMAMI_WEBSITE_ID`). Unset end
   result: nothing rendered (self-host default). No change to `app.html`.
3. **Attributes** — `Hero.svelte`: App Store badge, Play badge, "try in
   browser"; `Footer.svelte`: same + support link, `data-umami-*` only.
4. **Privacy page** — one honest paragraph: "The marketing website counts
   anonymous, cookieless page views and button clicks. The app collects
   nothing." (Legal wording to be signed off with the rest.)
5. **Weekly numbers** — `scripts/growth-metrics.sql` output pasted or fed to
   the Sunday weekly review. No dashboard to maintain beyond the Umami page.

## 6. Verification before shipping

- No `Set-Cookie` response from the script or the tracked endpoints; no
  cookies in DevTools after visiting every marketing page.
- Self-hosted build (env unset) makes zero requests to any analytics host.
- Tauri build: no analytics code in the bundle; app works with network blocked.
- Lighthouse: script is `defer`, does not block first paint.
- Privacy page and store listing claims are consistent ("no third-party
  analytics; no tracking; no ads").

## 7. Open questions for sign-off

1. **Tool**: self-hosted Umami (recommended), Vercel Web Analytics, or
   Plausible Cloud?
2. **Subdomain**: is `stats.paced.app` acceptable for the script host?
3. **In-app events**: defer to a later spec? (Recommend yes — PocketBase
   aggregates answer v1 questions without any client-side tracking.)
4. **Privacy wording**: approve the one-paragraph site- analytics note and keep
   the store line "No third-party analytics, no tracking, no ads" as is.
5. **Cadence**: numbers appear in the Sunday weekly review only, or also a
   monthly note?

## 8. Implemented (30 Dec 2026)

- **Umami v3** (image `docker.umami.is/umami-software/umami:latest`) as the Coolify
  app `paced:umami` (uuid `ocjb8y7otgwnzxa5l79vhwuj`) on the main Coolify host,
  served at https://stats.samuelmf.com (the `*.samuelmf.com` wildcard A record
  already points at the box through Cloudflare). Postgres is the Coolify DB
  `umami-db` (uuid `1nma9cpwlefolkdcjoif8wvy`).
- Website **Paced** (id `2dbfbd82-550f-4adf-af53-6c364a07ca9d`), admin user
  `admin`. Credentials live in `~/.hermes/secrets/paced-umami.env` on Samuel's
  Mac, never in the repo — ask Samuel for access to the dashboard.
- Script is emitted only from the root layout on `/`, `/privacy`, `/support`
  (never `/app/*` or `/auth/*`), gated by the Vercel production env vars
  `PUBLIC_UMAMI_SRC` and `PUBLIC_UMAMI_WEBSITE_ID` on project `habitai`
  (`prj_YbkpWjDiAm2NISKOVQoWZKEuQ5Q8`). Unset env = no script (self-host default).
- Event: `cta_click` with `placement` (`hero`/`footer`) and `target`
  (`web`/`ios`/`android`/`desktop`/`support`) via `data-umami-event-*` on the
  landing CTAs.
- Privacy page has a "Website Analytics" section (updated 30 Dec 2026).
- PocketBase growth queries (`scripts/growth-metrics.sql`) are the next step.

# Paced Admin Dashboard

Local-only admin dashboard for tracking the health of the hosted Paced app. Reads
raw collections from PocketBase with a superuser token and renders a single-page
dashboard: activity, growth, retention, content health, sharing / MCP usage and a
per-user table.

Read-only. Nothing is written to PocketBase; the only file it touches is
`analytics/.env` (when it refreshes an expiring token).

## Run it

Standard library only — no `pip install` needed (Python 3.9+).

```bash
cd analytics
cp .env.example .env      # fill in PB_URL and credentials
python3 dashboard.py --open
```

Opens `http://127.0.0.1:8787`. On a phone on the same network / tailnet:

```bash
python3 dashboard.py --host 0.0.0.0
```

| Flag                | Purpose                                                                     |
| ------------------- | --------------------------------------------------------------------------- |
| `--port 8787`       | Port to listen on                                                           |
| `--host 0.0.0.0`    | Bind all interfaces so a phone can reach it                                 |
| `--open`            | Open the browser on start                                                   |
| `--refresh-seconds` | Server-side cache TTL (default 60s); the **Refresh** button forces a reload |
| `--dump out.json`   | Write the metrics JSON to a file and exit (no server)                       |

## Configuration

`analytics/.env` (gitignored) or environment variables (environment wins):

| Variable                   | Notes                                                                                             |
| -------------------------- | ------------------------------------------------------------------------------------------------- |
| `PB_URL`                   | e.g. `https://paced-pb.samuelmf.com` (or `...-dev...`)                                            |
| `PB_TOKEN`                 | Superuser JWT. Expires; the server tries `auth-refresh` and writes the fresh token back to `.env` |
| `PB_EMAIL` + `PB_PASSWORD` | Alternative: sign in as superuser on every start — no token to babysit                            |

Getting a token by hand: log in at `<PB_URL>/_/` as superuser, open DevTools →
Network, find the `auth-with-password` (or `auth-with-otp`) response and copy
`token`. Paste it into `PB_TOKEN` (raw token, no `Bearer` prefix).

## What it shows

- **Health at a glance** — DAU today (with 7d / 30d averages), WAU, MAU,
  stickiness (7d avg DAU ÷ MAU), new signups, active users per day, tasks
  updated, tasks completed, habit completions. Range switch: 7d / 30d / 90d / all.
- **Activity over time** — daily active users + 7-day average, signups, tasks
  updated / created / completed per day, habit completions per day.
- **Retention** — weekly signup cohorts: % of a cohort with any app activity in
  week N after signup, plus the aggregate curve in the JSON.
- **Content health** — task status mix, completion rate, overdue, done without
  `completedAt`; habit counts, active vs archived, completed in last 7d / 30d,
  stale habits, completions-per-habit histogram over 30 days; projects, sharing,
  MCP tokens (active / used 7d / 30d / revoked / never used), deletions, people
  lookups; activation (% of users who create a habit or task within 7 days of
  signing up), onboarding, verified, never-wrote users.
- **Users** — per-user table (joined, last active, habits, tasks, 30d units, MCP
  tokens, flags) with a search filter.
- **Raw JSON** — `GET /api/metrics` returns everything the page uses, so you can
  `curl` or script it (`?refresh=1` bypasses the cache).

## How the numbers are computed (and where they are approximate)

- **Active** = a user with at least one app write that day: signup, habit / task
  / project create or update, habit completion, or deletion.
- **Tasks updated** = task rows whose `updatedAt` falls on that day (creation
  also stamps `updatedAt`). **Tasks completed** uses `completedAt`.
- **Habit completions** are bucketed by `localDate` (the day completed for);
  **units** sum `completionCount`.
- **Approximation caveat:** PocketBase stores only the last `updatedAt` per
  record, so an item edited on three days shows only the last one. Update-based
  activity history is a floor, not an exact event log — completions keep their
  own dates, so habit history is exact. Exact per-day activity / true DAU would
  need an append-only events table (or a `lastActiveAt` heartbeat written by the
  client) — not built yet.
- Retention weeks are ISO weeks (Mon–Sun) relative to the signup week; weeks
  that have not finished yet are left blank rather than under-counted.

## Files

| File              | Role                                                                         |
| ----------------- | ---------------------------------------------------------------------------- |
| `dashboard.py`    | CLI + HTTP server, PocketBase fetch/auth, caching                            |
| `metrics.py`      | Pure metric computation (no I/O) — `build_metrics(collections)`              |
| `dashboard.html`  | Single-page UI (ECharts from jsDelivr; cards/tables still render without it) |
| `test_metrics.py` | Unit tests: `python3 -m unittest discover -s analytics -p 'test_*.py'`       |

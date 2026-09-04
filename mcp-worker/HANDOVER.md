# MCP Worker — Handover Document

**Branch:** `feat/mcp-cloudflare-worker`  
**Author:** Samuel Martin  
**Date:** 2026-05-30  
**Status:** Ready for review and deployment configuration

---

## What is this?

**Paced** (paced.app) is a habit-tracking + task-management PWA backed by PocketBase. This directory contains a **Cloudflare Worker** that exposes Paced's data as an [MCP (Model Context Protocol)](https://modelcontextprotocol.io/) server — allowing AI agents (specifically an internal agent called Hermes) to read and write a user's habits, tasks, and projects on their behalf.

MCP is an open protocol for structured tool-use between AI agents and external systems. This Worker is the bridge between Hermes and the user's Paced data.

---

## Architecture

```
Hermes (AI agent)
      │
      │  POST /  { jsonrpc: "2.0", method: "tools/call", ... }
      │  Authorization: Bearer <paced_mcp_token>
      ▼
Cloudflare Worker  (this package)
      │
      │  ┌─ 1. Validate MCP token ─────────────────────────┐
      │  │   admin token → reads mcp_tokens collection     │
      │  │   extracts { userId, userAuthToken }             │
      │  └───────────────────────────────────────────────────┘
      │
      │  ┌─ 2. All data ops ───────────────────────────────┐
      │  │   userAuthToken → habits, tasks, projects, etc. │
      │  │   RLS enforced by PocketBase per-user           │
      │  └───────────────────────────────────────────────────┘
      │
      ▼
PocketBase REST API  (on VPS, ~$5/mo)
      │
      └── habits, habit_completions, tasks, projects, mcp_tokens
```

**Key design choices:**

- **No PocketBase SDK** in the Worker — raw `fetch()` to PocketBase's REST API keeps the bundle tiny and avoids Node.js compatibility shims.
- **Stateless transport** — each POST auto-runs the MCP `initialize` handshake transparently, so Hermes calls tools without session management overhead. One request in, one JSON-RPC response out.
- **Two-tier auth** — The admin token is used **only** to validate MCP tokens (read + PATCH on `mcp_tokens`). All data operations use the user's own PocketBase auth token, so RLS enforces user-level data isolation.

---

## File Structure

```
mcp-worker/
├── src/
│   ├── index.ts          # Worker entry point — routing, auth, CORS, MCP dispatch
│   ├── auth.ts           # MCP token validation against mcp_tokens collection
│   ├── pb.ts             # Minimal PocketBase REST client (list, get, create, update)
│   ├── transport.ts      # Custom stateless MCP transport (bridges Fetch API ↔ McpServer)
│   ├── server.ts         # McpServer factory — wires tools together
│   └── tools/
│       ├── habits.ts     # list_habits, get_today_progress, complete_habit
│       ├── tasks.ts      # list_tasks, create_task, update_task
│       └── projects.ts   # list_projects, get_project_tasks
├── wrangler.toml         # Cloudflare Worker config (see domain section below)
├── package.json
├── tsconfig.json
└── HANDOVER.md           # This file
```

---

## Exposed MCP Tools

| Tool                 | Description                                                           |
| -------------------- | --------------------------------------------------------------------- |
| `list_habits`        | List all habits (optionally including archived)                       |
| `get_today_progress` | Today's habit completion status vs goals                              |
| `complete_habit`     | Mark a habit complete (increments existing or creates new completion) |
| `list_tasks`         | List tasks, filterable by status / project / priority                 |
| `create_task`        | Create a new task                                                     |
| `update_task`        | Update status, priority, size, title, or description                  |
| `list_projects`      | List all projects                                                     |
| `get_project_tasks`  | List tasks scoped to a specific project                               |

---

## How to Deploy

### Prerequisites

- [Cloudflare account](https://cloudflare.com) (free tier works)
- `wrangler` CLI: `npm install -g wrangler`
- Access to the PocketBase instance URL

### One-time setup (PocketBase)

Add a **`userAuthToken`** field to the `mcp_tokens` collection in the PocketBase Admin UI:

1. Go to **Collections → mcp_tokens → Edit**
2. Add a new field:
   - **Name:** `userAuthToken`
   - **Type:** Plain text
   - **Required:** yes
3. **Save**
4. Existing tokens won't have this field — ask users to regenerate their MCP tokens after deployment

### Deploy

```bash
cd mcp-worker
pnpm install

# Authenticate with Cloudflare (one time)
wrangler login

# Set secrets (one time)
wrangler secret put POCKETBASE_URL
# → enter: https://your-pb-instance.com (e.g. https://your-pb-instance.example.com)

wrangler secret put POCKETBASE_ADMIN_TOKEN
# → enter: your PocketBase superuser admin token

# Test locally (uses secrets from .dev.vars or prompts for them)
pnpm run dev

# Deploy to Cloudflare
pnpm run deploy
```

The admin token is used **only** to validate MCP tokens and update `last_used`. All data operations use the user's own auth token, so PocketBase RLS is enforced.

### Subsequent deploys

After making code changes, just run:

```bash
cd mcp-worker
pnpm run deploy
```

After deploying you'll get a URL like `https://paced-mcp.<account>.workers.dev`.

---

## Domain Configuration (paced.app)

Two options — pick one:

### Option A — `mcp.paced.app` (recommended)

Clean separation. The MCP server lives on its own subdomain.

1. In the **Cloudflare dashboard**: go to Workers & Pages → `paced-mcp` → Settings → Domains & Routes → Add Custom Domain → `mcp.paced.app`
2. Cloudflare handles the DNS record automatically if `paced.app` is on Cloudflare DNS.
3. If DNS is elsewhere: add a CNAME `mcp` → `paced-mcp.<account>.workers.dev`, then add the route in `wrangler.toml`.

Uncomment in `wrangler.toml`:

```toml
[[routes]]
pattern = "mcp.paced.app/*"
zone_name = "paced.app"
```

### Option B — `paced.app/api/mcp` (path routing)

Better for a unified API surface. Requires `paced.app` to be proxied through Cloudflare (orange-cloud in DNS).

If `paced.app` is currently pointing directly at Vercel, you'd add Cloudflare as a proxy in front — Cloudflare routes `/api/mcp*` to this Worker and everything else passes through to Vercel's origin IP.

Uncomment in `wrangler.toml`:

```toml
[[routes]]
pattern = "paced.app/api/mcp*"
zone_name = "paced.app"
```

**Note:** This requires `paced.app` DNS to be managed by Cloudflare with the proxy enabled. If it's currently on another DNS provider and pointing directly at Vercel, you'll need to migrate DNS to Cloudflare first (or just use Option A).

---

## Open Items / What's Left

These are intentionally left for the next person:

### Must-do before production use

- [ ] **Deploy** and verify the Worker runs against real PocketBase data
- [ ] **Choose and configure the domain** (`mcp.paced.app` vs `paced.app/api/mcp`) — see section above
- [ ] **Token delivery UX** — there's currently no UI in the Paced app for a user to generate or manage MCP tokens (stored in the `mcp_tokens` collection). This is the **real blocker** for Hermes PA integration. Options:
  - Add a "Connect AI Agent" page in Paced settings that lets users create, view, and revoke MCP tokens
  - Show token format (`paced_mcp_...`) and copy-to-clipboard with usage instructions
  - Track `last_used` per token so users can see which tokens are active

### Nice to have

- [ ] **Rate limiting** — Cloudflare Workers has built-in rate limiting (Workers Rate Limiting API). Should be added to prevent abuse once user-facing.
- [ ] **Additional tools**:
  - [x] `create_habit` — allow Hermes to scaffold new habits from a conversation ✅
  - [ ] `get_habit_completion_history` — completions for the past N days (useful for Hermes to report streaks or patterns)
  - [ ] `get_stats_summary` — aggregate stats (total completions this week, task completion rate, etc.)
  - [ ] `search_tasks` — full-text search by title
- [x] **Structured error responses** — now returns proper JSON-RPC error objects (`{ code, message, data }`) via `McpError` class and `jsonRpcErr()` helper ✅
- [ ] **Logging** — add `console.log` statements or use Cloudflare's Logpush for observability

### Architecture decisions to revisit

- **Token auth vs API keys**: The MCP tokens live in a dedicated `mcp_tokens` collection in PocketBase. This decouples MCP access from user auth sessions — PocketBase auth tokens can expire without breaking the agent connection. MCP tokens can be revoked individually via the `revoked` flag, and `last_used` is tracked for auditing. For production, you may still want to add token expiry and per-token scope limits.
- **Stateless vs stateful sessions**: The current stateless approach re-initializes MCP on every request. For high-frequency use this is fine (Workers are fast). If you ever need server-pushed notifications (e.g. "habit reminder fired"), you'd need SSE/WebSockets and a stateful session model — Cloudflare Durable Objects would handle that.

---

## Testing Manually

Once deployed, you can test with `curl`:

```bash
export TOKEN="paced_mcp_<your-mcp-token>"
export URL="https://mcp.paced.app"  # or workers.dev URL during dev

# List available tools
curl -X POST $URL \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'

# Get today's habit progress (UTC+1 = 60 min offset)
curl -X POST $URL \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"get_today_progress","arguments":{"timezone_offset_minutes":60}}}'

# List tasks
curl -X POST $URL \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"list_tasks","arguments":{"status":"todo"}}}'
```

---

## Contacts

- Repo owner: Repo owner (see GitHub profile)
- PocketBase instance: hosted on personal $5/mo VPS
- Main app: paced.app (Vercel + Tauri native app)

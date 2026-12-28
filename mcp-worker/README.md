# Paced MCP Worker

A [Cloudflare Worker](https://workers.cloudflare.com) that exposes a Paced instance as an
[MCP (Model Context Protocol)](https://modelcontextprotocol.io/) server — letting AI agents
read and write your habits, tasks, and projects on your behalf.

```
AI agent ──POST / (JSON-RPC + Bearer token)──▶ Cloudflare Worker ──▶ PocketBase REST API
```

## How auth works

- Users generate an **MCP token** in Paced (Settings → Connect AI).
- The worker validates the token against the `mcp_tokens` collection using a PocketBase
  **admin token** (kept as a Worker secret) — and for nothing else.
- All data operations use the **user's own** PocketBase auth token, so per-user API rules
  are always enforced.

## Deploy your own

```bash
cd mcp-worker
pnpm install
wrangler login

# One-time secrets
wrangler secret put POCKETBASE_URL          # https://your-pocketbase-instance.example.com
wrangler secret put POCKETBASE_ADMIN_TOKEN  # PocketBase superuser token

pnpm run deploy
```

The worker reads the user's Paced data through the PocketBase admin API, resolving each MCP
token to its user (see `src/auth.ts` and `src/pb.ts`).

## Using it

Add the worker URL and your MCP token to any MCP-compatible client. In Paced, open
**Settings → Connect AI** to generate a token.

## What the tools can see

- **Tasks and projects include what is shared with you.** The worker queries PocketBase with
  your own auth token, so the collection rules decide visibility — your own records plus
  projects other people shared with you and the tasks inside them. `list_projects` flags each
  row with `mine` / `owner`.
- **Every list tool pages.** `list_tasks`, `search_tasks`, `get_overdue_tasks`,
  `list_projects`, `get_project_tasks` and `list_habits` accept `limit` (1–200, default 200)
  and `page` (1-based) and return a `paging` block
  (`page`, `perPage`, `totalItems`, `totalPages`, `hasMore`) next to the items, so nothing is
  silently cut off at 200.

## Read-only tokens

When generating a token in **Settings → Connect AI**, tick **Read-only token**. The app stores
`readOnly: true` on the `mcp_tokens` row; the worker then registers only the read tools
(`list_habits`, `get_today_progress`, `list_tasks`, `search_tasks`, `get_overdue_tasks`,
`list_projects`, `get_project_tasks`) and the write tools are never advertised, so an agent
cannot create, update, complete or delete anything with it.
=======

## What the tools can see

- **Tasks and projects include what is shared with you.** The worker queries PocketBase with
  your own auth token, so the collection rules decide visibility — your own records plus
  projects other people shared with you and the tasks inside them. `list_projects` flags each
  row with `mine` / `owner`.
- **Every list tool pages.** `list_tasks`, `search_tasks`, `get_overdue_tasks`,
  `list_projects`, `get_project_tasks` and `list_habits` accept `limit` (1–200, default 200)
  and `page` (1-based) and return a `paging` block
  (`page`, `perPage`, `totalItems`, `totalPages`, `hasMore`) next to the items, so nothing is
  silently cut off at 200.

> > > > > > > origin/main

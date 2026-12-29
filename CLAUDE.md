# CLAUDE.md

Guidance for AI coding agents (Claude Code, Codex, …) working in this repository.
Humans: start with [README.md](./README.md) and [CONTRIBUTING.md](./CONTRIBUTING.md).

## Project overview

Paced is an offline-first habit tracker and task/project manager: a SvelteKit SPA
(installable PWA), packaged as native apps with Tauri v2 (iOS, Android, desktop),
backed by PocketBase, with an optional Cloudflare Worker MCP server.

- **Frontend**: SvelteKit 2, Svelte 5 runes, TypeScript (strict), TailwindCSS, bits-ui
- **Local data**: IndexedDB via Dexie (`src/lib/db/`) — the app is offline-first;
  writes go to Dexie first and sync to PocketBase (last-write-wins + tombstones)
- **Backend**: PocketBase — migrations in `pb_migrations/`, JS hooks in `pb_hooks/`
- **Native shell**: Tauri v2 in `src-tauri/` (Rust commands, plus the iOS/Android
  projects checked in under `src-tauri/gen/`)
- **i18n**: Paraglide (en, es). Run `pnpm run gen:i18n` before check/tests/build
- **MCP server**: `mcp-worker/` (Cloudflare Worker, TypeScript)

## Commands

| Command                                          | What it does                                                   |
| ------------------------------------------------ | -------------------------------------------------------------- |
| `pnpm run dev`                                   | Vite dev server                                                |
| `pnpm run gen:i18n`                              | Compile Paraglide messages (needed by `check`, tests, `build`) |
| `pnpm run check`                                 | `svelte-check` type check                                      |
| `pnpm run lint`                                  | Prettier check + ESLint                                        |
| `pnpm run test:unit`                             | Vitest unit tests                                              |
| `pnpm run test:e2e`                              | Playwright E2E — needs a PocketBase, see `TESTING.md`          |
| `pnpm run build`                                 | Static build (`@sveltejs/adapter-static`)                      |
| `pnpm tauri dev` / `ios build` / `android build` | Native builds (`src-tauri/`)                                   |

Before opening a PR: `pnpm run format` (or prettier on the files you touched),
`pnpm run lint`, `pnpm run check`, `pnpm run test:unit`.

## Structure

```
src/routes/                SvelteKit routes (static adapter, ssr = false)
  +page.svelte             landing page
  app/(tabs)/              the app: dashboard / todos / habits behind a pager layout
  app/settings/  app/completions/  app/stats/  app/overview/  app/onboarding/  app/install/
  auth/  privacy/  support/
src/lib/
  db/                      Dexie schema, data layer, sync engine, bootstrap, LWW, tombstones
  stores/                  *.svelte.ts rune stores (tasks, habits, auth-pocketbase, dock, modals, …)
  screens/                 HomeScreen, TasksScreen, HabitsScreen
  components/              ui/ (shadcn-style), habits/, todos/, settings/, landingpage/, …
  utils/                   dates, motion, notifications, seo, platform, …
  paraglide/               generated i18n (gitignored)
src-tauri/                 Rust app, icons, gen/{apple,android}, vendor/ (patched crate)
pb_migrations/, pb_hooks/  PocketBase migrations and JS hooks
mcp-worker/                Cloudflare Worker exposing a user's Paced data over MCP
analytics/                 local-only admin analytics (Python)
docs/                      architecture, offline behaviour, self-hosting, releases
```

## Conventions that matter

- **Offline-first**: don't call PocketBase from components. Go through the data
  layer (`src/lib/db/data-layer.ts`) and the stores so changes land in Dexie, the
  sync queue and the UI optimistically.
- **Svelte 5 runes only** (`$state`, `$derived`, `$effect`); one store per feature
  in `src/lib/stores/*.svelte.ts`, exported as an `actions` + getters object.
- **Dates**: PocketBase returns date fields as `YYYY-MM-DD HH:MM:SS.SSSZ` (a space,
  not a `T`). Normalise before parsing or handing them to native code
  (`reminderDate()` / `toPocketBaseDate()`).
- **i18n**: add strings to `messages/en.json` and `messages/es.json` and use
  `m.key()`; never hardcode user-visible text.
- **Design**: tokens in `DESIGN.md`; motion tokens `--dur-1/2/3` = 140/240/360 ms
  in `src/app.css`; every control must be touch-friendly (≥ 44 px) and work at
  390 px width.
- **Tests**: unit tests sit next to the code (`*.test.ts`, Vitest + jsdom +
  fake-indexeddb).
- **Native**: Rust commands live in `src-tauri/src/lib.rs`. The notification plugin
  is vendored in `src-tauri/vendor/` with a small patch — read its README before
  touching or dropping it.
- **Tauri CSP**: `app.security.csp` in `tauri.conf.json` must keep
  `ipc: http://ipc.localhost` in `connect-src`. Tauri's webview IPC is a
  `fetch('ipc://localhost/<cmd>')`; without it every invoke is blocked by CSP
  first and Tauri only recovers by falling back to `postMessage` after logging
  an error. Build a debug app with `report-uri` appended to the policy to see
  violations rather than guessing (Tauri's docs example config includes the same
  directive).

## Releases

`release-please` bumps the version on `main` (package.json, tauri.conf.json,
Cargo.toml) and tags `paced-vX.Y.Z`. `release-mobile.yml` is a manual
`workflow_dispatch` (inputs: `tag`, `upload`, `play_track`, `play_status`) that
builds and uploads iOS (TestFlight) and Android (Play). See `docs/mobile-build.md`.

## Never commit

Signing material (`*.jks`, `*.p8`, `*.p12`, `*.mobileprovision`, `keystore.properties`)
and `.env*` files — they're gitignored, keep it that way.

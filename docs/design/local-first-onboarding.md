# Local-first onboarding (FEAT-3 — no account to start)

**Status:** draft for sign-off — 30 Dec 2026.
**Goal.** A new user can open Paced and start using it without an account.
An account is asked for only when they want something this device cannot
give them: sync across devices, sharing, AI/MCP access. Everything the
guest writes stays on the device, and signs up with them when they do.

Decisions to confirm (proposal):

1. **Guest mode is the default for a fresh install** — one tap from the
   landing page into the app, no email, no password, no OTP.
2. **The guest is a local user with a synthetic id** (`local`) — every
   existing `userId` filter keeps working; nothing is rewritten to work two ways.
3. **Nothing is gated on an account except cloud features**: sync, project
   sharing, Connect AI (MCP tokens), custom server. Local reminders,
   export/import and Support keep working.
4. **Signing up adopts the guest data** — a one-way re-key of the guest's
   rows to the new account id, then the normal sync drain pushes them.
5. **Export/import stays the escape hatch** (already shipped,
   `src/lib/utils/export-import.ts`): the guest is never trapped.

## 1. User journey

```
Landing ──► "Start without an account" ──► /app (guest)
   │
   └──► "Sign in" ──► /auth/login  (unchanged)

/app (guest): onboarding tour ──► Today
  · everything writes to Dexie as usual, userId = 'local'
  · flip: one quiet line — "Saved on this device. Create an account to sync and back up."
  · hit Share / Connect AI / Sync ──► one sheet: "Create an account to sync and share.
    Your data comes with you."  [Create account]  [Not now]

Create account ──► email OTP (as today) ──► guest rows re-keyed to the new user id
                    ──► sync drain uploads them ──► normal account from there
```

The sign-in path is untouched: an existing user who taps "Sign in" goes to
`/auth/login` and lands in their account exactly as today.

## 2. Identity model

Today the gate is binary: `src/lib/components/auth/AuthGuard.svelte` redirects
to `/auth/login` unless `getIsAuthenticated()` (PocketBase auth store) is true,
and `src/lib/db/data-layer.ts` scopes every query with `getUser()?.id`.

The guest is a **third state** on top of the same machinery:

- `paced_guest = '1'` in `localStorage` (same bucket as
  `paced_onboarding_complete`).
- `getUser()` returns `{ id: 'local', email: '', name: 'You' }` when the guest
  flag is set and there is no PocketBase session. `data-layer.ts` and every
  `userId === …` filter keep working unmodified; rows carry `userId: 'local'`.
- `auth-pocketbase.svelte.ts` gains `isGuest()`; `AuthGuard` gets a
  `guestAllowed` prop (default off) and renders when authenticated **or**
  `isGuest()`. `/app/+layout.svelte` passes it.
- A real login clears `paced_guest` and (after the merge in §4) the guest
  rows are no longer `local`.

Guest id is a single constant, not a random id: one device has one guest
dataset, and every record already carries its own timestamped id.

## 3. What a guest does and does not get

| Feature                        | Guest | Notes                                                                          |
| ------------------------------ | ----- | ------------------------------------------------------------------------------ |
| Today, Tasks, Habits, Kanban   | on    | Full read/write against Dexie, exactly like an offline account                  |
| Habit reminders                | on    | Local notification only (no server)                                             |
| Export / import (JSON)         | on    | `src/lib/utils/export-import.ts`                                                |
| Support Paced (`/support`)     | on    | Polar checkout is external; no account needed                                   |
| **Sync / multi-device**        | off   | `bootstrap()` returns early; `syncEngine` + `triggerDrain()` no-op              |
| **Sharing a project**          | gated | `ShareProjectSheet` → upgrade sheet                                             |
| **Connect AI (MCP tokens)**    | gated | `/app/settings/connect` → upgrade sheet                                         |
| **Custom server**              | gated | `ServerPicker` → upgrade sheet                                                  |
| Realtime (RT bridge)           | off   | no subscription while guest                                                     |

Gating is a single helper (`requireAccount(action)`) that either proceeds or
opens the upgrade sheet — so a new gated affordance is a one-liner, not a
hunt for auth checks.

## 4. Upgrading: guest → account

The one piece that needs care. After the OTP is verified and the PocketBase
account exists:

1. `tasks`, `habits`, `projects`, `habit_completions` where
   `userId === 'local'` → `userId = <new id>`, `_synced = false`,
   `_updatedAt = now`. Ids are kept (Dexie ids are random and unique per
   record).
2. `paced_onboarding_complete` moves from `'local'` to the new user id (the
   person has already seen the tour).
3. Clear `paced_guest`, `initAuth()`, `triggerDrain()` — the normal sync
   engine uploads the rows; failures stay queued locally, nothing is lost.
4. If the drain fails (offline, server down) the account still exists and the
   rows stay `_synced: false`; the next drain retries.

**Sign in to an existing account** on a device that has guest data: today's
flow would silently leave the guest rows orphaned (and `bootstrap()` would
leave them in Dexie under `local`, invisible). Ask first:

- "Add this device's 6 habits and 10 tasks to this account?" — default (re-key
  as above).
- "Keep only the account's data" — delete `local` rows.
- Cancel → stay signed out, guest data intact.

No dedupe attempt in v1: ids are unique and the guest is new data. If the
same person already has an account with the same habits, the merge produces
duplicates — acceptable, and visible/removable.

## 5. Edge cases

| Case                                                      | Behaviour                                                                                      |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Guest data + "sign in to an existing account"             | §4 dialog, default = add to account                                                            |
| Sign out of an account on a device that had guest rows    | guest rows were re-keyed at sign-up; nothing left to return to                                 |
| Two devices both in guest mode                            | independent datasets; the only way to join them is to create an account on one, sign in on the other, then import the export (no magic merge) |
| Reinstall / clear browser data                             | guest data is gone. The upgrade flip states this plainly; export is offered in Settings         |
| Existing account logs in on a fresh browser                | unchanged behaviour                                                                            |
| Old app versions                                           | unaffected: `paced_guest` is read by new code only                                             |
| Guest uses `/app` before finishing onboarding              | onboarding flag is `local`-scoped like today                                                   |
| Guest fills LocalStorage but never signs up                | fine; data is exportable                                                                        |

## 6. Copy (en-GB, placeholder)

- Landing hero secondary CTA: **"Try it — no account"** (goes to `/app`);
  the existing "Sign in" link stays.
- App flip (dismissible, first session only): **"Saved on this device.
  Create an account to sync and back up."**
- Upgrade sheet: **"Create an account to sync and share"** · "Your habits,
  tasks and history come with you." · [Create account] [Not now].
- Settings → Account (guest): "You're using Paced on this device only." + the
  same button.
- Sign-in merge dialog: **"Add this device's data to your account?"**

## 7. Metrics

- Umami `cta_click` events already exist on the landing CTAs —
  add `target=guest` to measure the no-account entry.
- If/when the app gets analytics (not yet): guest starts, % who create an
  account within 7 days, time from guest to account.
- Simply knowing the guest toggle in Settings is reachable is enough for v1;
  no new analytics pipeline is required.

## 8. Out of scope (v1)

- Merging two guest datasets (needs a server-side merge; not worth it).
- Sample/demo content in the guest install.
- Guest access to sharing, MCP, or custom servers.
- Changing the PocketBase schema — the `userId` column accepts `'local'` as-is.

## 9. Slices

1. **Gate** — `paced_guest` flag, `isGuest()`, `getUser()` returns the local
   user, `AuthGuard` `guestAllowed`, `/app/+layout.svelte` passes it,
   `bootstrap()` + sync + RT no-op while guest. `pnpm check` + a Playwright
   test: fresh context → `/app` opens, no request to PocketBase.
2. **Copy** — landing "Try it — no account" CTA, the one-line flip, upgrade
   sheet, Settings → Account guest state.
3. **Upgrade** — re-key on sign-up + the "Add this device's data?" dialog for
   sign-in-to-existing.
4. **Polish** — docs/README, settings states, check the iOS/Tauri builds.

Dependency: export/import (FEAT-1) — already implemented
(`src/lib/utils/export-import.ts`, UI in Settings) and a hard requirement
for this feature (guest data has no server copy).

## 10. Open questions for sign-off

1. Primary CTA on the landing page: "Try it — no account" next to "Sign in",
   or still "Get started" → login with a small "or try without an account" link?
2. Should the guest flip be dismissible-permanently, or shown until the user
   creates an account?
3. On signing in to an existing account with guest data present: default
   "add to account" (proposal) or default "keep account only"?
4. Do we want guest mode on all three shells (web, iOS, desktop) from day
   one, or web only first?

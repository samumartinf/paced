# Sharing for small groups — design spec

**Status:** approved for build (2026-12-21)
**Date:** 2026-12-21
**Owner:** Samuel

## 1. Problem

Sharing today is one block inside the project edit modal: an email input plus
Add, then chips with a 12px ✕. It is buried, gives no feedback about whether the
email resolves to a Paced user, shows raw emails only, and sits in a
desktop-shaped dialog with small touch targets. Members have no way to see who
else is on a project or to leave it, and shared projects are indistinguishable
in the project list.

Goal: make sharing a first-class, touch-first flow for **small groups** — couples,
families, 2–5 people — without turning Paced into a team product.

**Non-goals:** roles or permission matrices, organisations/workspaces, assignees,
comments, invitation emails, admin consoles.

## 2. Model

- `projects.sharedWith` stays an array of lowercased emails. The PocketBase
  rules stay as they are: `sharedWith ~ @request.auth.email` grants list/view on
  the project and full CRUD on its tasks.
- **Owner** (`projects.userId`) edits and deletes the project. **Members** (emails
  in `sharedWith`) can create, edit and delete tasks in it. One permission level.
- Sharing is **pre-signup safe**: sharing with an email that has no account yet
  works, because visibility is an email match. The invitee sees the project the
  first time they sign in with that address. Copy should say so.
- `users.name` becomes the display name. Today nothing sets or shows it, so the
  app needs a "Your name" field (settings, and a one-line prompt the first time
  someone shares).
- Known limitation (documented, not solved): shares are stored by email, so a
  user who changes their email loses shares silently.

## 3. UX

### 3.1 Entry points

- **Project header / project card:** a people button with an avatar stack (up to
  3 initials avatars, then `+N`) or a person icon when solo. Opens the Share
  sheet.
- **Project list item menu:** "Share…".
- **Project edit modal:** the inline email block is replaced by a summary row
  ("Only you" / "Shared with 2 people") that opens the Share sheet.

### 3.2 Share sheet

Mobile: bottom `Sheet` (`side="bottom"`, drag handle, `max-h-[90dvh]` with
internal scroll, sticky footer with **Done**, `pb-[env(safe-area-inset-bottom)]`).
Desktop: centered dialog. Same component, breakpoint switch.

Content, top to bottom:

1. **Header** — "Share project" + close.
2. **Member rows** — avatar (initials on a colour derived from the email hash),
   name (or the email local part when no name), email as secondary text when a
   name exists. The owner row carries an **Owner** badge and no action. Other
   rows have an overflow (⋯) with **Remove** (owner only in v1).
3. **Add person** — email input + **Add** button, always visible at the bottom
   of the list. Input: `type="email"`, `inputmode="email"`,
   `enterkeyhint="add"`, `autocapitalize="off"`, `autocorrect="off"`,
   `spellcheck="false"`, font-size 16px (prevents iOS zoom). Enter adds.
4. **Result feedback** — a one-line status under the input after adding:
   - found: "Added Martina — she can see this project now."
   - not found: "No Paced account with this email yet — they'll see the project
     when they sign up with it."
     The chip/row appears immediately (optimistic); a failed write rolls back with
     a toast.
5. **Empty state** — "Only you. Add someone's email to share this project."
6. **Copy invite** (small, secondary) — copies a short message plus
   `https://www.paced.app` to the clipboard.

Validation: trim + lowercase, reject malformed addresses, dedupe against the
current list and against the owner's own email.

### 3.3 Touch and accessibility rules

- Hit targets ≥ 44px. The remove action moves from a 12px ✕ on the chip to a row
  overflow menu; where a chip stays, its ✕ gets a 44px padded hit area.
- No hover-only affordances. Focus rings visible. Rows are buttons, not divs.
- Sheet traps focus, closes on Escape/backdrop, restores focus on close.
- Nothing anchored to the screen edge; no tiny popovers inside the sheet.
- `prefers-reduced-motion` respected for sheet/chip transitions.

### 3.4 Shared visibility in lists

- A "Shared" badge (or the avatar stack) on shared project cards.
- A **Shared with me** grouping in the project switcher.
- Member view: the edit-project controls are hidden for non-owners; a **Leave
  project** action in the sheet (v1.1) removes the member's own email.

## 4. Backend: user lookup with enumeration guardrails

The only backend addition is a way to resolve an email to a display name. It is
**cosmetic**: sharing never depends on it.

- **Route:** `POST /api/paced/people/lookup` as a PocketBase JS hook. Requires an
  authenticated user token. Body `{ "email": "..." }`, exactly one fully-formed
  address (no partial, prefix or substring matching; no list/search endpoint
  anywhere).
- **Response:** `{ "found": true, "name": "Martina" }` or `{ "found": false }`.
  Never an id, avatar, signup date, or "last seen".
- **Guardrails against scanning the userbase:**
  1. Exact match only, one email per request, valid format required.
  2. Rate limit per user and per IP (starting point: 20/hour per user, 60/hour per
     IP), returning 429 with `Retry-After`; repeated hits back off exponentially.
  3. Audit log row per lookup (user id, hashed email, timestamp) in a
     `people_lookups` collection, readable by superusers only, pruned after 30
     days. A per-user daily cap is the primary brake; the log is for review.
  4. **Soft-fail:** when the lookup is rate-limited or errors, the UI still adds
     the email to `sharedWith` and shows the neutral "we'll resolve it later"
     state. Brute-forcing therefore gains nothing that sharing does not already
     allow.
  5. No feature may ever suggest users (no autocomplete, no "people you may
     know"). The input is free text; lookup runs only on an exact submitted
     address.
  6. Unauthenticated requests are rejected before the lookup runs.

Existing PocketBase endpoints do not leak existence: `POST
/api/collections/users/request-otp` answers 200 with an `otpId` for both a real
and a made-up address (verified on the dev instance).

## 5. Offline and sync implications

- Adding or removing a member is a project update: `tasksActions.updateProject`
  → Dexie → sync queue → PocketBase, the same path as today's edit flow.
- **Revocation needs a test before it is promised.** Removing someone from
  `sharedWith` stops future server reads, but the removed member's device still
  holds the project and its tasks in Dexie. Requirement: on the next sync, a
  project no longer visible to the user is dropped locally (with its tasks), and
  any queued writes to it are discarded rather than retried. If that proves too
  invasive for v1, the copy must not claim that removal revokes access.
- Inviting while offline queues like any other project update.

## 6. Rollout

1. **PR 1 — sheet and lookup:** Share sheet component (sheet/dialog switch),
   member rows, add/remove, `users.name` ("Your name" field), lookup hook with
   rate limits and audit, optimistic states and toasts.
2. **PR 2 — visibility:** shared badges, "Shared with me" grouping, owner-only
   edit gating, Leave project (if the sync test in §5 passes).
3. **Tests:** unit tests for the hook's limits and response shape, vitest for
   the visibility helpers, Playwright (mobile viewport) for the sheet flow via
   the paced-ui-verification skill.
4. **Docs:** update `docs/self-hosting.md` and the privacy page with what the
   lookup stores.

## 7. Decisions (sign-off, 2026-12-21)

1. The lookup ships in v1 with the limits above (20/hour per user, 60/hour per
   IP).
2. Removal is owner-only in v1. Member-initiated "Leave project" is deferred to
   v1.1.
3. The per-user cap counts **lookups only**, not share attempts.

## 8. As built (deltas, 2026-12-21)

Shipped in PR #5. Where the implementation differs from the spec above:

- **Lookup caching.** `src/lib/utils/people.ts` caches positive and negative
  lookup results in `localStorage` for 7 days, so re-opening the sheet for the
  same people does not spend the 20/hour lookup quota. The cache only affects
  the name shown and the inline feedback; sharing still writes
  `projects.sharedWith` directly.
- **Remove is a direct button, not a ⋯ menu.** Each member row has a 44px
  `UserMinus` button (owner only) — fewer taps on touch.
- **Entry points shipped.** The project edit modal's summary row with a
  **Manage** button, and a people icon on project rows in the project filter
  popover (owner only). The avatar-stack header button is not built; the filter
  popover icon is the secondary entry point for v1.
- **Display name lives in Settings → Your profile** (`users.name`); the
  one-line prompt on first share is not built.
- **`enterkeyhint="send"`** — HTML's `enterkeyhint` has no `add` value
  (allowed: enter, done, go, next, previous, search, send).
- **Copy invite** is not built in v1.
- **Docs updated** (`docs/self-hosting.md` §6, privacy page "Sharing Projects
  with Other People") — done in the same docs PR rather than a follow-up.

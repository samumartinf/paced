# Export and import (FEAT-1, TRUTH-6)

**Goal.** Everything Paced holds for a user can leave the app as one JSON file
and be loaded back into any account, on any server, as new records. This is
the export the privacy policy already promises (TRUTH-6) and the "you own your
data" story made real. New users are offered import when they arrive.

Decisions taken (owner, 28 Dec 2026): JSON only; scope is everything we can
send; imports create new records (no merge); it all runs client-side.

## File format — v1

One file, `paced-export-YYYY-MM-DD.json`, UTF-8, pretty-printed (2 spaces),
`application/json`. No compression in v1 — a real export is a few KB (see
sizing below); gzip is a later wrapper if a file ever justifies it.

```json
{
	"format": "paced-export",
	"version": 1,
	"exportedAt": "2026-12-28T20:15:04.221Z",
	"app": "0.1.44",
	"counts": { "projects": 2, "habits": 3, "habitCompletions": 40, "tasks": 9 },
	"data": {
		"projects": [
			{
				"id": "a1b2c3d4e5f6g7h",
				"name": "Health",
				"description": "",
				"color": "emerald",
				"status": "active",
				"effortCount": 2,
				"startDate": null,
				"endDate": null,
				"createdAt": "2026-01-04T08:10:00.000Z",
				"updatedAt": "2026-01-04T08:10:00.000Z"
			}
		],
		"habits": [
			{
				"id": "b2c3d4e5f6g7h8j",
				"name": "Meditate",
				"icon": "Mountain",
				"color": "purple",
				"dailyCompletionGoal": 1,
				"weeklyCompletionGoal": 5,
				"schedule": { "freq": "weekly", "days": [1, 2, 3, 4, 5] },
				"description": "",
				"isInverse": false,
				"archived": false,
				"orderIndex": 0,
				"projectId": "a1b2c3d4e5f6g7h",
				"createdAt": "2026-01-04T08:10:00.000Z",
				"updatedAt": "2026-01-04T08:10:00.000Z"
			}
		],
		"habitCompletions": [
			{
				"id": "c3d4e5f6g7h8j9k",
				"habitId": "b2c3d4e5f6g7h8j",
				"localDate": "2026-01-05",
				"count": 1,
				"completedAt": "2026-01-05T07:40:00.000Z",
				"timezoneOffsetInMinutes": 0,
				"createdAt": "2026-01-05T07:40:00.000Z",
				"updatedAt": "2026-01-05T07:40:00.000Z"
			}
		],
		"tasks": [
			{
				"id": "d4e5f6g7h8j9k0l",
				"title": "Book dentist",
				"description": "",
				"status": "todo",
				"priority": "medium",
				"size": "S",
				"projectId": "a1b2c3d4e5f6g7h",
				"dueDate": "2026-01-08T00:00:00.000Z",
				"labels": null,
				"effortCount": 1,
				"createdAt": "2026-01-04T08:12:00.000Z",
				"updatedAt": "2026-01-04T08:12:00.000Z"
			}
		]
	}
}
```

### Rules

- **Field names are the local record's names** (the `src/lib/db/schema.ts`
  records, as mapped by `src/lib/db/mappers.ts`) — no second vocabulary. A
  field the local record has is exported; an absent optional field is omitted
  (or `null` where the schema stores `null`, e.g. `projectId`, `dueDate`).
- **`id`s stay in the file** so references inside the file resolve:
  `task.projectId`, `habit.projectId` → `projects[].id`;
  `habitCompletions[].habitId` → `habits[].id`.
- **Never exported**: `_synced`, `_updatedAt` (Dexie-local), `userId` (the
  receiving account's), `lastNotificationId` (device-local), `sharedWith`,
  and the tables `mcp_tokens`, `project_members`, `users` / auth records.
  Sharing is re-established by the user on the new account — a membership is
  a relationship to other people and cannot travel.
- **Not written on import**: `streak`, `lastCompletedAt` (derived from
  completions; the UI already computes streaks with
  `habit-progress.ts:currentStreak`). They may be present in the file and are
  ignored.
- **Timestamps**: PocketBase's `createdAt` is an `autodate` field, and the
  server stamps it on create whatever the client sends (verified against PB
  0.40.3: a supplied `created` on create is ignored, and a PATCH does not
  change it). So imported records carry the import time as `createdAt`; the
  export lists each table oldest-first and the importer creates in that
  order, so the original creation order survives. `createdAt` stays in the
  file for reference and is not sent on create.
- **Reminders**: `reminderEnabled` / `reminderTime` / `reminderTimezone`
  (habits) and `reminderDateTime` / `reminderEnabled` / `reminderType`
  (tasks) travel; the importer re-registers local notifications through the
  same helpers the create path uses (`scheduleHabitReminder` /
  `scheduleTaskReminder`).
- **Sizing**: 4 habits + 43 completions + 12 tasks + 3 projects ≈ 18 KB. One
  year of a 10-habit user ≈ a few hundred KB. No size feature needed; the UI
  warns above 5 MB and the importer refuses > 25 MB.

## Export flow

- **Source of truth: Dexie** (`db.habits`, `db.tasks`, `db.projects`,
  `db.habitCompletions` for the active server's database) — so unsynced local
  edits are in the file, and the export is exactly what the app shows.
  When `useDexieReads()` is off, read via `pb.collection(...).getFullList()`
  instead (same records after mappers).
- Pure function `buildExport(data): PacedExport` (no I/O) in
  `src/lib/utils/export-import.ts` — counts computed from the arrays, `app`
  version from `__APP_VERSION__`, `exportedAt` from `new Date()`.
- Download via `saveFile(new File([json], name, { type: 'application/json' }))`:
  - `navigator.canShare?.({ files: [file] })` → `navigator.share` (native
    share sheet on iOS/Android: Files, AirDrop, Mail) — the store apps'
    primary path;
  - otherwise a blob `<a download>` click (web, desktop).
    This needs a device check on the Tauri shell; if `navigator.share` is absent
    there, the fallback stays the anchor (and a follow-up adds
    `tauri-plugin-dialog` + `fs`).
- Progress: one toast on completion — "Exported 3 habits, 40 completions,
  9 tasks and 2 projects" with the file name; errors toast via
  `logger` (already redacts).

## Import flow (Settings → the Data group)

One new row, **Export & import**, in the **Data** group of the Data &
privacy section (`settings_group_data`), above **Reset local data**. It opens
its own section with two cards:

- **Export data** — runs the export above, no dialog.
- **Import data** — file picker (`<input type="file" accept="application/json,.json">`,
  also drag-and-drop on desktop) → **preview dialog** before anything is
  written:
  - file name, `exportedAt`, source `app` version, counts per table;
  - a line per problem found if validation fails (nothing written on
    failure — see below);
  - the warning: _"Adds everything as new records. Importing the same file
    twice will duplicate your data."_
  - actions: **Add N records** (primary, gradient where the screen uses it) /
    **Cancel**.
- After confirm: write in dependency order — projects → habits → tasks →
  completions — remapping ids as we go; progress `Added 12 / 54`; result
  dialog or toast: "Added 3 habits, 40 completions, 9 tasks and 2 projects";
  failures listed per record (id + reason) rather than swallowed.

### Import semantics

- **New records only.** `dataLayer.createProject/createHabit/createTask`
  generate the new id (`generateRecordId()`, 15 chars, same as creates) and
  the apply step maps the file's id to the created record's id as it goes;
  references are rewritten through those maps: `task.projectId`,
  `habit.projectId`, `completion.habitId`.
- **Same write path as the UI**: a new
  `dataLayer.createCompletion(data)` alongside `createHabit` / `createTask` /
  `createProject` — insert into Dexie with `_synced: false` and enqueue a
  `create` on the sync queue. The existing sync engine pushes them (offline
  safe, retried, idempotent, SYNC-3).
- **Preserve**: statuses (`done`, `archived` imported as they are), priority,
  size, dates, labels, effort counts, schedule, colour, icon, goals, order,
  archived flag.
- **Validate everything first, write nothing on `ok: false`**:
  - `format === 'paced-export'`, `version <= 1`;
  - `data` is an object; each table (when present) is an array of objects;
    each record has a string `id` and its required fields (habit: `name`,
    `color`, `dailyCompletionGoal`; task: `title`, `status`; project: `name`;
    completion: `habitId`, `localDate`, `count`);
  - enum values are in the known sets (`TasksStatusOptions`,
    `TasksPriorityOptions`, `TasksSizeOptions`, habit colours) — unknown
    values are clamped to the default;
  - references resolve: a task/habit/completion whose parent id is not in
    the file is dropped from the plan with a reported reason (never a crash);
  - the same file twice is _not_ detected (that is the warning's job).
- `normaliseSchedule()` already maps malformed schedule JSON back to daily —
  reuse it instead of duplicating checks.

## New users: import prompt

- Shown on the **onboarding** welcome step (`src/routes/app/onboarding`,
  step 1 of 4), below the welcome card: "Bring your data with you" / "Have a
  Paced export? Import it and your projects, habits, history and tasks come
  with you." with an **Import a file** button (same picker + preview dialog);
  the existing **Skip** / **Next** move on. Importing sets a flag so
  `seedOnboardingData` is skipped when the tour completes.
- v1 accepts a **Paced export** (`.json`) only; the copy must say exactly
  that ("Paced export") and not promise TickTick/Todoist yet. Third-party
  importers (FEAT-5) plug into the same preview dialog later.
- After a successful onboarding import: skip seeding the sample data
  (`seedOnboardingData`) — the imported data is the welcome.

## Tests

- **Unit (pure, `src/lib/utils/export-import.test.ts`)**: fixture → export →
  validate → plan: id maps are complete and unique; every reference is
  rewritten; no `userId`/`_synced`/`sharedWith`/`mcp_tokens` leaks into the
  JSON; derived fields dropped; a v2 file is rejected; malformed records,
  unknown enums and dangling references are reported; a valid file always
  yields a plan; **validation failure yields zero writes**.
- **Data layer**: `createCompletion` inserts with `_synced: false` and a
  queued `create`; the import plan runs through the queue in order.
- **Playwright**: Settings → Data → Export produces a download whose
  `counts` match the seeded dataset; Import of that file into a second
  account/empty server adds the same counts; second import duplicates
  (documented behaviour).
- **Device check**: iOS + Android TestFlight — export opens the share sheet
  and import opens the file picker.

## Acceptance

1. Export from Settings produces one JSON with the envelope and the four
   tables; nothing from `mcp_tokens`, `users` or sharing is in the file.
2. Import into an empty account recreates projects, habits, completions and
   tasks with the same content and dates, all linked, all synced.
3. An invalid file changes nothing and says why.
4. A new user is offered import during onboarding, and importing skips the
   sample data.
5. `pnpm run check`, `lint`, unit tests and e2e are green; en + es messages
   added; light/dark screenshots checked (DESIGN.md Do's).

## Out of scope

- Merging into existing data or de-duplicating a repeated import.
- Third-party formats (TickTick, Todoist, Loop) — FEAT-5, same pipeline.
- Server-side endpoints — Paced is `adapter-static`; everything is client-side.
- CSV — an extra flavour of the same `PacedExport`; add later if asked.
- Scheduled / automatic backups.

## Decisions (owner sign-off, 28 Dec 2026)

1. Onboarding prompt ships in v1 with the Paced-export-only copy.
2. Done/archived items are imported as exported.
3. Preserve the original `createdAt`: accepted in spirit — the server's
   autodate field makes it impossible to carry the timestamp itself (see
   _Timestamps_), so the import keeps the original order instead.

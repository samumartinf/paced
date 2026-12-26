# Home screen widgets — design spec

**Status:** direction chosen (2026-12-24) — ready to build
**Date:** 2026-12-23 · updated 2026-12-24
**Owner:** Samuel
**Chosen direction:** **A · Arc grid** — prototypes: https://samumartinf.github.io/paced-widget-sketch/

## 1. Problem

Paced has no presence outside the app. Habits are a daily loop, the streak only
matters if you remember to open the app, and every competitor on the store
(Streaks, Habitica, Todoist, Things) ships a widget. A widget that shows
today's habits and tasks is the cheapest retention feature Paced can build, and
it is also a good App Store screenshot.

Goal: a **read-only "Today" widget** on the iOS and Android home screen that
shows today's habits with their completion state and a compact task summary.

**Non-goals for v1:** checking items off from the widget (v1.1), Lock Screen /
StandBy / accessory widgets (v1.1), macOS Notification Center / desktop
widgets, Windows Widgets Board, watchOS complications, background fetch or
push-driven refresh, and any new server endpoint (the widget never talks to
PocketBase).

## 2. Payoff

- One glance and you know: how many habits are left today, which ones, and what
  task is due next.
- Widgets refresh whenever the app writes a snapshot, so opening Paced once in
  the morning is enough to make the home screen truthful for the day.
- No new backend surface: all data is already in Dexie, the widget is a render
  target for a JSON file the app writes.

## 3. Model

### 3.1 Snapshot — the data contract

One JSON document, versioned, written by the app into shared storage the widget
extension can read (`WidgetSnapshot`):

```json
{
	"v": 1,
	"generatedAt": "2026-12-23T08:15:00Z",
	"localDate": "2026-12-23",
	"locale": "en",
	"week": [
		{ "date": "2026-12-17", "state": "done" },
		{ "date": "2026-12-18", "state": "done" },
		{ "date": "2026-12-19", "state": "missed" },
		{ "date": "2026-12-20", "state": "partial" },
		{ "date": "2026-12-21", "state": "done" },
		{ "date": "2026-12-22", "state": "missed" },
		{ "date": "2026-12-23", "state": "partial" }
	],
	"habits": [
		{
			"id": "h1",
			"name": "Gym",
			"icon": "dumbbell",
			"color": "#22c55e",
			"goal": 1,
			"count": 1,
			"done": true,
			"streak": 12
		},
		{
			"id": "h2",
			"name": "Read",
			"icon": "book-open",
			"color": "#3b82f6",
			"goal": 1,
			"count": 0,
			"done": false,
			"streak": 4
		},
		{
			"id": "h3",
			"name": "Journal",
			"icon": "pen-line",
			"color": "#a855f7",
			"goal": 1,
			"count": 1,
			"done": true,
			"streak": 31
		},
		{
			"id": "h4",
			"name": "Water",
			"icon": "droplet",
			"color": "#06b6d4",
			"goal": 4,
			"count": 2,
			"done": false,
			"streak": 0
		},
		{
			"id": "h5",
			"name": "Stretch",
			"icon": "activity",
			"color": "#f97316",
			"goal": 1,
			"count": 0,
			"done": false,
			"streak": 2
		}
	],
	"counts": { "habitsDone": 2, "habitsTotal": 5, "tasksDueToday": 3, "tasksOverdue": 1 },
	"nextTask": { "id": "t1", "title": "Send invoice", "due": "09:30", "priority": "high" },
	"tasks": [
		{ "id": "t1", "title": "Send invoice", "due": "09:30", "priority": "high" },
		{ "id": "t2", "title": "Book dentist", "due": "18:00", "priority": "medium" },
		{ "id": "t3", "title": "Review PR #71", "due": null, "priority": "low" }
	]
}
```

Rules (all computed in the web layer from Dexie, not in Swift/Kotlin):

- `habits`: `archived = false`, ordered by `orderIndex`, **max 6**, only the
  fields above. `count` is today's summed completion count for the habit
  (`habitCompletions.localDate === localDate`), `done` is `count >= goal` — the
  same rule the MCP `get_today_progress` tool already uses.
- `week`: seven entries, oldest first, ending on `localDate`; `state` is
  `done` when every non-archived habit reached its goal that day, `partial`
  when at least one completion exists, `missed` otherwise. Feeds the week
  dot row. Each entry also carries `intensity` (0..1: logged units ÷ units
  needed across the active habits, same as `getWeekDots`) so the widget can
  grade partial dots like the in-app `WeekDotRow`; decoders may ignore it.
- `counts`: over **all** habits and tasks, not just the truncated lists.
  `tasksOverdue` = `status != done` and `dueDate < today`; `tasksDueToday` =
  `status != done` and `dueDate` is today.
- `tasks` / `nextTask`: `status != done`, due today or overdue, sorted by
  `dueDate` then priority (`high` first), **max 3**; `nextTask` = first of that
  list (null if none). A task with no due time but due today shows `due: null`.
- `localDate` is the device's local `YYYY-MM-DD` (same formatter the data layer
  uses). The widget treats a snapshot whose `localDate` is not today as "stale"
  and renders the rollover state (habits unchecked, counts from `counts`
  zeroed for habits) until the app writes a fresh one — it never computes
  dates itself.
- Size cap: the document stays under 4 KB; no descriptions, no project names.

### 3.2 Where the truth lives

- **Dexie is the only source.** The widget reads the snapshot file; it never
  reads IndexedDB (different process) and never calls PocketBase.
- The app writes the snapshot: after any habit/task/project mutation
  (debounced 800 ms), after a sync pull that changed records, on app
  foreground/background (`visibilitychange`), after sign-in/out, and on a timer
  that fires at local midnight while the app is open.
- Identical snapshots are skipped (hash in `syncMeta` key `widgetSnapshotHash`)
  so a no-op save doesn't burn an iOS timeline reload.

### 3.3 Bridge

One Tauri command, one direction:

```
widget_snapshot_write(payload: String) -> Result<(), String>
```

- **iOS** (Swift, in the app target): writes `widget-snapshot.json` into the
  App Group container `group.app.paced.samuelmf` and calls
  `WidgetCenter.shared.reloadTimelines(ofKind: "Today")`.
- **Android** (Kotlin, in the app): writes `widget-snapshot` into
  SharedPreferences and sends the update broadcast to the Glance receiver.
- No read path in v1 (nothing to reconcile). Writes are coalesced: at most one
  reload per 15 s, and the snapshot write itself is allowed while offline.

### 3.4 Refresh budget

iOS gives a widget roughly 40–70 timeline reloads per day. The debounce,
hash-skip and midnight entry in the widget's `TimelineProvider` (a timeline
entry at local midnight that shows the "fresh day" state) keep a normal day
under ~20 reloads. Android uses `updatePeriodMillis = 1800000` (30 min, the
platform minimum) plus on-write broadcasts.

## 4. UX

**Chosen direction: A · Arc grid** (2026-12-24, after comparing three prototype
directions at https://samumartinf.github.io/paced-widget-sketch/). It is the one
direction built from Paced's own segmented completion arc, so the widget reads
like the app rather than a list skin, and it degrades cleanly from 6 tiles to 4
to fewer. The week dot row from direction C was kept as a shared component.

One widget, "Today", three sizes:

- **iOS small (2×2)** — header `Today` + `2/5`; a 2×2 grid of up to 4 arc tiles
  (no labels at this size; when there are more than 4 habits the header shows
  `+N`).
- **iOS medium (4×2)** — header `Today`, the 7-dot week row and `2/5`; a row of
  up to 6 arc tiles with 10.5 px labels under them; footer = `Send invoice
09:30` with a clock glyph and the overdue count in red (`1 overdue`). Habits
  beyond 6 appear in the header as `+N`.
- **Android (4×2, resizable to 2×2)** — same as iOS medium with 5 tiles; at 2×2
  it falls back to the small layout.

Tile anatomy (shared with the in-app `HabitArcTile`):

- ring = segmented arc, one segment per completion unit of the goal (goal 4 →
  4 segments); when done the ring is full, the disc is tinted at 14 % and a
  check badge appears bottom-right; the icon inside is the habit's Lucide icon
  (`HabitIcon`), colour from `getColorRGB(habit.color)`.
- done tile: label in the foreground colour; unfinished: muted label.
- week row: filled dot = `done`, half dot = `partial`, track dot = `missed`;
  today has a soft ring.

Shared rules:

- All-done state: every ring full, header `5/5`, the footer still shows the
  next task. No congratulatory copy on the widget.
- Empty states: no habits → "Add your first habit"; no tasks → "No tasks due";
  no snapshot → "Open Paced to get started".
- Tap anywhere opens Paced (v1 has no deep links).
- Light/dark follows the system; iOS 17 `containerBackground`; Android Glance
  Material You with the app seed colour.
- Localised widget copy in `en` and `es` chosen from `snapshot.locale`. Habit
  names are user content.
- Font: system. No brand logo in the widget body.

## 5. Where it is built

### iOS

- A new **WidgetKit extension target `PacedWidget`** declared in
  `src-tauri/gen/apple/project.yml` (XcodeGen is the source of truth for
  `tauri ios init`/`build`; the repo already commits `project.yml` and edits
  it — see PR #13/#21), then `xcodegen generate` and commit the regenerated
  `paced.xcodeproj`. Target type `app-extension`, platform iOS, sources in
  `src-tauri/gen/apple/PacedWidget/` (SwiftUI timeline + views + snapshot
  Codable), bundle id `app.paced.samuelmf.widget`, `NSExtension`
  `com.apple.widgetkit-extension`, deployment target iOS 15 (see
  "must be true").
- **App Group `group.app.paced.samuelmf`** on both targets:
  `paced_iOS.entitlements` + `PacedWidget.entitlements`
  (`com.apple.security.application-groups`). The group has to be registered on
  the Apple Developer portal and enabled on **both** App IDs
  (`app.paced.samuelmf` and `app.paced.samuelmf.widget`) — Apple does not allow
  automating that step, so it is a one-time manual action for Samuel.
- The Swift write path lives in the existing Rust/Swift bridge style (same
  place as the notification plugin's `msg_send` Swift drop-in under
  `src-tauri/src/`); nothing new in the app target beyond the file write and
  `WidgetCenter` call.

### Android

- Jetpack Glance (`androidx.glance:glance-appwidget`) — `PacedWidgetReceiver`
  in `src-tauri/gen/android/app/src/main/java/app/paced/samuelmf/widget/`,
  manifest `<receiver>` with `APPWIDGET_UPDATE`, `res/xml/paced_widget_info.xml`
  (min 2×2, max 4×2, update 30 min). Gradle: Glance + Compose runtime in the
  app module (already Compose-adjacent via Tauri's Android stack).
- Reads SharedPreferences written by the Rust side; no WorkManager in v1.

### Web (app layer)

- `src/lib/utils/widget-snapshot.ts` **(implemented)**:
  - `composeWidgetSnapshot(source, { today, locale })` — the pure projection
    (ordering, 6-habit / 3-task caps, counts, due-time formatting, week dots);
  - `buildWidgetSnapshot()` reads Dexie (`habits`, `habitCompletions`, `tasks`);
  - `writeWidgetSnapshotPayload(json)` hash-skips (`syncMeta['widgetSnapshotHash']`)
    then `invoke('widget_snapshot_write', { payload })` under `'__TAURI__' in window`;
  - `scheduleWidgetSnapshotWrite()` (800 ms debounce), `startWidgetSnapshotSync()`
    (foreground/background + online + local-midnight writes) — wired in
    `src/routes/app/+layout.svelte` with an `$effect` over the habits,
    completions and tasks stores.
  - Colours come from `rgbToHex(getColorRGB(color))`; the palette lives in
    `src/lib/utils/habit-colors.ts` so this module (and its Node tests) never
    imports the Lucide/i18n barrel in `utils.ts`.
  - `currentStreak()` in `habit-progress.ts` is now the one streak rule (hub
    and widget): consecutive goal-met days ending today, or yesterday while
    today is still open.
- No web/PWA widget (browser limit); the snapshot builder no-ops outside Tauri.
- **iOS native side (implemented, slice 2):** `widget_snapshot_write` in
  `src-tauri/src/lib.rs` → `PacedWidgetBridge.swift` (`@_cdecl`) writes
  `widget-snapshot.json` atomically into `group.app.paced.samuelmf` and calls
  `WidgetCenter.reloadTimelines(ofKind: "Today")` (coalesced to 1/15 s);
  `PacedWidget` WidgetKit extension target in `project.yml` (bundle id
  `app.paced.samuelmf.widget`, App Group entitlement on both targets, SwiftUI
  small/medium/large per §4, placeholder + stale states, midnight-rollover
  timeline). `release-mobile.yml` stamps the extension's
  CFBundleShortVersionString/CFBundleVersion from the tag (the app's own plist
  is stamped by tauri-cli) — without it App Store Connect rejects the bundle
  (ITMS-90473). Icon names map to SF Symbols inside the extension (no Lucide
  assets); unknown names fall back to `circle.fill`; build the extension with
  `-target PacedWidget` (no scheme).
- **Still to build:** Android SharedPreferences broadcast + Glance widget, the
  Settings → Integrations row, and the App Group registration on the Apple
  portal (`group.app.paced.samuelmf`, both App IDs — manual).

### Components (in the app)

The widget's two pieces are real app components first, so the widget preview and
the app never drift:

- `src/lib/components/habits/HabitArcTile.svelte` — props `habit`,
  `completions`, `size` (`sm` 40 | `md` 48 | `lg` 56), `showLabel`; reuses
  `HabitIcon`, `getColorRGB` and the same optimistic toggle as `HabitRow`.
- `src/lib/components/habits/WeekDotRow.svelte` — props `days`
  (`{ date, state }[]`), `summary` for the aria label; used in the widget medium
  header and (next) on the habits screen.
- `src/lib/utils/habit-progress.ts` — `countCompletionsOnDate` and
  `getWeekDots(habits, completions, today)`; unit-tested; the snapshot builder
  reuses them.

### Settings

`Settings → Integrations` gets one row, **Home screen widget** → a detail pane
with per-platform "how to add it" steps (iOS: long-press home screen → ＋ →
Paced; Android: long-press → Widgets → Paced) and a note that the widget shows
today's habits and tasks. Copy in `en`/`es` like the rest of settings.

## 6. Offline and sync implications

- The widget is **read-only**, so there is no write-back path to reconcile and
  no new conflict rule: `habitCompletions` keep the existing last-write-wins
  sync, and the snapshot is a projection of what the local DB currently says.
- Offline: completing a habit offline updates Dexie → snapshot written → the
  widget is correct immediately; the sync engine pushes the completion when
  online (unchanged behaviour).
- Other device edits arrive on the next foreground sync (every 30 s while
  visible) and the snapshot is rewritten then. There is **no background
  refresh** in v1: if the app is never opened, the widget shows the last
  snapshot. This is stated in the spec and the docs, not advertised.
- Midnight: if the app is open, the
  timer writes a fresh snapshot; if it isn't, the widget's own timeline entry
  at 00:00 renders the stale-date state (habit ring resets to "0/N" styled as
  "Open Paced to refresh", counts still visible) until the next app write.

## 7. Rollout

- **iOS first** (the larger user base), Android in the same release if the
  Glance part lands in time, otherwise 0.1.x+1.
- Must be true before any promise is made:
  - App Group registered on the portal and enabled on both App IDs (manual,
    Samuel) — without it the widget cannot read the snapshot on device.
  - **Version sync:** the widget extension's `CFBundleShortVersionString` and
    `CFBundleVersion` must equal the app's (tauri-cli stamps only the app; a
    mismatch is an upload rejection). Set `MARKETING_VERSION` /
    `CURRENT_PROJECT_VERSION` on both targets and drop the hardcoded
    `CFBundleShortVersionString: 0.1.25` currently in `project.yml`, or add a
    CI step that patches the extension's Info.plist before export. Test by
    checking the built IPA's `PlugIns/PacedWidget.appex/Info.plist`.
  - CI signing: `xcodebuild -allowProvisioningUpdates` with the Admin API key
    must create the profile for `app.paced.samuelmf.widget` (it already does
    for the app). If the extension's profile needs an App Group capability and
    fails in CI, create the profile once in the portal.
  - A device build (paid team ✓) added to `release-mobile.yml` once; the
    simulator smoke test is enough after that.
- TestFlight internal build with the widget before submitting; App Store
  screenshots + "What's new" mention the widget once it ships.
- `docs/` gets a short `docs/widgets.md` for self-hosters.

## 8. Upstream contribution

Upstream context: `tauri-apps/tauri#9766` ("iOS/Android Widget support") was
**closed on 2025-11-23** with "better to look into a plugin" — Tauri core will
not ship a widget API. The community answer is
[`tauri-plugin-widgets`](https://github.com/s00d/tauri-plugin-widgets) (MIT,
v0.9.0, Android Glance + Apple WidgetKit + a JSON IR, App Group store, reload
plumbing, and a `tauri-plugin-widgets-api init-ios` CLI that patches
`project.yml`). It is young (created Feb 2026, single maintainer).

So the upstream gap is **documentation and the XcodeGen/CI recipe**, not a new
engine. If our solution works cleanly, the contributions in order are:

1. **tauri-docs**: a "Home screen widgets" guide under Develop → iOS/Android —
   the issue's own ask ("some sort of guide would be pretty useful"): adding a
   WidgetKit target via `project.yml` (no Xcode clicking), App Group entitlements
   on both targets, writing the shared snapshot from Rust, and a pointer to the
   community plugin. Keep it framework-agnostic.
2. **tauri-plugin-widgets**: the Paced-verified XcodeGen-only `project.yml`
   diff and GitHub Actions notes (version stamping of the `.appex`, automatic
   provisioning of the extension profile with an App Store Connect API key) —
   the plugin's iOS guide currently assumes Xcode UI steps.
3. Only if we end up with our own reusable crate and it stays small: publish
   the bridge as a tiny plugin. Not the goal.

Acceptance for any upstream PR: reproducible on a fresh `pnpm tauri ios init`
project, tested on the current Xcode (26/27), includes the `project.yml` diff.

## 9. Decisions

Resolved with the direction choice (2026-12-24):

1. **Direction** — **A · Arc grid**; the week dot row from C ships as the
   `WeekDotRow` component.
2. **Own bridge, not `tauri-plugin-widgets`** for v1 (the snapshot is read-only
   and tiny); revisit the plugin when interactive check-off arrives.
3. **v1 content** — habits + task summary (small: tiles + fraction; medium:
   week row + tiles + next task/overdue).
4. **Interactive check-off** — v1.1 (iOS 17 AppIntents / Glance action plus a
   write-back path into the sync outbox).

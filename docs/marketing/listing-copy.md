# Store listing copy — refresh proposal

**Status:** draft for sign-off — 29 Dec 2026. The live listings stay as they
are until approved; after sign-off this replaces the copy in
`docs/store-listings.md` and is uploaded to both consoles in the same PR that
changes the copy (canonical rule at the top of that file).

What this changes and why:

- **Subtitle carries search terms.** "Habits & tasks all in one" describes the
  product but matches nobody's query. "Habit tracker & to-do list" (26 chars)
  keeps the promise and covers the two phrases people type.
- **Keywords deduplicated and widened** — words already in the subtitle are
  removed, new ones added (planner, checklist, offline, widget).
- **Description leads with the user's outcome** (see what's left today), then
  the differentiators in the order a new reader cares: Today, habits, tasks,
  offline, privacy, AI, widgets. Claims match what ships (Today view, home
  screen widgets, MCP with read-only tokens, offline sync).
- **Plain, concrete sentences.** No "revolutionary", no "first MCP app", no
  user counts. What's New is one short paragraph instead of a changelog dump
  (the full change history lives in the App Store version history anyway).

## App Store (en-GB)

**Name:** Paced (unchanged)

**Subtitle** (30 max; 26):

```
Habit tracker & to-do list
```

**Keywords** (100 max; 94) — replaces
`habit,tracker,task,manager,streak,routine,daily,goal,to-do,kanban,project,productivity,multiplatform`:

```
task,manager,streak,routine,daily,goal,kanban,productivity,planner,checklist,offline,ai,widget
```

**Promotional text** (170 max; 162) — updatable without review:

```
New: a Today view that shows what's left today — overdue, due today, then habits — plus home screen widgets, MCP for your AI assistant, and reliable offline sync.
```

**Description** (replaces the 0.1.47 text in `docs/store-listings.md`):

```
Paced is the calmest way to see what's left today — and get it done.

Habits and tasks in one place, on every device, working offline and syncing when you're back. Free, no ads, no tracking.

WHAT'S NEXT, AT A GLANCE
Open Paced and you see today: what's overdue, what's due today, then the habits you're still to do. Tick something off and it moves to Done today. One tap is all it takes.

HABITS THAT STICK
Every day, certain days, a number of times a week, or monthly. Completion arcs show how much of today is left; streaks keep the chain going.

TASKS THAT STAY OUT OF THE WAY
Board, list and card views. Priorities, due dates, projects. Drag to reorder; archive when done.

WORKS OFFLINE, EVERYWHERE YOU ARE
Native apps for iPhone, iPad, Android and desktop, plus the web app. Log a habit on the Tube — it syncs when you're back online.

YOUR DATA STAYS YOURS
Your data lives in PocketBase. Use the hosted server, point the app at your own, or export everything as JSON at any time. No ads. No third-party analytics. No tracking.

WORKS WITH YOUR AI ASSISTANT
Paced speaks MCP, so Claude and other assistants can read your habits and tasks — "what's on my plate today?" — with optional read-only tokens.

HOME SCREEN WIDGETS
See today's list without opening the app.

Spanish is fully supported. Paced is made by one independent developer who uses it every day.
```

**What's New** (for the next submission; ~1 short paragraph — Apple shows the
first ~3 lines):

```
A Today view that shows what's left today — overdue, due today, then habits. Home screen widgets, MCP access for your AI assistant, and more reliable offline sync.
```

## Google Play (en-GB)

**Title** (30 max; 21) — currently just `Paced`:

```
Paced: Habits & Tasks
```

**Short description** (80 max; 72 — unchanged, it already does the job):

```
Habits, tasks and projects that sync across every device — with your AI.
```

**Full description** (replaces the current copy — first two lines are what
shows collapsed, so the outcome comes first and the keyword paragraph stays
near the top naturally):

```
See what's left today, tick it off, and get on with your day. Paced puts habits and tasks in one calm, offline-first app — on web, iPhone, Android and desktop. Free, no ads, no tracking.

A DAY THAT MAKES SENSE
Paced opens on today: overdue tasks, what's due today, then the habits you still have to do — and a Done today list that fills up as you go. One tap completes anything.

HABITS THAT STICK
Daily or weekly schedules: every day, specific days, a number of times a week, or monthly. Completion arcs and streaks make progress visible at a glance.

TASKS, ACTUALLY ORGANISED
Kanban, list and card views with priorities, due dates and projects. Drag to reorder, archive done tasks in one tap.

OFFLINE-FIRST, EVERYWHERE
Native iOS and Android apps, desktop (macOS, Windows, Linux) and the web. Changes made offline sync when you're back.

PRIVATE BY DESIGN
Your data lives in PocketBase — use the hosted server or point Paced at your own. Export everything as JSON any time. No third-party analytics, no tracking, no ads.

WORKS WITH YOUR AI ASSISTANT
Paced works with Claude and other AI assistants through MCP (Model Context Protocol), so you can ask your assistant about your habits and tasks. Generate a token in Settings → Connect AI, including a read-only option.

WIDGETS AND REMINDERS
See today's list on your Home Screen. Task and habit reminders are scheduled with iOS and Android directly, so they fire even when the app is closed — with a Mark done action on the notification.

Spanish is fully supported. Made by one indie developer who uses it daily.
```

## Notes for the upload

- App Store: fields are editable on the next version draft. 0.1.47 is in
  review right now — do not pull it; apply the copy to the version after it
  (0.1.49) or whenever Apple lets us through. Promotional text can be changed
  at any time and does not need review.
- Play: a listing edit needs the production permission (same 403 as the
  release commit earlier if the service account has not been granted it);
  otherwise paste into the Console and commit.
- Keep `docs/store-listings.md` in sync in the same PR as the console change.

# Store listing copy — the canonical text

The Play Store and App Store listings are edited in the consoles; this file is
the versioned copy so the claims can be reviewed with the code. Update this
file in the same PR as the change it describes.

## Claims to keep out

| Claim                                                         | Why                                                                                                                                         |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| "the first habit app with an MCP server" / "first … with MCP" | Not provable; rivals ship MCP too. Say "works with Claude and other AI assistants".                                                         |
| "lock screen widgets"                                         | `PacedWidget.swift` ships `.systemSmall/.systemMedium/.systemLarge` home-screen widgets only. Say "widgets" (home screen), not lock screen. |
| Any user-count ("thousands of users")                         | Removed from the landing footer (TRUTH-1). Keep it out of listings too.                                                                     |

## Status (1 January 2027)

- **Google Play** — applied via the Play Developer API with the release service
  account: short description below, and the MCP paragraph in the full
  description. Read back after commit to confirm. The full description was
  rewritten on 1 Jan 2027: the old emoji-heading text (🌍 📊 🤖 ✅ 📋 🔔 📈 ✨)
  is replaced by the App Store copy above.
- **App Store** — the live version (0.1.30) cannot be edited while
  `READY_FOR_SALE`, so the corrected copy lives in the **0.1.47 draft**
  (`PREPARE_FOR_SUBMISSION`, build 0.1.47 attached, export compliance
  answered, release type after approval). It goes live when 0.1.47 is
  submitted and approved.
- **App privacy label (App Store Connect → App Privacy)** — no public API.
  Must be set in the web UI using the table below; the stored page still says
  **Data Not Collected** until then.

## Google Play

Short description (72 chars, applied):

> Habits, tasks and projects that sync across every device — with your AI.

Full description (en-GB) — rewritten 1 Jan 2027 to the App Store copy: no emoji
in the section headings, current features (habit schedules, XS–XL sizes,
read-only MCP tokens):

```
One app. Every device. Always in sync.

Paced combines habit tracking and task management into one beautiful, focused experience. Whether you're building a morning routine, managing work projects, or just trying to drink more water — Paced keeps everything in one place, synced across all your devices.

HABITS THAT STICK
Track daily and weekly habits with flexible schedules — every day, specific days, a number of times a week, or monthly. Visual streaks keep you motivated — don't break the chain. Colour-coded categories, custom icons, and completion arcs make your progress visible at a glance.

TASKS, ACTUALLY ORGANISED
Kanban boards, priority levels (XS–XL sizing), due dates, and projects. Drag and drop to reorder. Filter by project or priority. Archive done tasks in one tap. It's task management that stays out of your way.

PRIVATE BY DESIGN
Your data lives in PocketBase — self-host it and it stays entirely under your control. No third-party analytics, no tracking, no ads.

EVERYWHERE YOU ARE
Native iOS, Android, desktop (macOS/Windows/Linux), and web. Offline-ready — log habits on the Tube, syncs when you're back online.

WORKS WITH YOUR AI ASSISTANT
Paced works with Claude and other AI assistants through MCP (Model Context Protocol), so you can ask your assistant about your habits and tasks. Generate a token in Settings → Connect AI — including a read-only option.

MADE FOR HUMANS
Home screen widgets, dark mode, haptic feedback, and thoughtful micro-interactions. Not another corporate productivity tool — built by an indie developer who actually uses it.
```

## App Store

Subtitle: `Habits & tasks all in one` (unchanged).

What 0.1.47 changes against the live 0.1.30 text:

- "lock screen widgets" → "Home screen widgets" (it is what the app ships).
- "Your data lives in your own PocketBase instance" → "Your data lives in
  PocketBase — self-host it and it stays entirely under your control" (the
  hosted server is the default; self-hosting is the option).
- Habit schedules in the Habits section.
- New "WORKS WITH YOUR AI ASSISTANT" section with the canonical MCP sentence,
  mentioning read-only tokens.

### 0.1.47 description (en-GB)

```
One app. Every device. Always in sync.

Paced combines habit tracking and task management into one beautiful, focused experience. Whether you're building a morning routine, managing work projects, or just trying to drink more water — Paced keeps everything in one place, synced across all your devices.

HABITS THAT STICK
Track daily and weekly habits with flexible schedules — every day, specific days, a number of times a week, or monthly. Visual streaks keep you motivated — don't break the chain. Colour-coded categories, custom icons, and completion arcs make your progress visible at a glance.

TASKS, ACTUALLY ORGANISED
Kanban boards, priority levels (XS–XL sizing), due dates, and projects. Drag and drop to reorder. Filter by project or priority. Archive done tasks in one tap. It's task management that stays out of your way.

PRIVATE BY DESIGN
Your data lives in PocketBase — self-host it and it stays entirely under your control. No third-party analytics, no tracking, no ads.

EVERYWHERE YOU ARE
Native iOS, Android, desktop (macOS/Windows/Linux), and web. Offline-ready — log habits on the Tube, syncs when you're back online.

WORKS WITH YOUR AI ASSISTANT
Paced works with Claude and other AI assistants through MCP (Model Context Protocol), so you can ask your assistant about your habits and tasks. Generate a token in Settings → Connect AI — including a read-only option.

MADE FOR HUMANS
Home screen widgets, dark mode, haptic feedback, and thoughtful micro-interactions. Not another corporate productivity tool — built by an indie developer who actually uses it.
```

### 0.1.47 What's New (en-GB)

```
Home screen widgets, habit schedules (every day, specific days, N times a week or monthly) and new Day · Week · Cards views on the Habits tab.
Spanish is now complete across the app, including sign-in and toasts.
Offline sync is more reliable: changes made without a connection sync cleanly, with retry and clear status.
Connect Claude and other AI assistants through MCP — now with read-only tokens and shared projects.
Pinch and double-tap zoom are disabled in the native apps, so tapping a button twice no longer zooms the page.
The "Use my own server" control on sign-in now matches the rest of the login screen.
Export and import all your data as a JSON file — find it in Settings → Data.
Home is now a Today list: overdue and due-today tasks, then habits, then Done today. Tap the box to tick a task off and it moves to Done today. Settings → Today adds an optional switch that changes the task order daily.
Dark mode no longer drops to white text on a white background.
```

### App privacy label (App Store Connect → App Privacy)

The stored page says **Data Not Collected**. That is wrong for the hosted
service (`paced-pb.samuelmf.com`), which stores what the app syncs. Answer it
as **Data Linked to You**, purpose **App Functionality**, **not used to track**:

| Apple data type                   | Collected?   | Notes                                        |
| --------------------------------- | ------------ | -------------------------------------------- |
| Contact Info → Email Address      | Yes (linked) | Account email for sign-in / OTP.             |
| Contact Info → Name               | No           | Username is derived, not a real name.        |
| User Content → Other User Content | Yes (linked) | Habits, tasks, projects, completion history. |
| Identifiers → User ID             | Yes (linked) | PocketBase user id.                          |
| Diagnostics / Usage Data          | No           | No analytics SDK.                            |
| Tracking                          | No           | Nothing is used to track across apps/sites.  |

Self-hosters point the app at their own PocketBase, so their data never reaches
the hosted service; the label describes the hosted default.

Keep the privacy policy URL pointing at `/privacy` (the page whose "Last
updated" date is fixed by TRUTH-5).

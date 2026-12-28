# Today view (FEAT-2, DES-4)

**Status:** spec for sign-off, 28 Dec 2026.
**Goal.** The Home tab becomes one honest answer to "what's left today?":
tasks first (overdue, due today, coming up), then habits still due today, then
**Done today**. One tap completes anything; a completed item visibly flies
into Done today. Nothing new to configure, nothing new to store — except one
opt-in, client-side setting that keeps the task order from freezing.

Decisions taken (owner, 28 Dec 2026):

1. **Tasks first, then habits** — Task sections, then Habits, then Done today.
   Sections are sized so the common day fits one screen.
2. **Task order varies day to day** — but always after urgency (overdue → due
   today → coming up). Client-side only; a toggle in Settings; off unless
   asked for. (See _Rotation_.)
3. **"Today" for a task is `dueDate`** — no new plan date. Undated tasks stay
   on the Tasks tab.
4. **Habits**: a habit shows while it is due (schedule/quota) and below its
   daily goal. Completed habits move to Done today like tasks.
5. **Done today** holds tasks completed today and habits whose goal was met
   today, newest first; both leave the open list the moment they are done.
6. **One-tap is taught, not redesigned**: the onboarding tour gains a step
   pointing at the checkbox, plus a one-time inline hint for existing users.
7. **The transition is the reward**: strike, then a real move from the open
   list to Done today; the same motion is used on the Tasks screens.
8. **Navigation stays Home** — same label, same route (`/app/dashboard`).
9. **Trust the rule** — no manual reorder in v1.

## 1. Research: why lists go blind

The "I stopped seeing it" problem is documented in a few literatures. What
each supports for this spec:

| Finding                                                                                                                                                                                                                                                                                                                                                                                                                                       | Source                                                                                                                                    | What it implies here                                                                                                                                           |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Habituation** — a behavioural response decreases with repeated, unchanged stimulation; it is not sensory fatigue.                                                                                                                                                                                                                                                                                                                           | Rankin et al. 2009, _Neurobiology of Learning and Memory_ — [PMC2754195](https://pmc.ncbi.nlm.nih.gov/articles/PMC2754195/)               | The same item, in the same place, with the same look, stops eliciting a reaction. Change something about its presentation now and then.                        |
| **Repeated, low-information alerts lose acceptance**: in 112 primary-care clinicians over 3.5 years (EHR data), the likelihood of accepting a reminder dropped **30% for each extra reminder in the same encounter and 10% for every 5-point rise in the share of repeated reminders**; one-third of clinical reminders were repeats for the same patient within a year. Notably, _newly deployed_ alerts did **not** simply decay over time. | Ancker et al. 2017, _BMC Medical Informatics and Decision Making_ 17:36 — [PMC5387195](https://pmc.ncbi.nlm.nih.gov/articles/PMC5387195/) | The problem is repetition-without-change, not age. A task that stays identical on screen every day is that repeated reminder.                                  |
| **Banner blindness / selective attention** — people learn to ignore whatever sits where uninformative things usually sit, by position and look.                                                                                                                                                                                                                                                                                               | Pernice, Nielsen Norman Group 2018 — [nngroup.com](https://www.nngroup.com/articles/banner-blindness-old-and-new-findings/)               | Fixed positions earn blindness; familiar rows in a familiar order get skimmed. Position must carry meaning (urgency) but not be the only thing that changes.   |
| **Choice overload** — a larger assortment (e.g. 24 vs 6 jams) attracts attention but reduces the share of people who actually act.                                                                                                                                                                                                                                                                                                            | Iyengar & Lepper 2000 — [PDF](https://faculty.washington.edu/jdb/345/345%20Articles/Iyengar%20%26%20Lepper%20%282000%29.pdf)              | A bounded list is not a limitation to apologise for. Cap what is shown; leave the rest one link away.                                                          |
| **Little's law** — in any stable system, the average number of items present equals the arrival rate times the average time each item spends there (L = λW).                                                                                                                                                                                                                                                                                  | Little 1961; [Wikipedia](https://en.wikipedia.org/wiki/Little%27s_law)                                                                    | If the list keeps growing, every item waits longer and the list as a whole gets slower to clear. Adding more to the visible list does not make anyone do more. |
| **Unfinished tasks stay on the mind** (Zeigarnik 1927; resumed-task effect, Ovsiankina) — recalled/resumed better than finished ones.                                                                                                                                                                                                                                                                                                         | Zeigarnik 1927; [2025 meta-analysis](https://www.nature.com/articles/s41599-025-05000-w)                                                  | Open items will nag either way. The job of Today is to make the open set small and truthful, not to hide it.                                                   |
| **The progress principle** — among all workday events, visible progress in meaningful work is the strongest driver of engagement and mood.                                                                                                                                                                                                                                                                                                    | Amabile & Kramer, _The Power of Small Wins_, HBR May 2011 — [hbr.org](https://hbr.org/2011/05/the-power-of-small-wins)                    | Logging "I worked on this" has real force — this is the research home of the captured _worked on this_ idea (§9).                                              |

Two related notes, kept out of the table because they are looser fits:
Kanwisher's **repetition blindness** (1987, [PubMed](https://pubmed.ncbi.nlm.nih.gov/3691023/))
shows a second instance of the same item in quick succession can go
unregistered — a perceptual cousin of the same failure, not evidence about
task lists. Mehrotra & Musolesi's in-situ notification study
([CHI 2016](https://mircomusolesi.org/papers/chi16.pdf)) is about
notifications, not lists — Paced's home stays quiet; nothing here adds
reminders.

**What we do about it** (five levers, three of them in this build):

1. **Urgency tiers** — overdue before today before later; deadline always wins
   over any variation. (Built.)
2. **Bound the visible list** — fit one screen, put the rest behind "N more".
   (Built, §3.)
3. **Rotate within equal tiers, daily, opt-in** — the antidote to habituation
   and fixed positions that does not fight urgency. (Built, §4.)
4. **Make work visible without completion** — _worked on this_ log.
   (Captured, §9, not in this build.)
5. **Close the loop convincingly** — one tap, satisfying transition, Done
   today. (Built, §5–§6.)

## 2. What the Home screen shows

One list, five sections in this order. Empty sections are omitted.

| #   | Section        | What's in it                                                                                              | Section shows when |
| --- | -------------- | --------------------------------------------------------------------------------------------------------- | ------------------ |
| 1   | **Overdue**    | `status` in `todo`/`in-progress`, `dueDate < today`                                                       | ≥ 1                |
| 2   | **Due today**  | `status` in `todo`/`in-progress`, `dueDate == today`                                                      | ≥ 1                |
| 3   | **Coming up**  | `status` in `todo`/`in-progress`, `today < dueDate ≤ today + 7`                                           | ≥ 1                |
| 4   | **Habits**     | `isOpenOn(habit, completions, todayKey)` — due (schedule or weekly quota), goal not yet met, not archived | ≥ 1                |
| 5   | **Done today** | tasks: `status == done` touched today; habits: today's count ≥ goal                                       | ≥ 1                |

Rules and exclusions:

- **Tasks** are the ones the user can see (own + shared projects, the same
  filter `dataLayer.getTasks()` already applies). `archived` and `done` tasks
  are not open. Undated tasks are **not** on Home — they live on the Tasks tab.
- **Habits** use `isOpenOn` from `src/lib/utils/habit-progress.ts`, the same
  function the current Home uses, so schedules (daily, weekdays, weekly quota,
  monthly) need no new logic. Weekly-quota habits are open every day until
  the week's quota is met (existing `isOpenOn` behaviour). **DES-4**: the
  "finished habit keeps its slot" half is already fixed in the current code
  (`HomeScreen.svelte` filters with `isOpenOn` before the cap); what remains
  is the silent cap — a fourth habit never appears and nothing says so — and
  the "N more" link in §3 closes that.
- **Dates are compared as local date keys**, not as timestamps. The current
  Home computes `overdue` with `new Date(dueDate) < new Date()` and then
  removes those from `dueToday`; a date-only `dueDate` parses as midnight, so
  a task due _today_ is already "less than now" and lands in the overdue
  group (invisible today because both feed one unlabelled block, but it would
  be wrong the moment the list has an Overdue heading). Today uses
  `toLocalDateKey` against `toLocalDateKey(new Date())` throughout.
- **Done today**: a task counts as done today when `status == done` and its
  last write (`_updatedAt`, the epoch-ms column every local write sets; falls
  back to `updatedAt`/`createdAt` strings) falls on today's local date. A
  habit counts when today's unit count ≥ its daily goal. `localDate` for the
  habit side is the existing `toLocalDateKey(new Date())`.
- **A done task edited later today** (e.g. you change its title) stays in Done
  today — its write time is still today. An _old_ done task edited today will
  appear in Done today too; the only way to avoid that would be a dedicated
  `completedAt` field (new column + migration + export/import change). Out of
  scope; noted as an open question (§10).
- **Header**: none. No greeting, no date string (DESIGN.md) — the tab bar and
  the page title are the chrome. The one progress element is the small
  **"N of M done"** line in the top-right of the list header (tasks + habits
  completed today over tasks + habits open or completed today), replacing the
  current week strip as Home's only summary.
- **Empty day** (no open tasks, no open habits): the existing
  `home_all_clear` message and nothing else, no empty section headers. When
  everything left is done but Done today has items, the list is just Done
  today with the all-clear line above it.
- **Order inside each section**:

| Section    | Primary                                                                               | Tie-break                                                    |
| ---------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Overdue    | priority (`urgent` > `high` > `medium` > `low`)                                       | oldest due date first, then rotation (§4) or `createdAt` asc |
| Due today  | priority desc                                                                         | rotation (§4) or `createdAt` asc                             |
| Coming up  | due date asc                                                                          | priority desc, then rotation (§4) or `createdAt` asc         |
| Habits     | `orderIndex` asc (the user's own habit order)                                         | `name` asc                                                   |
| Done today | completion time desc (task `_updatedAt`, habit latest today completion `completedAt`) | —                                                            |

- **"N more" links** sit under a capped section and navigate to the full tab
  (`/app/todos` or `/app/habits`). No filter query in v1 — the tabs open as
  they are.

**What changes against today's Home** (so nothing changes quietly):

- Undated tasks leave Home. Today's Home appends tasks that are `urgent` /
  `high` or `in-progress` even with no due date; Today is dated-only by
  decision (open question 10).
- The single unlabelled Tasks block becomes the three labelled task sections.
- The seven-dot week line leaves Home (it is the Habits tab's job; open
  question 9) and is replaced by the one-line "N of M done" count.
- The old `slice(0, 3)` / `slice(0, 6)` caps become §3's budget with "N more".

## 3. Fitting the screen

The list is sized to the viewport instead of a fixed cap, because "3 habits
and 6 tasks" is arbitrary: on a tall phone it under-fills and on a small one
it scrolls. Row height is measured once per render (a hidden probe row, not a
hard-coded constant), section headers and the "N more" lines have fixed
heights, and a pure function distributes the rows:

```
budget = floor((viewportHeight - chrome) / rowHeight)   // chrome = top bar, tab bar, section headers
allocation order:
  1. Overdue        up to 3 rows (never capped below 1 when it could fit)
  2. Due today      up to 4 rows
  3. Habits         at least 3 rows if any are open (DES-4's "a fourth never appears"), up to 5
  4. Coming up      up to 2 rows
  5. Done today     up to 3 rows
  total open rows (1–4) hard cap: 10
```

- Rows a section does not get are still counted and reachable through its
  "N more" link, which is always drawn when a section is capped (and shows the
  hidden count, e.g. **"2 more"**, **"4 more tasks"**).
- `computeTodayBudget({ height, rowHeight, counts })` lives in
  `src/lib/utils/today.ts` and is unit-tested: empty day, tiny viewport
  (degrades to 1 + 1 + 3 without overflow), huge viewport (still capped at 10
  open), every intermediate case.
- Before the height is known (first paint, SSR-less static shell, jsdom) the
  defaults are 3 / 3 / 3 / 2 / 3 — the numbers in the sketch.
- Sticky behaviour is deliberately absent: the page does not scroll in the
  common case; when it does (a 20-task day), it scrolls normally.
- List rows: reuse `TaskListItem` (compact) and `HabitRow` / a light
  `TodayHabitRow` wrapper so the habit ring + one-tap stay exactly as they are
  on the Habits tab. Habits are colour-coded; tasks are not (their project
  colour dot stays).

## 4. Rotation — the task order that does not freeze

**Setting.** Settings → Preferences gains one switch: **"Change task order
daily"** (`settings_rotate_tasks_title`) with the line _"Tasks due on the same
day trade places each day, so none of them stays out of sight."_
(`settings_rotate_tasks_desc`). Stored client-side only —
`localStorage['paced_rotate_tasks'] = '1'`, absent = off — like the theme
preference, so it never syncs, never touches the schema, and each device can
decide. **Default off.**

**Where it applies.** The task sections of Home (Overdue / Due today / Coming
up) and the default ordering of the Tasks tab where the same tie-break
currently falls back to `createdAt`. It never crosses a section, never
crosses a priority tier, and never touches habits or Done today.

**How.** Pure, deterministic, no storage beyond the flag:

```
rotationBase(task, userId)   = fnv1a32(`${userId}:${task.id}`)        // stable per task
dayOffset(userId, dayKey)    = fnv1a32(`${userId}:${dayKey}`)         // stable per day
orderedTieGroup(group)       = sortBy(group, rotationBase)
visibleOrder(group)          = rotate(orderedTieGroup(group), dayOffset % group.length)
```

- Within a tie group (same section **and** same priority) the sequence is
  fixed — same relative order every day — but the **starting point** moves by
  a pseudo-random amount each day. The list turns like a carousel: the order
  feels familiar, the top changes, and every item reaches the top of its group
  once every _n_ days.
- Stable during the day (same `dayKey` → same order), identical on every
  device (pure function of `userId`, task id, date), so it does not need to
  sync or be stored.
- Toggle off: the tie-break is the plain `createdAt` asc — predictable.
- When a group has one item, nothing changes. Rotation never reorders overdue
  below due today, or `high` below `medium`.
- The Tasks-tab list keeps its existing sort controls; rotation only replaces
  the final `createdAt` tie-break when the toggle is on.
- **Why this and not a shuffle or "least recently seen"**: a true daily
  shuffle reorders everything (noisy, feels random); a seen-counter needs
  local state per device and diverges between devices; the carousel is
  stateless, deterministic and "slightly changing" — which is what was asked
  for.

**What it does and does not solve.** Rotation keeps an item from occupying
the same pixel forever, which is the habituation/position problem. It does not
by itself make a large list small — that is the budget in §3 — and it does not
show what was _done_ on a task that is still open: that is §9.

## 5. One-tap completion, and teaching it

- **Tasks**: the checkbox is the completion control — tap it, the task
  becomes `done` (through `dataLayer.updateTask` as today; the queue and sync
  are unchanged). The checkbox gets a 44×44 px hit area (visual box unchanged)
  and a quiet hover/pressed state. Tapping the row text still opens the edit
  modal. No swipe-to-complete in v1.
- **Habits**: unchanged — tapping the ring/row increments as `HabitRow` does
  today. When today's count reaches the goal the habit leaves Habits and
  appears in Done today.
- **Teaching the checkbox** (owner: easiest for now, chosen):
  1. **Onboarding tour** — `TOTAL_STEPS` goes from 4 to 5 and a new step sits
     between _Welcome_ and _Tasks_: a drawing of a task row with the box
     highlighted — copy _"Tap the box to tick a task off. It moves to Done
     today at the bottom."_ / es _"Toca la casilla para marcar una tarea. Se
     mueve a Hecho hoy, abajo."_ — the step index labels update to `/ 5`.
  2. **First-time hint on Home** for everyone who has already onboarded: a
     single muted line under the first task section — _"Tap the box to tick a
     task off"_ — that disappears for good after the first completion
     (`localStorage['paced_done_hint']`). It is a line, not a tooltip; it
     never blocks the list.
- **Un-doing**: in Done today, tapping a task's checkbox sets `status` back
  to `todo` and the row flies back to its section (its due-date bucket);
  tapping a habit's ring there decrements today's count (existing toggle
  semantics) and it returns to Habits while below goal.

## 6. The move — completion motion

The completed item must _look like it moved_, not like it vanished and
something appeared elsewhere. Design and implementation notes:

- **Phase 1 — the tap (0 → 160 ms, `DUR.fast`)**: checkbox fills and the tick
  draws; habit ring closes; the row text gets its strike; a light haptic
  (`vibrate(10)`, same helper as habits).
- **Phase 2 — the move (160 → 620 ms)**: FLIP with the Web Animations API
  (implemented in `src/lib/utils/motion.ts` as `flyToDone`, next to the
  existing `animateIn` helper and using the same `EASE_OUT` and `DUR` scale — no
  library):
  1. Measure the row's box before the state change and, after the re-render,
     the destination row's box in Done today.
  2. Hide the destination row for the duration; animate a clone (or the
     leaving element, `position: fixed`) along old box → new box with
     `translate` and `scale` (height interpolates too), easing `EASE_OUT`,
     `DUR.slow` (460 ms).
  3. Everything between shifts at the same time with the same FLIP helper
     (translateY only, `DUR.base` 300 ms).
  4. On `finish`, remove the clone, show the Done row; the Done row gets a
     one-shot 160 ms tint settle.
- **Interruptions**: a second tap while one is flying starts its own flight;
  the helper settles the earlier one (`animation.finish()`) instead of
  throwing. If the list re-renders mid-flight (sync, new data), the flight is
  cancelled and the final layout is simply shown.
- **Reduced motion** (`prefers-reduced-motion: reduce`): the helpers already
  no-op under reduced motion (`prefersReducedMotion()` in `motion.ts`) — no
  flight; the Done row is simply there and the open row is gone (a 160 ms
  opacity fade at most). Same helper, checked in one place.
- **Tasks screens**: the same `flyToDone` when a task is marked done from a
  view that shows a done area (groups/columns); where the item simply leaves
  the list (e.g. an active-only filter), collapse + fade `DUR.base` instead of
  a jump. This is the "same for the task screens too" decision; no new motion
  styles beyond what §6 defines.
- **Tokens**: the existing scale in `motion.ts` / `app.css` (`DUR.fast/base/slow`,
  `EASE_OUT`). No bounce, no overshoot, no confetti — consistent with
  DESIGN.md.
- **Accessibility**: the status change is announced by whatever the row
  already exposes (checkbox `aria-checked`/`role="checkbox"`); the clone is
  `aria-hidden="true"`.

## 7. Empty, loading and error states

- First load before Dexie answers: the sections do not flicker in; the list
  is rendered once data is ready (same as today's Home).
- Nothing due: `All clear! No tasks need attention.` (existing key) with the
  Done today section below when there is something done.
- A failed completion write: the row reverts (the stores already revert on
  error) and the existing toast pattern reports it. No new error UI.

## 8. What changes in the code

- **New** `src/lib/utils/today.ts` — pure: `buildToday({tasks, habits, completions, today, rotate, userId})`
  → the five sections, per-section totals, capped counts via
  `computeTodayBudget`, `rotationBase`/`dayOffset`/`visibleOrder`,
  `isDoneToday`. Unit tests cover: buckets, priority ties, rotation on/off,
  rotation never crossing sections, budget math for 5 heights, done-today
  edge cases (task touched today, habit goal met, mid-date habit).
- **New** `src/lib/utils/rotate-preference.ts` — read/write the client flag
  (same shape as `theme-preference.ts`).
- **Rewritten** `src/lib/screens/HomeScreen.svelte` — the five sections,
  header count, "N more", uses `buildToday`. The week strip leaves Home (it
  lives on Habits).
- **Edited** `src/lib/components/todos/TaskListItem.svelte` — checkbox hit
  area, 1-tap complete path, optional `onFly` hook for the motion; **new**
  `TodayHabitRow.svelte` (thin wrapper over `HabitRow` data, same visuals).
- **Edited** `src/lib/utils/motion.ts` — add `flyToDone` + the FLIP helper
  beside `animateIn`, reusing `EASE_OUT`, `DUR` and `prefersReducedMotion`.
- **Edited** `src/routes/app/settings/+page.svelte` — the rotation switch in
  Preferences, reading `rotate-preference`.
- **Edited** `src/routes/app/onboarding/+page.svelte` — 5 steps, new step 2
  drawing + copy, `TOTAL_STEPS` 5, step labels.
- **Edited** `messages/en.json`, `messages/es.json` — new keys:
  `today_title` (aria for the list), `today_progress`, `today_section_overdue`,
  `today_section_due_today`, `today_section_coming_up`, `today_section_habits`,
  `today_section_done`, `today_more`, `today_more_tasks`, `today_done_hint`,
  `today_one_tap_hint`, `settings_rotate_tasks_title`,
  `settings_rotate_tasks_desc`, `onboarding_one_tap_title`,
  `onboarding_one_tap_description`. Run `pnpm run gen:i18n`.
- **No schema change, no migration, no hook change, no MCP change.**
- **Docs**: DESIGN.md motion note (the move + reduced-motion rule), this
  file.

## 9. Captured, not in this build — "worked on this" (progress log)

The older idea, kept whole so it is not lost: **instead of a task size, a task
has a way to show the work already done on it.** Each day you touch a task
you tap "I worked on this"; it records the day, so progress is visible and
felt even when the task is not finished — and a stale task stops being
invisible because it can be _tended_ without being _closed_.

- **Why it fits**: the progress principle (Amabile & Kramer, §1) — visible
  progress in meaningful work is the strongest driver of how a workday feels;
  and Zeigarnik — open tasks stay on the mind, so giving them a "worked on"
  state answers the nagging without pretending they are done.
- **Sketch of the shape** (to be specified separately, not built):
  - New local table + PocketBase collection `task_work_logs`:
    `{ id, taskId, userId, workedAt, note? }` — append-only; one row per tap
    (or per day per task, deduped locally).
  - Entry point: a quiet **"Worked on this"** button in the task detail modal
    (and, later, a long-press on a row). Tap → log + toast "Logged today ·
    3rd day on this". Row subtitle shows "Worked on · 2d ago" when set.
  - Effect on Today: an open task last worked on today can sit quieter /
    later in its tier; a task untouched for 14+ days gets a quiet "12d" age
    mark. Rotation stays the primary anti-blindness lever until then.
  - Relation to existing fields: `effortCount` on tasks is currently unused
    by the UI; the log could replace it or leave it. To decide in its own
    spec.
  - **Open questions for that spec**: is a log entry just a timestamp or a
    note/counter? Does it sync (new collection + migration + export/import
    field, like every other table)? Does a logged day count anywhere (a
    streak per task?) — avoid turning it into gamification.
- **Why separate**: it needs a schema change, a new collection with rules and
  tokens, export/import coverage and its own tests; Today ships on the
  existing schema.

## 10. Open questions for sign-off

1. **Rotation default** — off, opt-in (§4) as decided. Confirm the switch
   lives in **Settings → Preferences** and the label above reads right.
2. **Rotation scope** — in this spec it covers Home's task sections _and_ the
   Tasks tab's default tie-break; is the Tasks tab in or out for v1?
3. **"Coming up" horizon** — next **7 days** (chosen here); alt: none, or
   end of the week (Sunday). A horizon keeps the list bounded.
4. **Done today default** — visible with its cap of 3 + "N more", or collapsed
   to one line ("Done today · 4") that expands? Recommendation: visible,
   because seeing the stack grow is the reward.
5. **`completedAt` on tasks** — accept the `_updatedAt` derivation (older done
   tasks edited today resurface in Done today) or add a `completedAt` field
   now? Recommendation: accept it now, revisit if it bothers real users.
6. **The one-time hint** — keep it for people who already onboarded, or rely
   on the tour alone? Recommendation: keep it; it is one line and one flag.
7. **Un-done from Done today** — task returns to `todo` (not its old
   `in-progress`), habit decrements by one. Confirm.
8. **"N more" destinations** — plain tabs for v1 (no filter query). Confirm.
9. **Week-dot line on Home** — drop it from Home (recommended: it duplicates
   the Habits tab) or keep it above the list while the budget allows?
10. **Undated urgent/high tasks** — with Today dated-only they no longer show
    on Home (they stay on Tasks). Confirm that is the intended trade.
11. **Header count** — the count is done today over tasks and habits that
    were due/dated today or completed today; the simpler alternative is just
    the number done today. Confirm which reads better.

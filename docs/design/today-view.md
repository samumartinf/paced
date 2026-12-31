# Today view (FEAT-2, DES-4)

**Status:** signed off 28 Dec 2026 (first round: direction A and the nine
points below; second round: the seven answers in §10).
**Goal.** The Home tab becomes one honest answer to "what's left today?": the
habits still due today first, then the tasks (overdue, due today, coming up),
then **Done today**. One tap completes anything; a completed item visibly
flies into Done today. Nothing new to configure, nothing new to store — except
one opt-in, client-side setting that keeps the task order from freezing.

Decisions taken (owner, 28 Dec 2026; §1 revised 31 Dec 2026):

1. **Habits first, then tasks** — Habits, then the task sections, then Done
   today (was "tasks first" on 28 Dec; with a busy day the habit rows fell
   below eight task rows and out of sight). Sections are sized so the common
   day fits one screen.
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
| **Choice overload** — a larger assortment (e.g. 24 vs 6 jams) attracts attention but reduces the share of people who actually act.                                                                                                                                                                                                                                                                                                            | Iyengar & Lepper 2000 — [PDF](https://faculty.washington.edu/jdb/345/345%20Articles/Iyengar%20%26%20Lepper%20%282000%29.pdf)              | Long lists suppress action; keep rows compact, the top short, and let the page scroll rather than pretend the list is short.                                   |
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
2. **Keep it ordered and compact** — urgency tiers first, dense rows; the page
   scrolls for the rest instead of hiding anything. (Built, §3.)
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
| 1   | **Habits**     | `isOpenOn(habit, completions, todayKey)` — due (schedule or weekly quota), goal not yet met, not archived | ≥ 1                |
| 2   | **Overdue**    | `status` in `todo`/`in-progress`, `dueDate < today`                                                       | ≥ 1                |
| 3   | **Due today**  | `status` in `todo`/`in-progress`, `dueDate == today`                                                      | ≥ 1                |
| 4   | **Coming up**  | `status` in `todo`/`in-progress`, `today < dueDate ≤ today + 7`                                           | ≥ 1                |
| 5   | **Done today** | tasks: `status == done` and `completedAt` today; habits: today's count ≥ goal                             | ≥ 1                |

Rules and exclusions:

- **Tasks** are the ones the user can see (own + shared projects, the same
  filter `dataLayer.getTasks()` already applies). `archived` and `done` tasks
  are not open. Undated tasks are **not** on Home — they live on the Tasks tab.
- **Habits** use `isOpenOn` from `src/lib/utils/habit-progress.ts`, the same
  function the current Home uses, so schedules (daily, weekdays, weekly quota,
  monthly) need no new logic. Weekly-quota habits are open every day until
  the week's quota is met (existing `isOpenOn` behaviour). **DES-4**: the
  "finished habit keeps its slot" half is already fixed in the current code
  (`HomeScreen.svelte` filters with `isOpenOn` before its cap); the remaining
  half — a fourth habit silently never appearing — goes away with the caps
  (§3): every open habit is listed.
- **Dates are compared as local date keys**, not as timestamps. The current
  Home computes `overdue` with `new Date(dueDate) < new Date()` and then
  removes those from `dueToday`; a date-only `dueDate` parses as midnight, so
  a task due _today_ is already "less than now" and lands in the overdue
  group (invisible today because both feed one unlabelled block, but it would
  be wrong the moment the list has an Overdue heading). Today uses
  `toLocalDateKey` against `toLocalDateKey(new Date())` throughout.
- **Done today**: a task counts as done today when `status == done` and its
  new **`completedAt`** falls on today's local date (the field is added in
  this build, §8). A habit counts when today's unit count ≥ its daily goal.
  `localDate` for the habit side is the existing `toLocalDateKey(new Date())`.
- **`completedAt`** (new on tasks): set to `new Date().toISOString()` when
  `status` moves to `done`, cleared (`null`) when it leaves `done`. Editing a
  done task later does not move it — its completion time is the moment it was
  ticked. Tasks completed before this release have no `completedAt` and
  simply do not appear in Done today. Field definition, migration and export/
  import handling: §8.
- **Header**: the title **"Today"** on the left (the page heading; Home stays
  the tab label and the route). On the right, once anything has been done, a
  small **"3 done today"** count — tasks + habits completed today. Done-only
  by decision: **positive feedback, no shame** — never "3 of 9", never a
  remaining count, and hidden at zero. No greeting, no date string
  (DESIGN.md).
- **Empty day** (no open tasks, no open habits): the existing
  `home_all_clear` message and nothing else, no empty section headers. When
  everything left is done but Done today has items, the list is just Done
  today with the all-clear line above it.
- **Order inside each section**:

| Section    | Primary                                                                                | Tie-break                                                                    |
| ---------- | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Overdue    | priority (`urgent` > `high` > `medium` > `low`)                                        | rotation (§4) when on; otherwise oldest due date first, then `createdAt` asc |
| Due today  | priority desc                                                                          | rotation (§4) or `createdAt` asc                                             |
| Coming up  | due date asc                                                                           | priority desc, then rotation (§4) or `createdAt` asc                         |
| Habits     | `orderIndex` asc (the user's own habit order)                                          | `name` asc                                                                   |
| Done today | completion time desc (task `completedAt`, habit latest today completion `completedAt`) | —                                                                            |

- **No caps, no "N more" links**: every item in a section is listed. Habits
  lead, then the task sections run by urgency, so the top of the page is the
  important part; a long day is a longer scroll (§3), never a hidden item.

**What changes against today's Home** (so nothing changes quietly):

- Undated tasks leave Home. Today's Home appends tasks that are `urgent` /
  `high` or `in-progress` even with no due date; Today is dated-only by
  decision.
- The single unlabelled Tasks block becomes the three labelled task sections.
- The seven-dot week line leaves Home (it is the Habits tab's job) and is
  replaced by the "N done today" count.
- The old `slice(0, 3)` / `slice(0, 6)` caps are removed: the list is complete
  and scrolls (there is no "N more").

## 3. Layout and scrolling

The list is complete and the page scrolls — nothing is capped and there is no
"N more" (decided 28 Dec 2026: _Done today sits at the bottom and you scroll
to see the whole list_). What "fit best we can" means in practice:

- **Dense rows inside one rhythm**: compact `TaskListItem` rows and
  `HabitRow` rows (the same heights as today — 56 px for a task row, the habit
  row's own height), a slim 28 px section label above each group with no card
  wrapper, short gaps between groups. On a normal day (2–3 tasks, 3–4 habits)
  the open part fits one screen before any scrolling.
- **Priority is in the order, not in a cap**: Overdue first, then Due today,
  then Coming up, then Habits, then Done today — so if the page does scroll,
  what you see first is what matters most. Section headings stay in the
  document flow (no sticky headers in v1).
- **Scrolling**: one vertical scroll on the list itself (`overflow-y: auto` on
  the content area, the bottom tab bar fixed as today). No horizontal
  scrolling, no snapping, no sticky elements.
- **Rows**: reuse `TaskListItem` (compact) and `HabitRow` / a light
  `TodayHabitRow` wrapper so the habit ring + one-tap stay exactly as they are
  on the Habits tab. Habits are colour-coded; tasks are not (their project
  colour dot stays).
- **Done today is last** — below a divider, after everything still open, so
  it is the reward at the end of the scroll rather than something competing
  for the first screen.

## 4. Rotation — the task order that does not freeze

**Setting.** Settings → Preferences gains one switch: **"Change task order
daily"** (`settings_rotate_tasks_title`) with the line _"Tasks due on the same
day trade places each day, so none of them stays out of sight."_
(`settings_rotate_tasks_desc`). Stored client-side only —
`localStorage['paced_rotate_tasks'] = '1'`, absent = off — like the theme
preference, so it never syncs, never touches the schema, and each device can
decide. **Default off.**

**Where it applies.** The task sections of Home (Overdue / Due today / Coming
up) and the Tasks tab's default ordering where the same tie-break currently
falls back to `createdAt` (confirmed 28 Dec: rotation in the Tasks screen
too). It never crosses a section, never crosses a priority tier, and never
touches habits or Done today.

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
make a large list small — that is the scroll in §3 — and it does not show what
was _done_ on a task that is still open: that is §9.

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
  → the five full sections (no caps), `doneTodayCount`,
  `rotationBase`/`dayOffset`/`visibleOrder`, `isDoneToday`. Unit tests cover:
  buckets (local date keys), priority ties, rotation on/off, rotation never
  crossing sections, done-today edge cases (completedAt today, completedAt
  yesterday, habit goal met, un-done clears completedAt).
- **New** `src/lib/utils/rotate-preference.ts` — read/write the client flag
  (same shape as `theme-preference.ts`).
- **Rewritten** `src/lib/screens/HomeScreen.svelte` — the "Today" header with
  the "done today" count, the five full sections, uses `buildToday`. The week
  strip leaves Home (it lives on Habits).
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
  `today_title`, `today_done_count`, `today_section_overdue`,
  `today_section_due_today`, `today_section_coming_up`, `today_section_habits`,
  `today_section_done`, `today_one_tap_hint`, `settings_rotate_tasks_title`,
  `settings_rotate_tasks_desc`, `onboarding_one_tap_title`,
  `onboarding_one_tap_description`. Run `pnpm run gen:i18n`.
- **New field** `tasks.completedAt` (date, optional): PB migration
  `pb_migrations/<timestamp>_tasks_completed_at.js` (idempotent: adds the field
  only if absent; older clients ignore it), `TasksRecord` type,
  `export-import.ts` (exported when present; import carries it for done tasks,
  drops it for open ones), nothing in the MCP tools changes unless the task
  serializer enumerates fields (check). No other collection changes.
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

## 10. Sign-off (owner, 28 Dec 2026)

First round — direction A chosen; tasks before habits; rotation day-to-day,
client-side and a Settings toggle; due date only; habits due-but-uncompleted
show; Done today below; one-tap taught (tour + hint); strike → move to Done
today, also on the task screens; Home stays Home; trust the rule; no manual
reorder.

Second round — the seven questions:

1. **Rotation scope** — Tasks screen too. (§4)
2. **"Coming up"** — next **7 days**. (§2)
3. **Done today** — visible at the bottom of the screen; the user scrolls to
   see the whole list. **No caps and no "N more" anywhere.** (§3)
4. **`completedAt`** — add the field (new migration; §8) rather than deriving
   from `_updatedAt`. (§2)
5. **Week-dot line** — dropped from Home for now; the Habits tab keeps it.
6. **Undated urgent/high tasks** — do not appear on Home (Today is dated-only).
7. **Header count** — **done today only** ("3 done today"), positive feedback,
   no shame: never "3 of 9", never a remaining count, hidden at zero. (§2)

Built as written without further asking: rotation default **off** and its
switch in Settings → Preferences; the one-time hint for existing users; un-do
from Done today (task → `todo`, `completedAt` cleared; habit decrements one);
non-done tasks keep their place if `completedAt` is set to an empty string.

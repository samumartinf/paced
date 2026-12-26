# Habit schedules — recurring habits beyond "every day"

**Status:** BUILT (2026-12-27) — slices 1–4 + widget snapshot schedule awareness; slice 5 (snapshot v2 + Swift + MCP fields) pending · Author: Hermes · Scope: habits only (tasks keep due dates)
**Prototype:** [week preview, 3 variants](https://samumartinf.github.io/paced-widget-sketch/habit-schedules/)

Today every habit is due every day. This adds **when** a habit is due:

- **Weekly, fixed days** — "Gym on Mon & Wed" (any subset of Mon–Sun)
- **Weekly quota, flexible** — "Run 3× a week", any day counts
- **Monthly / quarterly / yearly** — "first of the month", "first of each quarter", "the 15th of March", "last day of the month"

Daily stays the default: a habit with no schedule is daily, nothing migrates.

## 1 · Decisions taken (2026-12-25)

| Question                                                  | Decision                                                                                                                                                                                                                            |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fixed days only, or also flexible weekly?                 | **Both.** Weekly fixed days and "N times a week, any day" (`weeklyQuota`)                                                                                                                                                           |
| Non-due days in Day/Home                                  | hidden behind a collapsed "Not scheduled today" line; Week/Cards show them as `off` (hollow hairline cell, no fill)                                                                                                                 |
| Completions on an off day                                 | **allowed as a bonus** — stored normally, shown, but never required and never extends/breaks the streak                                                                                                                             |
| Monthly day that doesn't exist in a month (31st in April) | **skip that month** — no clamping (Samuel, 2026-12-25). "Last day of every month" is its own explicit option (`day: -1`)                                                                                                            |
| Reminders                                                 | one time per habit, fires **only on due days**; the native side arms the **next 4 occurrences** per habit                                                                                                                           |
| Quota visualisation                                       | **A · quota ring** (decided 2026-12-25): days stay truthful (solid = logged, grey = not logged, `off` = not scheduled); quota progress on the habit icon as a ring + `n/N` pill, full ring/solid pill when the quota closes. See §5 |
| Quota period                                              | local **ISO week, Mon–Sun** (week resets Monday 00:00). Confirm.                                                                                                                                                                    |

Out of scope for v1: "every N days/weeks" intervals, per-occurrence reminder times, multiple reminders a day, pause/skip-a-week, schedules on tasks.

## 2 · Data model

One nullable **`schedule` JSON field on `habits`** (PocketBase `json`, mirrored by the Dexie `HabitRecord.schedule?: HabitSchedule`). Absent/`null` = `{ "freq": "daily" }`. No backfill, no index, no new tables; `pb:typegen` picks the field up, `src/lib/db/mappers.ts` passes the object through. Sync is untouched (the whole record already replicates LWW).

```ts
export type HabitSchedule =
	| { freq: 'daily' }
	| { freq: 'weekly'; days: number[] } // ISO weekday 1=Mon … 7=Sun, non-empty
	| { freq: 'weeklyQuota'; count: number } // N completions per ISO week (1–7)
	| { freq: 'monthly'; day: number; months?: number[] }; // day 1..31 or -1 (last day); months 1..12, omitted = all
```

Derived examples (no extra fields needed):

| User phrase             | schedule                                                   |
| ----------------------- | ---------------------------------------------------------- |
| "Gym Mon & Wed"         | `{ "freq": "weekly", "days": [1, 3] }`                     |
| "Run 3× a week"         | `{ "freq": "weeklyQuota", "count": 3 }`                    |
| "First of the month"    | `{ "freq": "monthly", "day": 1 }`                          |
| "First of each quarter" | `{ "freq": "monthly", "day": 1, "months": [1, 4, 7, 10] }` |
| "Last day of the month" | `{ "freq": "monthly", "day": -1 }`                         |
| "15 March, every year"  | `{ "freq": "monthly", "day": 15, "months": [3] }`          |

`weeklyCompletionGoal` stays in the schema (1–7, form default) but is **not** used by `weeklyQuota` — the schedule object owns recurrence; the old field is left alone so existing rows don't change.

A `HabitForm`/`NewHabitSheet` helper `normaliseSchedule(input)` validates (non-empty days, count 1–7, day 1..31 or -1, months 1..12) and collapses degenerate input back to `daily`.

## 3 · Semantics (the rules everything reads)

New helpers in `src/lib/utils/habit-progress.ts`, all pure and unit-tested:

```ts
scheduleOf(habit): HabitSchedule                        // missing → { freq: 'daily' }
isDueOn(habit, dateKey): boolean                        // daily / weekly / monthly — false for weeklyQuota
isQuotaHabit(habit): boolean                            // freq === 'weeklyQuota'
quotaProgress(habit, completions, date): { done, goal } // units logged in the ISO week containing date
```

- **ISO week** for `weeklyQuota`: Monday 00:00 → Sunday 23:59 local. `quotaProgress.done` = **units** logged that week (a day can contribute 2), `goal` = `count`.
- **Monthly**: due when `month(date) ∈ months` (default all) and `dayOfMonth(date) === day` (or `day === -1` and it is the last day of its month). Day 29/30/31 that doesn't exist in a month → **no occurrence**.
- **Streak** (`currentStreak`): fixed habits = consecutive **due** days where the goal was met, skipping off days (today still open ⇒ chain may end yesterday). Quota habits = consecutive **ISO weeks** where the quota was met (current week open until Sunday).
- **Goal per due day** is still `dailyCompletionGoal`; on an off day the goal is irrelevant (logs are bonus).
- **Completion records** don't change: one row per (habit, localDate) with `count`; an off-day log is stored exactly like any other.

### Day dots (`getWeekDots` → `WeekDot.state`)

Per day, over the active habits:

| day has…                                                | state                 |
| ------------------------------------------------------- | --------------------- |
| nothing logged and no habit due                         | **`off`** (new state) |
| every habit due that day met its goal (and ≥1 is due)   | `done`                |
| something logged (due habit below goal, or a bonus log) | `partial`             |
| a habit due, nothing logged                             | `missed`              |

Quota habits are never "due" per day: they are excluded from the day's requirement and from the intensity denominator, but their units still count as "something logged" (so a day with only a quota log is `partial`). `intensity` = logged units of the due habits ÷ their goals (unchanged formula, due habits only). `WeekDotRow` renders `off` as the faintest track dot (no "missed" weight).

### Reminders

`nextHabitReminderAt(habit, completions, now)` returns the next **occurrence**:

- daily → today/tomorrow at `reminderTime`
- weekly → next selected weekday at `reminderTime`
- monthly → next matching month/day (skipping months without the day), at `reminderTime`
- weeklyQuota → **daily at `reminderTime` while the week's quota is open**; once met, the next reminder is next Monday (the week reset)

`scheduleHabitReminder` arms **the next 4 occurrences** (ids `habit:<id>#1..#4`, same title/body) and cancels the leftovers whenever the list reloads or the habit changes — weekly/monthly habits must not go silent just because the app wasn't opened for a week. (Follow-up in the same PR: `prune_native_notifications` keeps `#1..#4` ids.)

## 4 · Where the "due today" rule has to be applied

| Surface                                                    | Change                                                                                                                                                                                      |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `HabitDayView` / `HabitDayRow` (Day mode, incl. past days) | list habits **due that day** + quota habits (always available, with quota ring/pill); below them a collapsed "Not scheduled today (n)" row that expands to the usual rows for bonus logging |
| `HabitWeekMatrix`                                          | off-day cells = `off` cell; quota rows have all 7 cells live; quota ring on the row icon + `n/N` pill (variant A, §5)                                                                       |
| `HabitCard` / `HabitTracker`                               | 7-day tracker uses the same cells; card ring = quota progress for quota habits, daily goal otherwise; streak = §3                                                                           |
| `HabitCompletionCalendar` / `HabitCompletionsModal`        | off days drawn like a faint dashed day (not "missed"); modal header shows "n/N this week" for quota habits                                                                                  |
| `HomeScreen` `HabitRow` ("Today's habits")                 | only due-today + quota habits                                                                                                                                                               |
| `WeekDotRow` (Home)                                        | `off` state; intensity rule above                                                                                                                                                           |
| `ProjectProgressPage` / stats                              | read the same helpers (done = goal met on due days)                                                                                                                                         |
| `widget-snapshot.ts`                                       | **v2**: every habit gets `schedule` (`'daily'                                                                                                                                               | 'weekly' | 'weeklyQuota' | 'monthly'`), `quota?: { done, goal }`, `dueToday: boolean`; `week[]`may be`'off'`; habits list = due-today + quota first, then other habits flagged `dueToday: false` (widget dims or hides them). Swift decoder updated in the same PR, tolerant of both shapes |
| `mcp-worker` habit tools                                   | accept the same `schedule` shape (optional)                                                                                                                                                 |

`HabitForm` / `NewHabitSheet`: a **Schedule** block above the daily goal —
`Daily · Specific days · Times a week · Monthly…`; Specific days = 7 weekday chips; Times a week = 1–7 stepper ("3× a week"); Monthly = day picker (1–31 + "Last day") + month chips (default all; "Quarter starts" preset = Jan/Apr/Jul/Oct). i18n keys for en + es.

## 5 · Quota visualisation — decided: **A · quota ring**

Prototype (same week in three variants, tap to switch, dark toggle): [samumartinf.github.io/paced-widget-sketch/habit-schedules](https://samumartinf.github.io/paced-widget-sketch/habit-schedules/)

**Chosen 2026-12-25 — A · Quota ring.** Days stay truthful: solid cell = logged that day, grey = not logged, hollow hairline = not scheduled (`off`). Week progress lives on the habit icon: a ring whose arc is done ÷ quota (same feel as the unit ramp) plus an `n/N` pill next to the name; when the quota closes the ring + pill go solid. Nothing pretends a day was done.

Implementation notes for A:

- Ring = 30 px circular progress (SVG circle or `conic-gradient(var(--habit) calc(var(--p) * 1turn), var(--track) 0)`), inner disc = card background, habit icon inside; `--p` = min(1, done / goal). `aria-label` carries "n of N this week".
- **Dark mode:** completed cells must stay the solid habit colour (`getColorRGB` + `unitTintAlpha`), never inherit the dark "missed" fill — the sketch's first dark pass had a CSS specificity bug that hid completions (fixed: track/missed colour is a token, don't override `.done`). Real components already separate `bg-zinc-200 dark:bg-zinc-700` (missed) from the inline habit fill; keep it that way and verify dark in the QA script.
- Pill: `n/N` neutral; solid habit colour + white text when met.
- Rejected: **B · secured week** (faint tint on the remaining days once the quota closes — prettiest on landing, but a tinted square is the same vocabulary as a partially-logged day on multi-goal habits); **C · icon ramp** (tile fills with the unit ramp, no ring/pill — weakest glance-read).

## 6 · Build slices (once signed off)

1. **Model + rules** — PB migration (`habits.schedule` json), types, mapper, `scheduleOf/isDueOn/isQuotaHabit/quotaProgress/currentStreak`, reminder occurrence math, unit tests with the demo numbers
2. **Views** — Day/Home filtering + "not scheduled today", Week matrix off cells + quota visual, Cards/Calendar/Modal, WeekDot `off`, i18n
3. **Forms** — Schedule block in HabitForm + NewHabitSheet, presets, validation, i18n
4. **Reminders** — next-4 arming + prune handling; QA on device
5. **Widget v2 + MCP** — snapshot v2 + Swift decoder, MCP worker fields
6. **QA** — Playwright run over Day/Week/Cards with a mixed seed (daily, Mon&Wed, 3×/week, first-of-month, last-day), read-back of computed colours/cells, dark-mode vision pass

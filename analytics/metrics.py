"""Pure metric computation for the Paced admin dashboard.

Takes raw PocketBase collection rows (plain dicts) and returns one JSON-ready
dict: daily series, headline KPIs, distributions, weekly retention cohorts and
a per-user health table.

No I/O, no third-party dependencies -> `dashboard.py` fetches and serves,
`test_metrics.py` exercises this module directly.

Definitions used throughout
---------------------------
* ``as_of``          UTC date the metrics were computed for (the "today" bucket
                     is partial — records written so far today).
* ``active day``     a user had at least one app write that day: a signup, a
                     habit/task/project create or update, a habit completion or
                     a deletion. PocketBase only keeps ``updatedAt`` per record,
                     so a record edited on three days only shows the last one:
                     activity history from update timestamps is a *floor*, not
                     an exact event log. Completions keep their own ``localDate``
                     so habit history is accurate.
* ``habit day``      a completion's ``localDate`` (the day the user logged it
                     for). Falls back to ``completedAt`` minus the stored
                     ``timezoneOffsetInMinutes`` when ``localDate`` is absent.
* ``task updated``   a task row whose ``updatedAt`` falls on that day (created
                     or edited that day — PocketBase stamps ``updatedAt`` on
                     create too).
"""

from __future__ import annotations

from collections import Counter, defaultdict
from datetime import date, datetime, timedelta, timezone
from statistics import median

ISO_UTC = timezone.utc

# Task/status vocabulary from pb_migrations/1757160000_init_schema.js
TASK_STATUSES = ["todo", "in-progress", "done", "archived"]
TASK_PRIORITIES = ["low", "medium", "high", "urgent"]

RETENTION_MAX_WEEKS = 12
ACTIVITY_WINDOW_DAYS = 30


# ---------------------------------------------------------------------------
# Date helpers
# ---------------------------------------------------------------------------


def parse_dt(value) -> datetime | None:
    """Parse a PocketBase date/datetime string to an aware UTC datetime."""
    if not value or not isinstance(value, str):
        return None
    s = value.strip()
    if not s:
        return None
    s = s.replace(" ", "T", 1)
    if s.endswith("Z"):
        s = s[:-1] + "+00:00"
    try:
        dt = datetime.fromisoformat(s)
    except ValueError:
        try:
            dt = datetime.fromisoformat(s[:10])
        except ValueError:
            return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=ISO_UTC)
    return dt.astimezone(ISO_UTC)


def day_of(value) -> date | None:
    dt = parse_dt(value)
    return dt.date() if dt else None


def _int(value, default: int = 1) -> int:
    try:
        n = int(value)
        return n if n > 0 else default
    except (TypeError, ValueError):
        return default


def completion_units(completion: dict) -> int:
    """How many units a completion logged (multi-goal habits log >1)."""
    raw = completion.get("completionCount")
    if raw is None or raw == "":
        return 1
    try:
        return max(1, int(raw))
    except (TypeError, ValueError):
        return 1


def completion_habit_day(completion: dict) -> date | None:
    """The day the habit was completed for (localDate, else derived)."""
    local = day_of(completion.get("localDate"))
    if local:
        return local
    return completion_activity_day(completion)


def completion_activity_day(completion: dict) -> date | None:
    """The day the user tapped the app, in their own timezone."""
    dt = parse_dt(completion.get("completedAt"))
    if not dt:
        return day_of(completion.get("localDate"))
    try:
        offset = int(completion.get("timezoneOffsetInMinutes") or 0)
    except (TypeError, ValueError):
        offset = 0
    return (dt - timedelta(minutes=offset)).date()


def week_start(day: date) -> date:
    """Monday of the ISO week a date belongs to."""
    return day - timedelta(days=day.weekday())


# ---------------------------------------------------------------------------
# Main entry point
# ---------------------------------------------------------------------------


def build_metrics(cols: dict, generated_at: datetime | None = None) -> dict:
    gt = (generated_at or datetime.now(ISO_UTC)).astimezone(ISO_UTC)
    as_of = gt.date()

    users = cols.get("users") or []
    habits = cols.get("habits") or []
    completions = cols.get("habit_completions") or []
    tasks = cols.get("tasks") or []
    projects = cols.get("projects") or []
    deletions = cols.get("deletions") or []
    members = cols.get("project_members") or []
    mcp_tokens = cols.get("mcp_tokens") or []
    lookups = cols.get("people_lookups") or []

    daily_counters: dict[str, Counter] = {
        name: Counter()
        for name in (
            "signups",
            "completions",
            "completionUnits",
            "tasksCreated",
            "tasksUpdated",
            "tasksCompleted",
            "habitsCreated",
            "habitsUpdated",
            "projectsCreated",
            "projectsUpdated",
            "deletions",
            "mcpTokensCreated",
        )
    }
    activity: dict[str, set[date]] = defaultdict(set)

    def mark(user_id, day):
        if day and user_id:
            activity[str(user_id)].add(day)

    # --- users -----------------------------------------------------------
    users_by_id: dict[str, dict] = {}
    for u in users:
        uid = str(u.get("id") or "")
        users_by_id[uid] = u
        d = day_of(u.get("created"))
        if d:
            daily_counters["signups"][d] += 1
            mark(uid, d)

    # --- habits ----------------------------------------------------------
    habits_by_id: dict[str, dict] = {}
    for h in habits:
        hid = str(h.get("id") or "")
        habits_by_id[hid] = h
        created = day_of(h.get("createdAt"))
        updated = day_of(h.get("updatedAt"))
        uid = h.get("userId")
        if created:
            daily_counters["habitsCreated"][created] += 1
            mark(uid, created)
        if updated:
            daily_counters["habitsUpdated"][updated] += 1
            if updated != created:
                mark(uid, updated)

    # --- completions -----------------------------------------------------
    completions_by_habit_30d: Counter = Counter()
    completions_units_30d_by_user: Counter = Counter()
    window_start = as_of - timedelta(days=ACTIVITY_WINDOW_DAYS - 1)
    for c in completions:
        habit_day = completion_habit_day(c)
        units = completion_units(c)
        if habit_day:
            daily_counters["completions"][habit_day] += 1
            daily_counters["completionUnits"][habit_day] += units
            if habit_day >= window_start:
                completions_by_habit_30d[str(c.get("habitId") or "")] += 1
                uid = str(c.get("userId") or (habits_by_id.get(str(c.get("habitId") or "")) or {}).get("userId") or "")
                if uid:
                    completions_units_30d_by_user[uid] += units
        mark(c.get("userId") or (habits_by_id.get(str(c.get("habitId") or "")) or {}).get("userId"),
             completion_activity_day(c))

    # --- tasks -----------------------------------------------------------
    task_status = Counter()
    task_priority = Counter()
    tasks_by_user: Counter = Counter()
    open_tasks_by_user: Counter = Counter()
    done_missing_completed_at = 0
    overdue = 0
    for t in tasks:
        status = str(t.get("status") or "todo")
        task_status[status] += 1
        task_priority[str(t.get("priority") or "medium")] += 1
        uid = str(t.get("userId") or "")
        tasks_by_user[uid] += 1
        if status not in ("done", "archived"):
            open_tasks_by_user[uid] += 1
        created = day_of(t.get("createdAt"))
        updated = day_of(t.get("updatedAt"))
        completed = day_of(t.get("completedAt"))
        if created:
            daily_counters["tasksCreated"][created] += 1
            mark(uid, created)
        if updated:
            daily_counters["tasksUpdated"][updated] += 1
            if updated != created:
                mark(uid, updated)
        if completed:
            daily_counters["tasksCompleted"][completed] += 1
            mark(uid, completed)
        elif status == "done":
            done_missing_completed_at += 1
        due = day_of(t.get("dueDate"))
        if due and due < as_of and status not in ("done", "archived"):
            overdue += 1

    # --- projects --------------------------------------------------------
    shared_projects = 0
    project_tasks: Counter = Counter()
    projects_by_user: Counter = Counter()
    for p in projects:
        uid = str(p.get("userId") or "")
        projects_by_user[uid] += 1
        created = day_of(p.get("createdAt"))
        updated = day_of(p.get("updatedAt"))
        if created:
            daily_counters["projectsCreated"][created] += 1
            mark(uid, created)
        if updated:
            daily_counters["projectsUpdated"][updated] += 1
            if updated != created:
                mark(uid, updated)
        shared = p.get("sharedWith")
        if isinstance(shared, list) and len(shared) > 0:
            shared_projects += 1
    for t in tasks:
        pid = str(t.get("projectId") or "")
        if pid:
            project_tasks[pid] += 1
    member_emails = {str(m.get("email") or "").lower() for m in members if m.get("email")}

    # --- deletions (tombstones) -----------------------------------------
    deletions_by_table: Counter = Counter()
    for d in deletions:
        deletions_by_table[str(d.get("table") or "unknown")] += 1
        day = day_of(d.get("created"))
        if day:
            daily_counters["deletions"][day] += 1
            mark(d.get("userId"), day)

    # --- MCP tokens ------------------------------------------------------
    mcp_active = 0
    mcp_revoked = 0
    mcp_readonly = 0
    mcp_used_7d = 0
    mcp_used_30d = 0
    mcp_never_used = 0
    mcp_users: set[str] = set()
    mcp_by_user: Counter = Counter()
    for tok in mcp_tokens:
        uid = str(tok.get("user") or "")
        created = day_of(tok.get("created"))
        if created:
            daily_counters["mcpTokensCreated"][created] += 1
        if tok.get("revoked"):
            mcp_revoked += 1
        else:
            mcp_active += 1
            if uid:
                mcp_users.add(uid)
                mcp_by_user[uid] += 1
            if tok.get("readOnly"):
                mcp_readonly += 1
        used = day_of(tok.get("last_used"))
        if not used:
            mcp_never_used += 1
        else:
            if used >= as_of - timedelta(days=6):
                mcp_used_7d += 1
            if used >= as_of - timedelta(days=29):
                mcp_used_30d += 1

    # --- daily series over a continuous date range -----------------------
    all_days = [d for c in daily_counters.values() for d in c.keys()]
    all_days += [d for days in activity.values() for d in days]
    if all_days:
        start = min(all_days)
    else:
        start = as_of
    if start > as_of:
        start = as_of
    n_days = (as_of - start).days + 1
    dates = [start + timedelta(days=i) for i in range(n_days)]

    active_counts = Counter()
    for days in activity.values():
        for d in days:
            active_counts[d] += 1

    daily = {"dates": [d.isoformat() for d in dates]}
    for name in daily_counters:
        daily[name] = [daily_counters[name].get(d, 0) for d in dates]
    daily["activeUsers"] = [active_counts.get(d, 0) for d in dates]

    # --- headline "today" KPIs ------------------------------------------
    last7 = dates[-7:] if len(dates) >= 7 else dates
    wau_users = {uid for uid, days in activity.items() if any(d >= as_of - timedelta(days=6) for d in days)}
    mau_users = {uid for uid, days in activity.items() if any(d >= as_of - timedelta(days=29) for d in days)}
    dau_today = active_counts.get(as_of, 0)
    dau_7d_avg = round(sum(active_counts.get(d, 0) for d in last7) / len(last7), 1) if last7 else 0
    dau30 = dates[-30:] if len(dates) >= 30 else dates
    dau_30d_avg = round(sum(active_counts.get(d, 0) for d in dau30) / len(dau30), 1) if dau30 else 0

    # --- activation ------------------------------------------------------
    first_habit: dict[str, date] = {}
    for h in habits:
        uid = str(h.get("userId") or "")
        d = day_of(h.get("createdAt"))
        if uid and d and (uid not in first_habit or d < first_habit[uid]):
            first_habit[uid] = d
    first_task: dict[str, date] = {}
    for t in tasks:
        uid = str(t.get("userId") or "")
        d = day_of(t.get("createdAt"))
        if uid and d and (uid not in first_task or d < first_task[uid]):
            first_task[uid] = d

    eligible = 0
    activated = 0
    for uid, u in users_by_id.items():
        joined = day_of(u.get("created"))
        if not joined or joined > as_of - timedelta(days=7):
            continue
        eligible += 1
        firsts = [d for d in (first_habit.get(uid), first_task.get(uid)) if d]
        if firsts and min(firsts) <= joined + timedelta(days=7):
            activated += 1

    # --- habits: active / stale -----------------------------------------
    active_habits = [h for h in habits if not h.get("archived")]
    active_habit_ids = {str(h.get("id") or "") for h in active_habits}
    comp_7d_ids: set[str] = set()
    comp_30d_ids: set[str] = set()
    for c in completions:
        hid = str(c.get("habitId") or "")
        hd = completion_habit_day(c)
        if not hid or not hd:
            continue
        if hd >= as_of - timedelta(days=29):
            comp_30d_ids.add(hid)
        if hd >= as_of - timedelta(days=6):
            comp_7d_ids.add(hid)
    habits_completed_7d = comp_7d_ids & active_habit_ids
    habits_completed_30d = comp_30d_ids & active_habit_ids
    stale_habits = [
        h
        for h in active_habits
        if (day_of(h.get("createdAt")) or as_of) <= as_of - timedelta(days=ACTIVITY_WINDOW_DAYS)
        and str(h.get("id") or "") not in comp_30d_ids
    ]

    # --- habits per user -------------------------------------------------
    habits_per_user_vals = [sum(1 for h in habits if str(h.get("userId") or "") == uid) for uid in users_by_id]
    habits_per_owner = [v for v in habits_per_user_vals if v > 0]

    # --- completions per active habit, last 30d (histogram) --------------
    buckets = [("0", 0, 0), ("1-3", 1, 3), ("4-7", 4, 7), ("8-14", 8, 14), ("15-21", 15, 21), ("22+", 22, 10**9)]
    hist = {label: 0 for label, _, _ in buckets}
    for h in active_habits:
        n = completions_by_habit_30d.get(str(h.get("id") or ""), 0)
        for label, lo, hi in buckets:
            if lo <= n <= hi:
                hist[label] += 1
                break

    # --- retention cohorts ------------------------------------------------
    cohorts: dict[date, list[str]] = defaultdict(list)
    for uid, u in users_by_id.items():
        joined = day_of(u.get("created"))
        if joined:
            cohorts[week_start(joined)].append(uid)
    cohort_rows = []
    for cw in sorted(cohorts, reverse=True):
        uids = cohorts[cw]
        size = len(uids)
        elapsed_weeks = (as_of - cw).days // 7
        max_week = min(RETENTION_MAX_WEEKS, elapsed_weeks)
        values: list[float] = [100.0]
        for k in range(1, max_week + 1):
            w0 = cw + timedelta(days=7 * k)
            w1 = w0 + timedelta(days=6)
            active_in_week = sum(
                1 for uid in uids if any(w0 <= d <= w1 for d in activity.get(uid, ()))
            )
            values.append(round(active_in_week / size * 100, 1))
        cohort_rows.append({"week": cw.isoformat(), "size": size, "values": values})
    # Aggregate curve: mean retention per week index
    curve: list[float | None] = []
    for k in range(RETENTION_MAX_WEEKS + 1):
        vals = [row["values"][k] for row in cohort_rows if len(row["values"]) > k]
        curve.append(round(sum(vals) / len(vals), 1) if vals else None)

    # --- per-user table ---------------------------------------------------
    habits_by_user: Counter = Counter()
    for h in habits:
        uid_h = str(h.get("userId") or "")
        if uid_h:
            habits_by_user[uid_h] += 1
    user_rows = []
    for uid, u in users_by_id.items():
        joined = day_of(u.get("created"))
        user_days = activity.get(uid, set())
        last_active = max(user_days) if user_days else None
        uid_habits = [h for h in habits if str(h.get("userId") or "") == uid]
        user_rows.append(
            {
                "id": uid,
                "email": str(u.get("email") or ""),
                "name": str(u.get("name") or ""),
                "username": str(u.get("username") or ""),
                "joined": joined.isoformat() if joined else "",
                "lastActive": last_active.isoformat() if last_active else "",
                "habits": habits_by_user.get(uid, 0),
                "activeHabits": sum(1 for h in uid_habits if not h.get("archived")),
                "tasks": tasks_by_user.get(uid, 0),
                "openTasks": open_tasks_by_user.get(uid, 0),
                "projects": projects_by_user.get(uid, 0),
                "completions30d": completions_units_30d_by_user.get(uid, 0),
                "onboarding": bool(u.get("onboardingComplete")),
                "verified": bool(u.get("verified")),
                "mcpTokens": mcp_by_user.get(uid, 0),
            }
        )
    user_rows.sort(key=lambda r: (r["lastActive"], r["joined"]), reverse=True)

    # --- quality flags ----------------------------------------------------
    missing_local_date = sum(1 for c in completions if not day_of(c.get("localDate")))
    completions_by_user: Counter = Counter()
    for c in completions:
        uid_c = str(c.get("userId") or "")
        if uid_c:
            completions_by_user[uid_c] += 1
    never_active = sum(
        1
        for uid in users_by_id
        if not (
            habits_by_user.get(uid)
            or tasks_by_user.get(uid)
            or projects_by_user.get(uid)
            or completions_by_user.get(uid)
        )
    )

    onboarding_complete = sum(1 for u in users if u.get("onboardingComplete"))
    verified = sum(1 for u in users if u.get("verified"))

    ret = {
        "generatedAt": gt.isoformat().replace("+00:00", "Z"),
        "asOf": as_of.isoformat(),
        "rangeStart": start.isoformat(),
        "daily": daily,
        "today": {
            "dau": dau_today,
            "dau7dAvg": dau_7d_avg,
            "dau30dAvg": dau_30d_avg,
            "wau": len(wau_users),
            "mau": len(mau_users),
            "stickiness": round(dau_7d_avg / len(mau_users) * 100, 1) if mau_users else None,
        },
        "totals": {
            "users": len(users),
            "verifiedUsers": verified,
            "onboardingComplete": onboarding_complete,
            "habits": len(habits),
            "activeHabits": len(active_habits),
            "archivedHabits": len(habits) - len(active_habits),
            "tasks": len(tasks),
            "projects": len(projects),
            "sharedProjects": shared_projects,
            "projectMembers": len(members),
            "sharedWithEmails": len(member_emails),
            "completions": len(completions),
            "completionUnits": sum(completion_units(c) for c in completions),
            "deletions": len(deletions),
            "mcpTokens": len(mcp_tokens),
            "mcpActiveTokens": mcp_active,
            "mcpRevokedTokens": mcp_revoked,
            "mcpReadOnlyTokens": mcp_readonly,
            "mcpUsers": len(mcp_users),
            "mcpUsed7d": mcp_used_7d,
            "mcpUsed30d": mcp_used_30d,
            "mcpNeverUsed": mcp_never_used,
            "peopleLookups": len(lookups),
        },
        "tasks": {
            "byStatus": {s: task_status.get(s, 0) for s in TASK_STATUSES if task_status.get(s, 0) > 0},
            "byPriority": {p: task_priority.get(p, 0) for p in TASK_PRIORITIES if task_priority.get(p, 0) > 0},
            "overdue": overdue,
            "doneMissingCompletedAt": done_missing_completed_at,
            "completionRate": (
                round(task_status.get("done", 0) / max(1, sum(task_status.get(s, 0) for s in TASK_STATUSES if s != "archived")) * 100, 1)
            ),
        },
        "habits": {
            "perUserAvg": round(sum(habits_per_user_vals) / len(habits_per_user_vals), 1) if habits_per_user_vals else 0,
            "perUserMedian": median(habits_per_user_vals) if habits_per_user_vals else 0,
            "perUserMax": max(habits_per_user_vals) if habits_per_user_vals else 0,
            "perOwnerAvg": round(sum(habits_per_owner) / len(habits_per_owner), 1) if habits_per_owner else 0,
            "usersWithHabits": len(habits_per_owner),
            "activeCompleted7d": len(habits_completed_7d),
            "activeCompleted30d": len(habits_completed_30d),
            "stale": len(stale_habits),
            "completionsPerHabit30d": hist,
        },
        "activation": {
            "eligible": eligible,
            "activated": activated,
            "pct": round(activated / eligible * 100, 1) if eligible else None,
        },
        "retention": {
            "maxWeeks": RETENTION_MAX_WEEKS,
            "cohorts": cohort_rows,
            "curve": curve,
        },
        "deletionsByTable": dict(deletions_by_table.most_common()),
        "users": user_rows,
        "quality": {
            "completionsMissingLocalDate": missing_local_date,
            "tasksDoneMissingCompletedAt": done_missing_completed_at,
            "neverActiveUsers": never_active,
        },
    }
    return ret


__all__ = [
    "build_metrics",
    "parse_dt",
    "day_of",
    "completion_units",
    "completion_habit_day",
    "completion_activity_day",
    "week_start",
]

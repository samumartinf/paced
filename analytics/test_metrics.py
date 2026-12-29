#!/usr/bin/env python3
"""Unit tests for analytics/metrics.py — run with `python3 -m unittest discover analytics`."""

import sys
import unittest
from datetime import date, datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from metrics import (  # noqa: E402
    build_metrics,
    completion_activity_day,
    completion_habit_day,
    completion_units,
    day_of,
    parse_dt,
    week_start,
)

AS_OF = date(2026, 1, 10)
NOW = datetime(2026, 1, 10, 12, 0, tzinfo=timezone.utc)


def ts(day, hour=12):
    return f"{day.isoformat()} {hour:02d}:00:00.000Z"


class ParseTests(unittest.TestCase):
    def test_parse_pb_datetime(self):
        self.assertEqual(parse_dt("2026-01-02 07:05:00.000Z"), datetime(2026, 1, 2, 7, 5, tzinfo=timezone.utc))
        self.assertEqual(parse_dt("2026-01-02T07:05:00Z"), datetime(2026, 1, 2, 7, 5, tzinfo=timezone.utc))
        self.assertEqual(day_of("2026-01-02"), date(2026, 1, 2))
        self.assertIsNone(parse_dt(""))
        self.assertIsNone(parse_dt(None))
        self.assertIsNone(parse_dt("not a date"))

    def test_completion_days(self):
        # localDate wins when present
        c = {"localDate": "2026-01-03 00:00:00.000Z", "completedAt": "2026-01-02 23:30:00.000Z"}
        self.assertEqual(completion_habit_day(c), date(2026, 1, 3))
        # activity day = completedAt in the user's timezone (offset -60 => UTC+1)
        c2 = {
            "completedAt": "2026-01-02 23:30:00.000Z",
            "timezoneOffsetInMinutes": -60,
        }
        self.assertEqual(completion_activity_day(c2), date(2026, 1, 3))
        # no localDate -> habit day falls back to the activity day
        self.assertEqual(completion_habit_day(c2), date(2026, 1, 3))
        # units default to 1 when missing or invalid
        self.assertEqual(completion_units({}), 1)
        self.assertEqual(completion_units({"completionCount": 3}), 3)
        self.assertEqual(completion_units({"completionCount": "x"}), 1)

    def test_week_start(self):
        self.assertEqual(week_start(date(2026, 1, 10)), date(2026, 1, 5))  # Saturday -> Monday
        self.assertEqual(week_start(date(2026, 1, 5)), date(2026, 1, 5))


class BuildMetricsTests(unittest.TestCase):
    def setUp(self):
        # User A joins 01-01 and is active; user B joins 01-08 and writes nothing.
        self.cols = {
            "users": [
                {
                    "id": "ua",
                    "email": "a@x.test",
                    "name": "A",
                    "username": "a",
                    "created": ts(date(2026, 1, 1), 9),
                    "onboardingComplete": True,
                    "verified": True,
                },
                {
                    "id": "ub",
                    "email": "b@x.test",
                    "username": "b",
                    "created": ts(date(2026, 1, 8), 9),
                    "onboardingComplete": False,
                    "verified": False,
                },
            ],
            "habits": [
                {
                    "id": "h1",
                    "userId": "ua",
                    "name": "Read",
                    "createdAt": ts(date(2026, 1, 1), 10),
                    "updatedAt": ts(date(2026, 1, 1), 10),
                    "archived": False,
                }
            ],
            "habit_completions": [
                {
                    "id": "c1",
                    "habitId": "h1",
                    "userId": "ua",
                    "completedAt": ts(date(2026, 1, 2), 8),
                    "localDate": ts(date(2026, 1, 2), 0),
                    "completionCount": 2,
                    "timezoneOffsetInMinutes": 0,
                },
                {
                    "id": "c2",
                    "habitId": "h1",
                    "userId": "ua",
                    "completedAt": ts(date(2026, 1, 3), 8),
                    "localDate": ts(date(2026, 1, 3), 0),
                    "timezoneOffsetInMinutes": 0,
                },
            ],
            "tasks": [
                {
                    "id": "t1",
                    "userId": "ua",
                    "title": "Open",
                    "status": "todo",
                    "priority": "medium",
                    "createdAt": ts(date(2026, 1, 2), 11),
                    "updatedAt": ts(date(2026, 1, 4), 11),
                    "dueDate": ts(date(2026, 1, 5), 9),
                },
                {
                    "id": "t2",
                    "userId": "ua",
                    "title": "Done",
                    "status": "done",
                    "priority": "high",
                    "createdAt": ts(date(2026, 1, 2), 11),
                    "updatedAt": ts(date(2026, 1, 3), 16),
                    "completedAt": ts(date(2026, 1, 3), 16),
                },
            ],
            "projects": [
                {
                    "id": "p1",
                    "userId": "ua",
                    "name": "P",
                    "sharedWith": ["friend@x.test"],
                    "createdAt": ts(date(2026, 1, 1), 12),
                    "updatedAt": ts(date(2026, 1, 1), 12),
                }
            ],
            "deletions": [],
            "project_members": [{"id": "m1", "project": "p1", "email": "friend@x.test", "user": "ub"}],
            "mcp_tokens": [
                {
                    "id": "k1",
                    "user": "ua",
                    "revoked": False,
                    "readOnly": False,
                    "last_used": ts(date(2026, 1, 9), 10),
                    "created": ts(date(2026, 1, 2), 10),
                },
                {
                    "id": "k2",
                    "user": "ua",
                    "revoked": True,
                    "created": ts(date(2026, 1, 2), 11),
                },
            ],
            "people_lookups": [],
        }
        self.m = build_metrics(self.cols, generated_at=NOW)

    def val(self, series, day):
        return self.m["daily"][series][self.m["daily"]["dates"].index(day.isoformat())]

    def test_totals(self):
        t = self.m["totals"]
        self.assertEqual(t["users"], 2)
        self.assertEqual(t["verifiedUsers"], 1)
        self.assertEqual(t["onboardingComplete"], 1)
        self.assertEqual(t["habits"], 1)
        self.assertEqual(t["tasks"], 2)
        self.assertEqual(t["projects"], 1)
        self.assertEqual(t["sharedProjects"], 1)
        self.assertEqual(t["projectMembers"], 1)
        self.assertEqual(t["completions"], 2)
        self.assertEqual(t["completionUnits"], 3)
        self.assertEqual(t["mcpActiveTokens"], 1)
        self.assertEqual(t["mcpRevokedTokens"], 1)
        self.assertEqual(t["mcpUsed7d"], 1)

    def test_daily_series(self):
        self.assertEqual(self.m["daily"]["dates"][0], "2026-01-01")
        self.assertEqual(self.m["daily"]["dates"][-1], "2026-01-10")
        self.assertEqual(self.val("signups", date(2026, 1, 1)), 1)
        self.assertEqual(self.val("signups", date(2026, 1, 8)), 1)
        self.assertEqual(self.val("completions", date(2026, 1, 2)), 1)
        self.assertEqual(self.val("completionUnits", date(2026, 1, 2)), 2)
        self.assertEqual(self.val("tasksCreated", date(2026, 1, 2)), 2)
        self.assertEqual(self.val("tasksCompleted", date(2026, 1, 3)), 1)
        self.assertEqual(self.val("tasksUpdated", date(2026, 1, 4)), 1)  # t1 updated
        self.assertEqual(self.val("mcpTokensCreated", date(2026, 1, 2)), 2)
        # active users: A on 01-01..01-04, B on 01-08
        self.assertEqual(self.val("activeUsers", date(2026, 1, 2)), 1)
        self.assertEqual(self.val("activeUsers", date(2026, 1, 5)), 0)
        self.assertEqual(self.val("activeUsers", date(2026, 1, 8)), 1)

    def test_today_kpis(self):
        today = self.m["today"]
        self.assertEqual(today["dau"], 0)  # nobody wrote on 01-10
        self.assertEqual(today["wau"], 2)  # A's last write 01-04 is still inside the 7d window; B joined 01-08
        self.assertEqual(today["mau"], 2)
        self.assertAlmostEqual(today["stickiness"], round(today["dau7dAvg"] / 2 * 100, 1))

    def test_tasks_and_habits(self):
        self.assertEqual(self.m["tasks"]["byStatus"], {"todo": 1, "done": 1})
        self.assertEqual(self.m["tasks"]["overdue"], 1)  # t1 due 01-05, still todo
        self.assertEqual(self.m["tasks"]["doneMissingCompletedAt"], 0)
        self.assertEqual(self.m["tasks"]["completionRate"], 50.0)
        h = self.m["habits"]
        self.assertEqual(h["perUserAvg"], 0.5)
        self.assertEqual(h["perUserMedian"], 0.5)
        self.assertEqual(h["usersWithHabits"], 1)
        self.assertEqual(h["activeCompleted7d"], 0)  # last completion 01-03, 7d window starts 01-04
        self.assertEqual(h["activeCompleted30d"], 1)
        self.assertEqual(h["stale"], 0)
        self.assertEqual(h["completionsPerHabit30d"]["1-3"], 1)

    def test_activation(self):
        # A eligible (joined 9 days ago) and activated on day 0; B joined 2 days ago -> not eligible
        self.assertEqual(self.m["activation"], {"eligible": 1, "activated": 1, "pct": 100.0})

    def test_retention(self):
        cohorts = self.m["retention"]["cohorts"]
        by_week = {c["week"]: c for c in cohorts}
        # A signed up Thu 01-01 -> week of Mon 2025-12-29; one full week elapsed (to 01-10)
        a = by_week["2025-12-29"]
        self.assertEqual(a["size"], 1)
        self.assertEqual(a["values"], [100.0, 0.0])  # active week 0, not in week 1
        b = by_week["2026-01-05"]
        self.assertEqual(b["size"], 1)
        self.assertEqual(b["values"], [100.0])

    def test_quality_and_users(self):
        self.assertEqual(self.m["quality"]["neverActiveUsers"], 1)
        rows = {r["id"]: r for r in self.m["users"]}
        self.assertEqual(rows["ua"]["habits"], 1)
        self.assertEqual(rows["ua"]["completions30d"], 3)
        self.assertEqual(rows["ua"]["lastActive"], "2026-01-04")  # last write; MCP token use is not app activity
        self.assertEqual(rows["ub"]["lastActive"], "2026-01-08")
        self.assertEqual(rows["ub"]["tasks"], 0)

    def test_deletion_is_activity(self):
        cols = dict(self.cols)
        cols["deletions"] = [{"id": "d1", "table": "tasks", "userId": "ua", "created": ts(date(2026, 1, 7), 9)}]
        m = build_metrics(cols, generated_at=NOW)
        self.assertEqual(m["deletionsByTable"], {"tasks": 1})
        self.assertEqual(m["daily"]["deletions"][m["daily"]["dates"].index("2026-01-07")], 1)

    def test_empty_dataset(self):
        m = build_metrics({}, generated_at=NOW)
        self.assertEqual(m["daily"]["dates"], ["2026-01-10"])
        self.assertEqual(m["totals"]["users"], 0)
        self.assertIsNone(m["today"]["stickiness"])
        self.assertEqual(m["retention"]["cohorts"], [])
        self.assertEqual(m["quality"]["neverActiveUsers"], 0)


if __name__ == "__main__":
    unittest.main()

"""
Paced Analytics Dashboard
Run with: streamlit run dashboard.py
"""

import os
from datetime import datetime, timedelta, timezone
from collections import defaultdict

import requests
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import streamlit as st
from dotenv import load_dotenv

load_dotenv()

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------

PB_URL = os.getenv("PB_URL", "").rstrip("/")
PB_TOKEN = os.getenv("PB_TOKEN", "").strip().strip('"').strip("'")

if not PB_URL or not PB_TOKEN:
    st.error("Set PB_URL and PB_TOKEN in your .env file.")
    st.stop()

# PocketBase expects the raw token in the Authorization header (no Bearer prefix)
HEADERS = {"Authorization": PB_TOKEN}


# ---------------------------------------------------------------------------
# Auth verification
# ---------------------------------------------------------------------------


def verify_auth() -> bool:
    """Verify the superuser token is valid by trying to refresh it."""
    # Try auth-refresh on _superusers collection
    try:
        resp = requests.post(
            f"{PB_URL}/api/collections/_superusers/auth-refresh",
            headers=HEADERS,
            timeout=10,
        )
        if resp.status_code == 200:
            data = resp.json()
            # Update token if a fresh one was returned
            new_token = data.get("token")
            if new_token:
                HEADERS["Authorization"] = new_token
            return True

        # If auth-refresh fails, show diagnostic info
        st.error("**Superuser token is invalid or expired.**")

        # Decode JWT to check expiry (without verification)
        import base64
        import json as _json

        parts = PB_TOKEN.split(".")
        if len(parts) == 3:
            # Decode payload (part 2) — add padding
            payload_b64 = parts[1] + "=" * (4 - len(parts[1]) % 4)
            payload = _json.loads(base64.urlsafe_b64decode(payload_b64))
            exp = payload.get("exp")
            if exp:
                exp_dt = datetime.fromtimestamp(exp, tz=timezone.utc)
                if exp_dt < NOW:
                    st.error(
                        f"Token expired at **{exp_dt.strftime('%Y-%m-%d %H:%M UTC')}** "
                        f"({(NOW - exp_dt).days}d {(NOW - exp_dt).seconds // 3600}h ago). "
                        "Get a fresh token from the PocketBase admin UI."
                    )
                else:
                    st.warning(
                        f"Token expires at {exp_dt.strftime('%Y-%m-%d %H:%M UTC')} (still valid). "
                        "The issue may be something else — check PB_URL."
                    )
            coll = payload.get("collectionId", "unknown")
            st.info(f"Token collection: `{coll}` — must be the `_superusers` collection ID.")
        else:
            st.error("PB_TOKEN doesn't look like a valid JWT (expected 3 dot-separated parts).")

        return False

    except requests.ConnectionError:
        st.error(f"Cannot connect to PocketBase at `{PB_URL}`. Is the server running?")
        return False
    except Exception as e:
        st.error(f"Auth check failed: {e}")
        return False


if not verify_auth():
    st.info(
        "**How to get a fresh token:**\n"
        "1. Open your PocketBase admin UI in a browser\n"
        "2. Open DevTools → Network tab\n"
        "3. Log in as superuser\n"
        "4. Find the `auth-with-password` or `auth-with-otp` request\n"
        "5. Copy the `token` field from the JSON response\n"
        "6. Paste it into your `.env` as `PB_TOKEN=eyJhb...`"
    )
    st.stop()

st.success("Connected to PocketBase as superuser", icon="✅")


# ---------------------------------------------------------------------------
# PocketBase API helpers
# ---------------------------------------------------------------------------


@st.cache_data(ttl=300)
def pb_list_all(collection: str, _auth_token: str = "") -> list[dict]:
    """Fetch every record from a PocketBase collection using pagination."""
    headers = {"Authorization": _auth_token or HEADERS["Authorization"]}
    records: list[dict] = []
    page = 1
    per_page = 200
    while True:
        resp = requests.get(
            f"{PB_URL}/api/collections/{collection}/records",
            headers=headers,
            params={"page": page, "perPage": per_page, "skipTotal": False},
            timeout=30,
        )
        if resp.status_code == 403:
            st.error(
                f"403 Forbidden on '{collection}'. "
                "Make sure your token is a valid superuser token."
            )
            st.stop()
        resp.raise_for_status()
        data = resp.json()
        items = data.get("items", [])
        total = data.get("totalItems", 0)
        records.extend(items)
        if page * per_page >= total:
            break
        page += 1
    return records


# ---------------------------------------------------------------------------
# Data loading
# ---------------------------------------------------------------------------


@st.cache_data(ttl=300)
def load_data(_token: str = "") -> (
    tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame, pd.DataFrame, pd.DataFrame]
):
    tok = _token or HEADERS["Authorization"]
    users_raw = pb_list_all("users", _auth_token=tok)
    habits_raw = pb_list_all("habits", _auth_token=tok)
    completions_raw = pb_list_all("habit_completions", _auth_token=tok)
    tasks_raw = pb_list_all("tasks", _auth_token=tok)
    projects_raw = pb_list_all("projects", _auth_token=tok)

    users = pd.DataFrame(users_raw) if users_raw else pd.DataFrame()
    habits = pd.DataFrame(habits_raw) if habits_raw else pd.DataFrame()
    completions = pd.DataFrame(completions_raw) if completions_raw else pd.DataFrame()
    tasks = pd.DataFrame(tasks_raw) if tasks_raw else pd.DataFrame()
    projects = pd.DataFrame(projects_raw) if projects_raw else pd.DataFrame()

    # Parse dates
    if not users.empty and "created" in users.columns:
        users["created"] = pd.to_datetime(users["created"], utc=True)
    if not completions.empty and "completedAt" in completions.columns:
        completions["completedAt"] = pd.to_datetime(
            completions["completedAt"], utc=True
        )
    if not completions.empty and "createdAt" in completions.columns:
        completions["createdAt"] = pd.to_datetime(completions["createdAt"], utc=True)
    if not tasks.empty and "createdAt" in tasks.columns:
        tasks["createdAt"] = pd.to_datetime(tasks["createdAt"], utc=True)
    if not habits.empty and "createdAt" in habits.columns:
        habits["createdAt"] = pd.to_datetime(habits["createdAt"], utc=True)

    return users, habits, completions, tasks, projects


# ---------------------------------------------------------------------------
# Metric helpers
# ---------------------------------------------------------------------------

NOW = datetime.now(timezone.utc)
TODAY = NOW.date()


def signups_over_time(users: pd.DataFrame, period: str = "D") -> pd.DataFrame:
    if users.empty:
        return pd.DataFrame(columns=["date", "signups"])
    df = users.set_index("created").resample(period).size().reset_index(name="signups")
    df.rename(columns={"created": "date"}, inplace=True)
    return df


def daily_active_users(completions: pd.DataFrame, tasks: pd.DataFrame) -> pd.DataFrame:
    """A user is 'active' on a day if they created a completion or a task."""
    frames = []
    if not completions.empty:
        c = completions[["userId", "completedAt"]].copy()
        c["date"] = c["completedAt"].dt.date
        frames.append(c[["userId", "date"]])
    if not tasks.empty:
        t = tasks[["userId", "createdAt"]].copy()
        t["date"] = t["createdAt"].dt.date
        frames.append(t[["userId", "date"]])
    if not frames:
        return pd.DataFrame(columns=["date", "dau"])
    combined = pd.concat(frames).drop_duplicates()
    dau = combined.groupby("date")["userId"].nunique().reset_index(name="dau")
    dau["date"] = pd.to_datetime(dau["date"])
    return dau.sort_values("date")


def compute_retention(users: pd.DataFrame, completions: pd.DataFrame, tasks: pd.DataFrame) -> pd.DataFrame:
    """Compute cohort retention: what % of users who signed up in week X are active in week X+1, X+2, etc."""
    if users.empty:
        return pd.DataFrame()

    # Build activity log (date a user was active)
    activity_frames = []
    if not completions.empty:
        c = completions[["userId", "completedAt"]].copy()
        c["date"] = c["completedAt"].dt.date
        activity_frames.append(c[["userId", "date"]])
    if not tasks.empty:
        t = tasks[["userId", "createdAt"]].copy()
        t["date"] = t["createdAt"].dt.date
        activity_frames.append(t[["userId", "date"]])
    if not activity_frames:
        return pd.DataFrame()

    activity = pd.concat(activity_frames).drop_duplicates()

    # Assign each user to a signup-week cohort
    user_cohorts = users[["id", "created"]].copy()
    user_cohorts["signup_week"] = user_cohorts["created"].dt.to_period("W").dt.start_time.dt.date
    user_cohorts.rename(columns={"id": "userId"}, inplace=True)

    merged = activity.merge(user_cohorts[["userId", "signup_week"]], on="userId")
    merged["weeks_since_signup"] = merged.apply(
        lambda r: (r["date"] - r["signup_week"]).days // 7, axis=1
    )

    cohort_sizes = user_cohorts.groupby("signup_week")["userId"].nunique().rename("cohort_size")
    retention = (
        merged.groupby(["signup_week", "weeks_since_signup"])["userId"]
        .nunique()
        .reset_index(name="active_users")
    )
    retention = retention.merge(cohort_sizes, on="signup_week")
    retention["retention_pct"] = (
        retention["active_users"] / retention["cohort_size"] * 100
    ).round(1)

    return retention


def feature_adoption(
    users: pd.DataFrame, habits: pd.DataFrame, tasks: pd.DataFrame
) -> dict:
    if users.empty:
        return {"total": 0, "habits_only": 0, "tasks_only": 0, "both": 0, "neither": 0}
    all_user_ids = set(users["id"])
    habit_users = set(habits["userId"]) if not habits.empty and "userId" in habits.columns else set()
    task_users = set(tasks["userId"]) if not tasks.empty and "userId" in tasks.columns else set()
    both = habit_users & task_users
    habits_only = habit_users - task_users
    tasks_only = task_users - habit_users
    neither = all_user_ids - habit_users - task_users
    return {
        "total": len(all_user_ids),
        "habits_only": len(habits_only),
        "tasks_only": len(tasks_only),
        "both": len(both),
        "neither": len(neither),
    }


# ---------------------------------------------------------------------------
# Streamlit UI
# ---------------------------------------------------------------------------

st.set_page_config(page_title="Paced Analytics", page_icon="📊", layout="wide")
st.title("📊 Paced Analytics Dashboard")

# Refresh button
if st.button("🔄 Refresh data"):
    st.cache_data.clear()

users, habits, completions, tasks, projects = load_data(_token=HEADERS["Authorization"])

# ---- Top KPIs ----------------------------------------------------------
st.header("Key Metrics")

total_users = len(users)
users_last_7d = 0
users_last_30d = 0
if not users.empty:
    users_last_7d = int((users["created"] >= (NOW - timedelta(days=7))).sum())
    users_last_30d = int((users["created"] >= (NOW - timedelta(days=30))).sum())

# DAU today
dau_df = daily_active_users(completions, tasks)
dau_today = 0
dau_7d_avg = 0
if not dau_df.empty:
    today_row = dau_df[dau_df["date"].dt.date == TODAY]
    dau_today = int(today_row["dau"].sum()) if not today_row.empty else 0
    recent = dau_df[dau_df["date"].dt.date >= (TODAY - timedelta(days=7))]
    dau_7d_avg = round(recent["dau"].mean(), 1) if not recent.empty else 0

# WAU / MAU
wau = 0
mau = 0
if not dau_df.empty:
    wau_df = dau_df[dau_df["date"].dt.date >= (TODAY - timedelta(days=7))]
    mau_df = dau_df[dau_df["date"].dt.date >= (TODAY - timedelta(days=30))]
    # need unique users, recompute from raw
    frames = []
    if not completions.empty:
        c = completions[["userId", "completedAt"]].copy()
        c["date"] = c["completedAt"].dt.date
        frames.append(c[["userId", "date"]])
    if not tasks.empty:
        t = tasks[["userId", "createdAt"]].copy()
        t["date"] = t["createdAt"].dt.date
        frames.append(t[["userId", "date"]])
    if frames:
        activity = pd.concat(frames).drop_duplicates()
        wau = activity[activity["date"] >= (TODAY - timedelta(days=7))]["userId"].nunique()
        mau = activity[activity["date"] >= (TODAY - timedelta(days=30))]["userId"].nunique()

col1, col2, col3, col4, col5, col6 = st.columns(6)
col1.metric("Total Users", total_users)
col2.metric("Signups (7d)", users_last_7d)
col3.metric("Signups (30d)", users_last_30d)
col4.metric("DAU (today)", dau_today)
col5.metric("WAU", wau)
col6.metric("MAU", mau)

st.divider()

# ---- Signups Over Time --------------------------------------------------
st.header("Signups Over Time")

period_option = st.radio(
    "Group by", ["Daily", "Weekly", "Monthly"], horizontal=True, key="signup_period"
)
period_map = {"Daily": "D", "Weekly": "W", "Monthly": "ME"}
signups_df = signups_over_time(users, period_map[period_option])

if not signups_df.empty:
    fig_signups = px.bar(
        signups_df,
        x="date",
        y="signups",
        labels={"date": "Date", "signups": "New Signups"},
    )
    fig_signups.update_layout(height=350)
    st.plotly_chart(fig_signups, use_container_width=True)
else:
    st.info("No signup data yet.")

# ---- Daily Active Users --------------------------------------------------
st.header("Daily Active Users")

if not dau_df.empty:
    fig_dau = px.area(
        dau_df, x="date", y="dau", labels={"date": "Date", "dau": "Active Users"}
    )
    fig_dau.update_layout(height=350)
    st.plotly_chart(fig_dau, use_container_width=True)

    # Stickiness ratio
    if mau > 0:
        stickiness = round(dau_7d_avg / mau * 100, 1)
        st.metric("Stickiness (DAU avg / MAU)", f"{stickiness}%")
else:
    st.info("No activity data yet.")

st.divider()

# ---- Feature Adoption ----------------------------------------------------
st.header("Feature Adoption")

adoption = feature_adoption(users, habits, tasks)
col_a, col_b, col_c, col_d = st.columns(4)
col_a.metric("Habits only", adoption["habits_only"])
col_b.metric("Tasks only", adoption["tasks_only"])
col_c.metric("Both", adoption["both"])
col_d.metric("Neither (dormant)", adoption["neither"])

if adoption["total"] > 0:
    fig_adoption = px.pie(
        names=["Habits only", "Tasks only", "Both features", "Neither"],
        values=[
            adoption["habits_only"],
            adoption["tasks_only"],
            adoption["both"],
            adoption["neither"],
        ],
        hole=0.4,
    )
    fig_adoption.update_layout(height=350)
    st.plotly_chart(fig_adoption, use_container_width=True)

st.divider()

# ---- Engagement Stats ----------------------------------------------------
st.header("Engagement Stats")

col_e1, col_e2, col_e3, col_e4 = st.columns(4)

total_habits = len(habits)
total_tasks = len(tasks)
total_completions = len(completions)
total_projects = len(projects)

col_e1.metric("Total Habits Created", total_habits)
col_e2.metric("Total Tasks Created", total_tasks)
col_e3.metric("Total Habit Completions", total_completions)
col_e4.metric("Total Projects", total_projects)

# Habits per user
if not users.empty and not habits.empty:
    habits_per_user = habits.groupby("userId").size()
    col_h1, col_h2, col_h3 = st.columns(3)
    col_h1.metric("Avg habits/user", round(habits_per_user.mean(), 1))
    col_h2.metric("Median habits/user", round(habits_per_user.median(), 1))
    col_h3.metric("Max habits/user", int(habits_per_user.max()))

# Task status breakdown
if not tasks.empty and "status" in tasks.columns:
    st.subheader("Task Status Breakdown")
    status_counts = tasks["status"].value_counts().reset_index()
    status_counts.columns = ["status", "count"]
    fig_status = px.bar(status_counts, x="status", y="count", color="status")
    fig_status.update_layout(height=300, showlegend=False)
    st.plotly_chart(fig_status, use_container_width=True)

# Completions over time
if not completions.empty:
    st.subheader("Habit Completions Over Time")
    comp_daily = (
        completions.set_index("completedAt")
        .resample("D")
        .size()
        .reset_index(name="completions")
    )
    comp_daily.rename(columns={"completedAt": "date"}, inplace=True)
    fig_comp = px.bar(
        comp_daily,
        x="date",
        y="completions",
        labels={"date": "Date", "completions": "Completions"},
    )
    fig_comp.update_layout(height=300)
    st.plotly_chart(fig_comp, use_container_width=True)

st.divider()

# ---- Retention Cohorts ---------------------------------------------------
st.header("Weekly Retention Cohorts")

retention_df = compute_retention(users, completions, tasks)

if not retention_df.empty:
    # Pivot: rows = signup_week, columns = weeks_since_signup, values = retention_pct
    pivot = retention_df.pivot_table(
        index="signup_week",
        columns="weeks_since_signup",
        values="retention_pct",
        aggfunc="first",
    )
    # Only show first 12 weeks
    pivot = pivot[[c for c in pivot.columns if c <= 12]]
    pivot.index = [str(d) for d in pivot.index]
    pivot.columns = [f"Week {c}" for c in pivot.columns]

    st.dataframe(
        pivot.style.format("{:.1f}%", na_rep="—").background_gradient(
            cmap="YlGn", vmin=0, vmax=100
        ),
        use_container_width=True,
    )

    # Aggregate retention curve
    avg_retention = retention_df.groupby("weeks_since_signup")["retention_pct"].mean().reset_index()
    avg_retention = avg_retention[avg_retention["weeks_since_signup"] <= 12]
    fig_ret = px.line(
        avg_retention,
        x="weeks_since_signup",
        y="retention_pct",
        labels={"weeks_since_signup": "Weeks Since Signup", "retention_pct": "Retention %"},
        markers=True,
    )
    fig_ret.update_layout(height=300)
    st.plotly_chart(fig_ret, use_container_width=True)
else:
    st.info("Not enough data for retention analysis yet.")

st.divider()

# ---- Streak Distribution ------------------------------------------------
if not habits.empty and "streak" in habits.columns:
    st.header("Streak Distribution")
    streak_data = habits[habits["streak"] > 0]["streak"]
    if not streak_data.empty:
        fig_streak = px.histogram(
            streak_data,
            nbins=20,
            labels={"value": "Streak Length", "count": "Habits"},
        )
        fig_streak.update_layout(
            height=300, showlegend=False, xaxis_title="Streak Length", yaxis_title="Count"
        )
        st.plotly_chart(fig_streak, use_container_width=True)
        col_s1, col_s2, col_s3 = st.columns(3)
        col_s1.metric("Avg streak", round(streak_data.mean(), 1))
        col_s2.metric("Median streak", round(streak_data.median(), 1))
        col_s3.metric("Max streak", int(streak_data.max()))

# ---- Raw Data Explorer (collapsed) --------------------------------------
with st.expander("Raw Data Explorer"):
    tab1, tab2, tab3, tab4, tab5 = st.tabs(
        ["Users", "Habits", "Completions", "Tasks", "Projects"]
    )
    with tab1:
        st.dataframe(users, use_container_width=True)
    with tab2:
        st.dataframe(habits, use_container_width=True)
    with tab3:
        st.dataframe(completions, use_container_width=True)
    with tab4:
        st.dataframe(tasks, use_container_width=True)
    with tab5:
        st.dataframe(projects, use_container_width=True)

st.caption(f"Data refreshed at {NOW.strftime('%Y-%m-%d %H:%M UTC')} · Cached for 5 minutes")

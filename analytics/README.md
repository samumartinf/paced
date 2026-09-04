# Paced Analytics Dashboard

Local-only admin analytics for Paced. Connects to your PocketBase instance via superuser token and shows business metrics.

## Setup

```bash
cd analytics
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

## Configuration

Copy the example env file and fill in your values:

```bash
cp .env.example .env
```

| Variable   | Description                                                |
| ---------- | ---------------------------------------------------------- |
| `PB_URL`   | Your PocketBase instance URL (e.g. `https://pb.paced.app`) |
| `PB_TOKEN` | Superuser auth token (bypasses all RLS rules)              |

### Getting your superuser token

1. Go to your PocketBase admin UI (`https://your-pb-url/_/`)
2. Open browser DevTools > Network tab
3. Log in as superuser
4. Copy the `token` from the auth response
5. Paste it into `.env` as `PB_TOKEN`

Alternatively, use the PocketBase CLI or API to generate a long-lived token.

## Usage

```bash
streamlit run dashboard.py
```

Opens at `http://localhost:8501` by default.

## What it shows

- **KPIs**: Total users, signups (7d/30d), DAU, WAU, MAU
- **Signups over time**: Daily/weekly/monthly bar chart
- **Daily active users**: Area chart with stickiness ratio (DAU/MAU)
- **Feature adoption**: Pie chart (habits only / tasks only / both / dormant)
- **Engagement**: Habits per user, task status breakdown, completions over time
- **Retention cohorts**: Weekly cohort table with heatmap + retention curve
- **Streak distribution**: Histogram with avg/median/max
- **Raw data explorer**: Browse all collections directly

Data is cached for 5 minutes. Click "Refresh data" to force reload.

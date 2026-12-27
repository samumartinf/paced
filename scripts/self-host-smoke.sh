#!/usr/bin/env bash
# Self-host acceptance test: assumes `docker compose up -d` is running.
# Verifies the web image serves the app with a runtime config.js pointing at
# PocketBase, then signs up, creates a habit and reads it back through the API.
set -euo pipefail

PB_URL="${PB_URL:-http://localhost:8090}"
WEB_URL="${WEB_URL:-http://localhost:8081}"

json() { python3 -c 'import sys, json; d = json.load(sys.stdin); print(eval("d" + sys.argv[1]))' "$1"; }

echo "→ waiting for PocketBase at $PB_URL"
for i in $(seq 1 60); do
	curl -fsS "$PB_URL/api/health" >/dev/null 2>&1 && break
	sleep 1
done
curl -fsS "$PB_URL/api/health" >/dev/null

echo "→ web app at $WEB_URL"
curl -fsS "$WEB_URL/auth/login" | grep -q 'config.js'
curl -fsS "$WEB_URL/config.js" | grep -q 'pocketbaseUrl'

echo "→ create a user"
EMAIL="smoke-$(date +%s)@example.com"
USER_JSON=$(curl -fsS -X POST "$PB_URL/api/collections/users/records" \
	-H 'Content-Type: application/json' \
	-d "{\"email\":\"$EMAIL\",\"password\":\"smoke-pass-123456\",\"passwordConfirm\":\"smoke-pass-123456\",\"username\":\"smokeuser\"}")
USER_ID=$(printf '%s' "$USER_JSON" | json "['id']")
echo "  user $USER_ID"

echo "→ sign in with password"
AUTH_JSON=$(curl -fsS -X POST "$PB_URL/api/collections/users/auth-with-password" \
	-H 'Content-Type: application/json' \
	-d "{\"identity\":\"$EMAIL\",\"password\":\"smoke-pass-123456\"}")
TOKEN=$(printf '%s' "$AUTH_JSON" | json "['token']")

echo "→ create a habit"
HABIT_JSON=$(curl -fsS -X POST "$PB_URL/api/collections/habits/records" \
	-H 'Content-Type: application/json' -H "Authorization: $TOKEN" \
	-d "{\"name\":\"Smoke habit\",\"icon\":\"star\",\"color\":\"green\",\"dailyCompletionGoal\":1,\"userId\":\"$USER_ID\"}")
HABIT_ID=$(printf '%s' "$HABIT_JSON" | json "['id']")
echo "  habit $HABIT_ID"

echo "→ read it back"
LIST_JSON=$(curl -fsS "$PB_URL/api/collections/habits/records?filter=id%3D%27$HABIT_ID%27" -H "Authorization: $TOKEN")
TOTAL=$(printf '%s' "$LIST_JSON" | json "['totalItems']")
[ "$TOTAL" = "1" ] || {
	echo "FAIL: expected 1 habit, got $TOTAL"
	exit 1
}

echo "OK: self-host stack serves the app and stores a habit"

#!/usr/bin/env python3
"""Paced admin dashboard — local, read-only metrics server.

Fetches raw collections from the hosted PocketBase with a superuser token,
computes the metrics in `metrics.py` and serves a single-page dashboard
(ECharts) plus a JSON endpoint.

Usage:
    python3 analytics/dashboard.py                  # serve on http://127.0.0.1:8787
    python3 analytics/dashboard.py --open           # ...and open the browser
    python3 analytics/dashboard.py --dump out.json  # write the metrics JSON and exit
    python3 analytics/dashboard.py --host 0.0.0.0   # reachable from the phone on LAN/tailnet

Configuration (analytics/.env or environment):
    PB_URL                     PocketBase base URL, e.g. https://paced-pb.samuelmf.com
    PB_TOKEN                   superuser JWT (expires; the server tries auth-refresh first)
    PB_EMAIL / PB_PASSWORD     alternative to PB_TOKEN (superuser credentials)

Standard library only — no pip install needed.
"""

from __future__ import annotations

import argparse
import base64
import json
import os
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import webbrowser
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from metrics import build_metrics  # noqa: E402

COLLECTIONS = [
    "users",
    "habits",
    "habit_completions",
    "tasks",
    "projects",
    "deletions",
    "project_members",
    "mcp_tokens",
    "people_lookups",
]
PAGE_SIZE = 200
USER_AGENT = "paced-admin-dashboard/1.0"
INDEX_HTML_PATH = HERE / "dashboard.html"


class PBError(RuntimeError):
    pass


# ---------------------------------------------------------------------------
# Config + auth
# ---------------------------------------------------------------------------


def load_env(path: Path) -> dict:
    """Minimal .env reader (KEY=VALUE, # comments). Process env wins."""
    values: dict[str, str] = {}
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, _, val = line.partition("=")
            values[key.strip()] = val.strip().strip('"').strip("'")
    for key in ("PB_URL", "PB_TOKEN", "PB_EMAIL", "PB_PASSWORD"):
        if os.environ.get(key):
            values[key] = os.environ[key].strip()
    return values


def persist_token(env_path: Path, token: str) -> None:
    """Write a refreshed token back into .env so the next run reuses it."""
    if not env_path.exists():
        return
    lines = env_path.read_text(encoding="utf-8").splitlines()
    out, replaced = [], False
    for line in lines:
        if line.strip().startswith("PB_TOKEN="):
            out.append(f"PB_TOKEN={token}")
            replaced = True
        else:
            out.append(line)
    if not replaced:
        out.append(f"PB_TOKEN={token}")
    env_path.write_text("\n".join(out) + "\n", encoding="utf-8")


def jwt_expiry(token: str) -> datetime | None:
    try:
        payload = token.split(".")[1]
        payload += "=" * (-len(payload) % 4)
        data = json.loads(base64.urlsafe_b64decode(payload))
        return datetime.fromtimestamp(data["exp"], tz=timezone.utc) if data.get("exp") else None
    except Exception:
        return None


class PBClient:
    def __init__(self, url: str, token: str):
        self.url = url.rstrip("/")
        self.token = token.strip()

    def request(self, method: str, path: str, body: dict | None = None, auth: str | None = None):
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(
            self.url + path,
            data=data,
            method=method,
            headers={
                "Authorization": auth if auth is not None else self.token,
                "Content-Type": "application/json",
                "User-Agent": USER_AGENT,
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                return json.loads(resp.read().decode() or "{}")
        except urllib.error.HTTPError as err:
            detail = err.read().decode(errors="replace")[:300]
            raise PBError(f"{method} {path} -> HTTP {err.code}: {detail}") from err
        except urllib.error.URLError as err:
            raise PBError(f"cannot reach PocketBase at {self.url}: {err.reason}") from err

    def refresh(self) -> str | None:
        """Try to exchange the token for a fresh one (returns the new token)."""
        try:
            data = self.request("POST", "/api/collections/_superusers/auth-refresh", {})
            return data.get("token")
        except PBError:
            return None

    def list_all(self, collection: str) -> list[dict]:
        rows: list[dict] = []
        page = 1
        while True:
            qs = urllib.parse.urlencode({"page": page, "perPage": PAGE_SIZE, "skipTotal": "false"})
            data = self.request("GET", f"/api/collections/{collection}/records?{qs}")
            items = data.get("items") or []
            rows.extend(items)
            total = data.get("totalItems") or 0
            if not items or page * PAGE_SIZE >= total:
                break
            page += 1
        return rows


def authenticate(env: dict, env_path: Path) -> PBClient:
    url = env.get("PB_URL", "").strip().rstrip("/")
    if not url:
        sys.exit(
            "PB_URL is not set. Create analytics/.env (see analytics/.env.example) or export PB_URL."
        )
    token = env.get("PB_TOKEN", "").strip()
    email = env.get("PB_EMAIL", "").strip()
    password = env.get("PB_PASSWORD", "").strip()
    token_mode = bool(token) or not (email and password)

    if not token_mode:
        client = PBClient(url, "")
        data = client.request(
            "POST",
            "/api/collections/_superusers/auth-with-password",
            {"identity": email, "password": password},
        )
        token = data.get("token") or ""
        if not token:
            sys.exit("Superuser sign-in failed: no token returned. Check PB_EMAIL / PB_PASSWORD.")
        client.token = token
        print("Signed in as superuser with PB_EMAIL / PB_PASSWORD.")
    elif not token:
        sys.exit(
            "No credentials. Set PB_TOKEN (or PB_EMAIL + PB_PASSWORD) in analytics/.env.\n"
            "Get a token from the PocketBase admin UI: log in at <PB_URL>/_/, open DevTools >\n"
            "Network, copy the `token` from the auth-with-password response."
        )
    else:
        client = PBClient(url, token)

    new_token = None
    if token_mode:
        new_token = client.refresh()
    if new_token:
        if new_token != client.token:
            client.token = new_token
            persist_token(env_path, new_token)
            exp = jwt_expiry(new_token)
            when = f" (valid until {exp.strftime('%Y-%m-%d %H:%M UTC')})" if exp else ""
            print(f"Refreshed the superuser token{when}.")
            if env_path.exists():
                print(f"Saved the new token to {env_path}.")
    elif token_mode:
        exp = jwt_expiry(client.token)
        if exp and exp < datetime.now(timezone.utc):
            sys.exit(
                f"PB_TOKEN expired at {exp.strftime('%Y-%m-%d %H:%M UTC')}. "
                "Paste a fresh token into analytics/.env (or set PB_EMAIL / PB_PASSWORD)."
            )
        print("Token could not be refreshed; continuing with the configured token.")
    return client


# ---------------------------------------------------------------------------
# Fetch + cache
# ---------------------------------------------------------------------------


class DataSource:
    def __init__(self, client: PBClient, ttl: float = 60.0):
        self.client = client
        self.ttl = ttl
        self._lock = threading.Lock()
        self._cached: dict | None = None
        self._cached_at = 0.0

    def fetch_rows(self):
        cols: dict[str, list[dict]] = {}
        missing: list[str] = []
        for name in COLLECTIONS:
            try:
                cols[name] = self.client.list_all(name)
            except PBError as err:
                if "HTTP 404" in str(err):
                    cols[name] = []
                    missing.append(name)
                else:
                    raise PBError(f"fetching '{name}': {err}") from err
        return cols, missing

    def metrics(self, force: bool = False) -> dict:
        with self._lock:
            now = time.time()
            if not force and self._cached is not None and now - self._cached_at < self.ttl:
                return self._cached
            cols, missing = self.fetch_rows()
            payload = build_metrics(cols)
            payload["source"] = {
                "url": self.client.url,
                "counts": {name: len(rows) for name, rows in cols.items()},
                "missingCollections": missing,
            }
            payload["cachedAt"] = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
            self._cached = payload
            self._cached_at = now
            return payload


# ---------------------------------------------------------------------------
# HTTP server
# ---------------------------------------------------------------------------


def make_handler(source: DataSource):
    class Handler(BaseHTTPRequestHandler):
        server_version = "PacedAdmin/1.0"

        def log_message(self, fmt, *args):  # quiet default access log
            pass

        def _send(self, status: int, body: bytes, content_type: str):
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self):  # noqa: N802
            parsed = urllib.parse.urlparse(self.path)
            path = parsed.path
            try:
                if path in ("/", "/index.html"):
                    self._send(200, INDEX_HTML_PATH.read_bytes(), "text/html; charset=utf-8")
                    return
                if path == "/api/metrics":
                    qs = urllib.parse.parse_qs(parsed.query)
                    force = qs.get("refresh", ["0"])[0] in ("1", "true", "yes")
                    payload = source.metrics(force=force)
                    self._send(200, json.dumps(payload).encode(), "application/json")
                    return
                if path == "/healthz":
                    self._send(200, b'{"ok":true}', "application/json")
                    return
                self._send(404, b'{"error":"not found"}', "application/json")
            except PBError as err:
                self._send(502, json.dumps({"error": str(err)}).encode(), "application/json")
            except Exception as err:  # pragma: no cover - defensive
                self._send(500, json.dumps({"error": repr(err)}).encode(), "application/json")

    return Handler


def serve(source: DataSource, host: str, port: int, open_browser: bool) -> None:
    server = ThreadingHTTPServer((host, port), make_handler(source))
    display_host = "127.0.0.1" if host in ("0.0.0.0", "::") else host
    url = f"http://{display_host}:{port}/"
    print(f"Paced admin dashboard on {url}")
    if host in ("0.0.0.0", "::"):
        print(f"Listening on all interfaces ({host}) — reachable from the phone on the same network.")
    print("Ctrl+C to stop.")
    if open_browser:
        threading.Timer(0.4, lambda: webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")
    finally:
        server.server_close()


def main() -> None:
    parser = argparse.ArgumentParser(description="Paced admin dashboard (local metrics server)")
    parser.add_argument("--env", default=str(HERE / ".env"), help="path to .env file")
    parser.add_argument("--host", default="127.0.0.1", help="bind address (0.0.0.0 to expose on LAN)")
    parser.add_argument("--port", type=int, default=8787)
    parser.add_argument("--open", action="store_true", help="open the browser on start")
    parser.add_argument("--refresh-seconds", type=float, default=60.0, help="server-side cache TTL")
    parser.add_argument("--dump", metavar="PATH", help="write metrics JSON to PATH and exit")
    args = parser.parse_args()

    env_path = Path(args.env)
    env = load_env(env_path)
    client = authenticate(env, env_path)
    source = DataSource(client, ttl=args.refresh_seconds)

    if args.dump:
        try:
            payload = source.metrics(force=True)
        except PBError as err:
            sys.exit(f"Cannot build metrics: {err}")
        out = Path(args.dump)
        out.write_text(json.dumps(payload, indent=2), encoding="utf-8")
        print(f"Wrote {out} ({out.stat().st_size} bytes).")
        return

    serve(source, args.host, args.port, args.open)


if __name__ == "__main__":
    main()

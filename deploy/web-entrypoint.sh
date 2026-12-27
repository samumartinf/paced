#!/bin/sh
# Write the runtime config from PACED_POCKETBASE_URL (empty = build default).
set -eu

if [ -n "${PACED_POCKETBASE_URL:-}" ]; then
	url="${PACED_POCKETBASE_URL%/}"
	# Escape for a JS string literal: backslash and single quote.
	escaped=$(printf '%s' "$url" | sed "s/\\\\/\\\\\\\\/g; s/'/\\\\'/g")
	cat > /usr/share/nginx/html/config.js <<JS
window.__PACED_CONFIG__ = window.__PACED_CONFIG__ || {};
window.__PACED_CONFIG__.pocketbaseUrl = '$escaped';
JS
	echo "web-entrypoint: PocketBase URL set to $url"
else
	echo "web-entrypoint: PACED_POCKETBASE_URL not set — using the build default"
fi

exec "$@"

#!/bin/sh
# Entry point for the Paced PocketBase image.
#
# The production pb_data volume was created by the legacy root-running
# Coolify image (ghcr.io/coollabsio/pocketbase:latest, User=root), so its
# files can be root-owned. PocketBase itself runs as the unprivileged `pb`
# user (uid 1000): as root, fix ownership of the mounted volume once, then
# drop privileges before exec'ing the server.
set -e

if [ "$(id -u)" = "0" ]; then
	chown -R pb:pb /app/pb_data 2>/dev/null || true
	exec su-exec pb:pb "$@"
fi

exec "$@"

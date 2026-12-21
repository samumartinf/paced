# PocketBase for Paced — built from this repo so that pb_hooks/ and
# pb_migrations/ ship as part of the image. Deployed via the Coolify
# deploy webhook (see .github/workflows/deploy-pocketbase.yml and
# docs/coolify-deploys.md).
#
# PB_VERSION is pinned to a version verified against this repo's hooks and
# migrations (full e2e: migrations + tombstone hook + cascade deletes, on a
# fresh database). Upgrade it deliberately: bump here, let CI deploy the
# DEV instance first, verify, then approve the production deploy.

FROM alpine:3.20
ARG PB_VERSION=0.40.3

# BuildKit supplies TARGETARCH (amd64 / arm64) matching the server CPU —
# the image runs natively on x86 and ARM (Hetzner CAX) without emulation.
ARG TARGETARCH

RUN apk add --no-cache unzip ca-certificates su-exec \
	&& addgroup -g 1000 pb \
	&& adduser -D -u 1000 -G pb pb \
	&& wget -q "https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_linux_${TARGETARCH}.zip" -O /tmp/pb.zip \
	&& unzip -o /tmp/pb.zip -d /usr/local/bin \
	&& chmod +x /usr/local/bin/pocketbase \
	&& rm /tmp/pb.zip

# Hooks and migrations are baked into the image; pb_data is NOT — it must
# come from a mounted volume (Coolify: mount your existing pb_data at
# /app/pb_data). PocketBase looks for pb_hooks/ and pb_migrations/ as
# siblings of pb_data, which is exactly this layout.
COPY --chown=pb:pb pb_hooks /app/pb_hooks
COPY --chown=pb:pb pb_migrations /app/pb_migrations

# pb_data must exist in the image owned by pb: Docker seeds a fresh named
# volume from the image directory (including ownership). Without it the
# volume mount is root-owned and the non-root pb user cannot write -> "unable
# to open database file (14)" and the server exits at startup.
RUN mkdir -p /app/pb_data && chown pb:pb /app/pb_data

# The legacy production volume is root-owned (the old image ran as root);
# the entrypoint fixes ownership then drops to `pb` via su-exec.
COPY deploy/pocketbase-entrypoint.sh /usr/local/bin/pocketbase-entrypoint
RUN chmod +x /usr/local/bin/pocketbase-entrypoint

WORKDIR /app
EXPOSE 8080
ENTRYPOINT ["pocketbase-entrypoint"]
CMD ["pocketbase", "serve", "--http=0.0.0.0:8080"]

# Paced web app for self-hosters — static build served by nginx.
#
# The PocketBase URL is NOT baked in: the entrypoint writes
# /usr/share/nginx/html/config.js from PACED_POCKETBASE_URL at container
# start, so one image works for any PocketBase server (see docs/design/
# custom-server.md for the resolution order: user's own server → config.js
# → build default).

FROM node:22-alpine AS builder
WORKDIR /app

RUN corepack enable pnpm
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN pnpm install --frozen-lockfile

COPY . .
# Placeholder so the build succeeds without a server baked in; the real
# URL comes from /config.js at runtime.
ARG PUBLIC_POCKETBASE_URL=https://paceholder.invalid
ENV PUBLIC_POCKETBASE_URL=$PUBLIC_POCKETBASE_URL
RUN pnpm build

FROM nginx:1.27-alpine

COPY --from=builder /app/build /usr/share/nginx/html
COPY deploy/web-entrypoint.sh /usr/local/bin/web-entrypoint
RUN chmod +x /usr/local/bin/web-entrypoint \
	&& printf '%s\n' \
	'server {' \
	'    listen 80;' \
	'    root /usr/share/nginx/html;' \
	'    index index.html;' \
	'    server_tokens off;' \
	'    location = /config.js {' \
	'        add_header Cache-Control "no-store";' \
	'        try_files $uri =404;' \
	'    }' \
	'    location / {' \
	'        try_files $uri $uri/ /index.html;' \
	'    }' \
	'}' > /etc/nginx/conf.d/default.conf

EXPOSE 80
ENTRYPOINT ["web-entrypoint"]
CMD ["nginx", "-g", "daemon off;"]

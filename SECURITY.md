# Security Policy

## Reporting a vulnerability

If you discover a security vulnerability in Paced, please **do not open a public issue**.

Instead, either:

- use GitHub's [private vulnerability reporting](https://github.com/samumartinf/paced/security/advisories/new), or
- email the maintainer directly (see the GitHub profile).

Include as much of the following as you can:

- A description of the issue and its impact
- Steps to reproduce or a proof of concept
- Affected versions / commit hash
- Any suggestions for a fix

You can expect an initial response within a few days. Please allow a reasonable
time for a fix before any public disclosure.

## Scope

- The web/PWA app and desktop/mobile shells in `src/` and `src-tauri/`
- The PocketBase schema, API rules and hooks in `pb_migrations/` and `pb_hooks/`
- The MCP worker in `mcp-worker/`

## Database migrations and hooks

- Schema and API rule changes MUST be new migrations in `pb_migrations/` — never
  edit a shipped migration.
- Each migration must be safe to run twice and safe while older app versions are
  still installed.
- Server-side JS hooks live in `pb_hooks/`.
- Access rules in migrations are security-relevant code — review them like code.

## Self-hosted instances

If you run your own PocketBase instance, you are also responsible for keeping
PocketBase itself up to date and restricting admin access to the `/_/` panel.

# Contributing to Paced

Thanks for your interest in contributing! 🎉

## Getting started

```bash
git clone https://github.com/samumartinf/paced.git
cd paced
pnpm install
pnpm run dev
```

You will need **Node.js 22**, **pnpm** and (for native shells) the
[Tauri v2 prerequisites](https://v2.tauri.app/start/prerequisites/).

Copy `.env.example` to `.env` and set `PUBLIC_POCKETBASE_URL`
(see [docs/self-hosting.md](docs/self-hosting.md) for running your own backend).

## Development workflow

- **Branch** from `main` and keep PRs focused — one feature or fix per PR.
- **Svelte 5 runes**: use `$state()`, `$derived()`, `$effect()` — no legacy stores.
- **One store per feature**: `src/lib/stores/<feature>.svelte.ts`, optimistic
  updates with rollback on error.
- **Types**: shared interfaces live in `src/lib/types/`; the PocketBase client
  types are generated — run `pnpm run pb:typegen` after schema changes.
- **i18n**: user-facing strings go through Paraglide messages
  (`src/lib/paraglide/messages/`, EN/ES). Run `pnpm run machine-translate` for new keys.
- **Tests**: add unit tests (Vitest) for store logic and utilities; E2E
  (Playwright) for critical journeys. Run `pnpm run test:unit`.
- **Storybook stories** are appreciated for new UI components.

## Before you open a PR

```bash
pnpm run check    # type checking
pnpm run lint     # prettier + eslint
pnpm run test:unit
```

Keep the diff formatted (`pnpm run format`) and the commit history readable.
Conventional commit messages (`feat:`, `fix:`, `docs:`, …) help the automated
release notes.

## Reporting issues

- Bug? Include steps to reproduce, expected vs actual behavior, and your
  platform (web/desktop/mobile).
- Security issues: follow [SECURITY.md](SECURITY.md) — do not open public issues.

## License

By contributing, you agree that your contributions will be licensed under the
AGPL-3.0 license that covers this project (see [LICENSE](LICENSE)).

# Desktop releases (Windows, macOS, Linux)

Desktop releases are automated via GitHub Actions using [tauri-apps/tauri-action](https://github.com/tauri-apps/tauri-action).

## How it works

The workflow at `.github/workflows/release-desktop.yml` builds the app for:

- **Windows** (`.msi` / `.exe`) on `windows-latest`
- **macOS Intel** (`.dmg`) on `macos-latest` with `--target x86_64-apple-darwin`
- **macOS Apple Silicon** (`.dmg`) on `macos-latest` with `--target aarch64-apple-darwin`
- **Linux** (`.deb` / `.AppImage` / `.rpm`) on `ubuntu-22.04`

## Creating a release

1. **Bump the version** — [release-please](https://github.com/googleapis/release-please) opens a release PR that bumps `package.json`, `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml`. Merge it to create the tag.

2. **Dispatch the desktop workflow** from the Actions tab ("Release Desktop App" → Run workflow), passing the tag (e.g. `v0.1.24`).

3. **Wait for the build** — GitHub Actions compiles all 4 platform targets in parallel and attaches the installers to the release.

4. **Publish the release** — review the draft on the [Releases](https://github.com/samumartinf/paced/releases) page, edit notes if needed, and publish.

## GitHub permissions

If you get "Resource not accessible by integration" errors, go to **Settings → Actions → General → Workflow permissions** and enable "Read and write permissions".

## Environment variables

The build reads these repository variables (Settings → Secrets and variables → Actions → Variables):

- `PUBLIC_POCKETBASE_URL` — the PocketBase instance the released binaries point at.
- Optionally the demo-login variables documented in [self-hosting.md](self-hosting.md).

## Download links

The landing page links to the latest release at:
`https://github.com/samumartinf/paced/releases/latest`

## Linux packaging

The `.deb` produced by this workflow is also the source for the AUR package
[`paced-bin`](https://aur.archlinux.org/packages/paced-bin) — see `packaging/aur/README.md`
in this repository for how it is built and published.

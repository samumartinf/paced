# Building the mobile apps (iOS / Android)

Full prerequisites in the [Tauri docs](https://v2.tauri.app/start/prerequisites/#android).

## iOS

```bash
pnpm tauri ios build --export-method app-store-connect --ignore-version-mismatches
```

`--ignore-version-mismatches` is needed while the `@tauri-apps/*` JS packages and the matching Rust crates are on different minor versions (tauri-cli 2.13+ refuses to build otherwise).

Set `APPLE_API_KEY_ID` and `APPLE_API_ISSUER` (App Store Connect API key, from App Store Connect → Users and Access → Integrations) when uploading with `xcrun altool`:

```bash
xcrun altool --upload-app --type ios \
  --file "src-tauri/gen/apple/build/arm64/<app>.ipa" \
  --apiKey "$APPLE_API_KEY_ID" \
  --apiIssuer "$APPLE_API_ISSUER"
```

### Xcode build script note

If XCode reports `BuildScript "pnpm" not found`, edit `src-tauri/gen/apple/project.yml` and replace `pnpm tauri ...` with the full path to pnpm (find it with `which pnpm`), e.g.:

```yml
buildScripts: /opt/homebrew/bin/pnpm tauri ...
```

## Android

```bash
export JAVA_HOME="/path/to/Android Studio.app/Contents/jbr/Contents/Home"
export ANDROID_HOME="$HOME/Library/Android/sdk"
export NDK_HOME="$ANDROID_HOME/ndk/$(ls -1 $ANDROID_HOME/ndk)"

pnpm tauri android build --aab --ignore-version-mismatches
```

Use NDK **r28 or newer** (CI pins `28.2.13676358`): Google Play requires
64-bit shared libraries to be 16 KB page-size aligned (`PT_LOAD` align
`0x4000`), and NDK r28+ links that way by default — r27 and older link 4 KB
and the release is flagged with "App must support 16 KB memory page sizes".
The release workflow checks every `.so` in the AAB and fails if one is not
16 KB aligned. To inspect a bundle by hand:

```bash
python3 -c "import struct,sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); [print(n, [hex(struct.unpack_from('<Q', d, phoff+i*es+0x30)[0]) for i in range(n_ph) if struct.unpack_from('<I', d, phoff+i*es)[0]==1]) for n in z.namelist() if n.endswith('.so') for d in [z.read(n)] for phoff in [struct.unpack_from('<Q', d, 0x20)[0]] for es, n_ph in [struct.unpack_from('<HH', d, 0x36)]]" app-universal-release.aab
```

Upload the generated `.aab` through the [Play Console](https://play.google.com/console).

## Google auth on mobile

For Google OAuth inside the iOS/Android shells see the PocketBase discussion on [OAuth providers for mobile clients](https://github.com/pocketbase/pocketbase/discussions/5726).

## CI: GitHub Actions

`.github/workflows/release-mobile.yml` builds both apps and can upload them to
TestFlight and Google Play.

It runs **automatically on every release**: merging the release-please PR
publishes the `paced-vX.Y.Z` tag, and `release-please.yml` then calls
`release-mobile.yml` as a reusable workflow for that tag with `upload: true`,
`play_track: internal`, `play_status: completed` — so the iOS build lands in
TestFlight and the Android build is released to the Play internal testers
without any manual step. The `.aab` / `.ipa` also stay on the run as
artifacts. Manual dispatch still works (e.g. to re-upload, or to skip one
platform):

```bash
gh workflow run release-mobile.yml --ref main -f tag=paced-v0.1.24 -f upload=false
```

With `upload=false` (the default) it only builds and stores the `.aab` / `.ipa`
as run artifacts. With `upload=true` it also uploads the AAB to the chosen Play
track (`play_track`, default `internal`, `play_status` default `draft`) and the
IPA to TestFlight via `xcrun altool`.

The Android Studio project (`src-tauri/gen/android`) is committed. Its
`app/build.gradle.kts` reads release signing from `src-tauri/gen/android/keystore.properties`
(gitignored). Locally, create that file with `keyAlias`, `password` and
`storeFile`; without it the release build is simply unsigned.

Secrets the workflow reads:

| Secret                      | Used by                                                           |
| --------------------------- | ----------------------------------------------------------------- |
| `ANDROID_KEY_BASE64`        | base64 of `upload-keystore.jks` (`base64 -i upload-keystore.jks`) |
| `ANDROID_KEY_PASSWORD`      | keystore / key password                                           |
| `ANDROID_KEY_ALIAS`         | key alias (defaults to `upload` if unset)                         |
| `PLAY_SERVICE_ACCOUNT_JSON` | Google Play service account JSON with Release manager access      |
| `APPLE_API_KEY`             | App Store Connect API key ID (e.g. `XXXXXXXXXX`)                  |
| `APPLE_API_ISSUER`          | App Store Connect issuer ID                                       |
| `APPLE_API_KEY_CONTENT`     | contents of `AuthKey_<id>.p8` (the whole file)                    |

The Apple key must be **Admin** so xcodebuild can provision the distribution
certificate automatically in CI. Build numbers are stamped from the UTC
timestamp (`YYYYmmddHHMM`) and the version from the tag (`paced-vX.Y.Z`).

## Checking if you are inside Tauri

```javascript
if ('__TAURI__' in window) {
	// inside tauri
} else {
	// not inside tauri
}
```

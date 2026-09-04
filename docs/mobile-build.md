# Building the mobile apps (iOS / Android)

Full prerequisites in the [Tauri docs](https://v2.tauri.app/start/prerequisites/#android).

## iOS

```bash
pnpm tauri ios build --export-method app-store-connect
```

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
buildScripts:
    /opt/homebrew/bin/pnpm tauri ...
```

## Android

```bash
export JAVA_HOME="/path/to/Android Studio.app/Contents/jbr/Contents/Home"
export ANDROID_HOME="$HOME/Library/Android/sdk"
export NDK_HOME="$ANDROID_HOME/ndk/$(ls -1 $ANDROID_HOME/ndk)"

pnpm tauri android build --aab true
```

Upload the generated `.aab` through the [Play Console](https://play.google.com/console).

## Google auth on mobile

For Google OAuth inside the iOS/Android shells see the PocketBase discussion on [OAuth providers for mobile clients](https://github.com/pocketbase/pocketbase/discussions/5726).

## Checking if you are inside Tauri

```javascript
if ('__TAURI__' in window) {
  // inside tauri
} else {
  // not inside tauri
}
```

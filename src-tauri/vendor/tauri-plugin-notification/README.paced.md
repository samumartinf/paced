# Vendored: tauri-plugin-notification 2.3.3 (Paced patch)

Unmodified upstream crate except for one file:

- `ios/Sources/NotificationHandler.swift` — `toActiveNotification` force-unwrapped
  `notificationsMap[request.identifier]`, which only holds the notifications the
  **current process** scheduled. A reminder scheduled before the app was killed
  is absent from that map, so the first tap after a restart crashed the app
  (upstream: tauri-apps/plugins-workspace#3533). Now reads it as an optional and
  falls back to the fields on the `UNNotificationRequest` itself.

Wired in through `[patch.crates-io]` in `src-tauri/Cargo.toml`. Drop the patch
and this directory once the upstream release contains the fix.

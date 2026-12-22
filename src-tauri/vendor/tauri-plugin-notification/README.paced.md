# Vendored: tauri-plugin-notification 2.3.3 (Paced patch)

Unmodified upstream crate except for the Paced patches below:

1. `ios/Sources/NotificationHandler.swift` — `toActiveNotification` force-unwrapped
   `notificationsMap[request.identifier]`, which only holds the notifications the
   **current process** scheduled. A reminder scheduled before the app was killed
   is absent from that map, so the first tap after a restart crashed the app
   (upstream: tauri-apps/plugins-workspace#3533). Now reads it as an optional and
   falls back to the fields on the `UNNotificationRequest` itself.

2. Cold-start tap persistence (Paced) — a tap that launches the app is delivered
   before any JS listener exists, and upstream does not replay it. The plugin now
   stores the most recent tap payload and exposes a command for JS to read-and-clear
   it once at startup:
   - `ios/Sources/NotificationHandler.swift`: in `didReceive(response:)` (except
     for `dismiss`) the `ReceivedNotification` payload is JSON-encoded into
     `UserDefaults` under `paced_pending_notification_tap`. `consumePendingTap()`
     reads and removes it.
   - `ios/Sources/NotificationPlugin.swift`: `@objc func consumePendingTap(_:)`
     returns the stored JSON string (or `""`).
   - `android/src/main/java/TauriNotificationManager.kt`: in
     `handleNotificationActionPerformed` (except for `dismiss`) the
     `dataJson` payload is saved via `NotificationStorage.savePendingTap`.
   - `android/src/main/java/NotificationStorage.kt`: `savePendingTap` /
     `consumePendingTap` (SharedPreferences file `PACED_PENDING_TAP_STORE`, key
     `paced_pending_notification_tap`; consume removes the key).
   - `android/src/main/java/NotificationPlugin.kt`: `@Command fun consumePendingTap`
     returns the stored JSON string (or `""`).
   - `src/mobile.rs`: `Notification::consume_pending_tap()` calls the mobile
     plugin command `consumePendingTap` and returns the raw JSON `String`.

   The app's own Rust command `consume_pending_notification_tap`
   (`src-tauri/src/lib.rs`) wraps `consume_pending_tap()` and is invoked from
   `src/lib/utils/notification-taps.ts`. A tap that arrives while JS is alive is
   still delivered through `actionPerformed` as before; JS clears the stored copy
   after handling it live so it is not replayed on the next cold start.

Wired in through `[patch.crates-io]` in `src-tauri/Cargo.toml`. Drop the patch
and this directory once the upstream release contains these fixes.

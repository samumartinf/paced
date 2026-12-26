import Foundation
import WidgetKit

// App-target half of the home-screen widget bridge (docs/design/widgets.md §3.3).
//
// The Rust command `widget_snapshot_write` calls the C symbol exported below
// with the v1 snapshot JSON. We write it atomically into the shared App Group
// container so the PacedWidget extension can decode it, then ask WidgetKit to
// reload the `Today` timeline — coalesced to at most one reload per 15 s so a
// burst of habit toggles does not burn the daily timeline budget.
//
// Return codes (mirrored in src-tauri/src/lib.rs):
//   0 ok · 1 no App Group container · 2 write failed · 3 invalid UTF-8

private enum WidgetSnapshotBridge {
    static let appGroup = "group.app.paced.samuelmf"
    static let snapshotFileName = "widget-snapshot.json"
    static let widgetKind = "Today"
    static let minReloadInterval: TimeInterval = 15
    static let lastReloadKey = "paced.widget.lastReloadAt"

    /// Serialises read-modify-write of the coalescing state.
    static let reloadQueue = DispatchQueue(label: "app.paced.samuelmf.widget-reload")
    /// True while a delayed reload is queued (access only on `reloadQueue`).
    static var pendingReload = false
}

@_cdecl("paced_widget_snapshot_write")
public func paced_widget_snapshot_write(_ payload: UnsafePointer<CChar>) -> Int32 {
    // Strict UTF-8 validation: `String(cString:)` would silently repair bad
    // bytes, and we want the Rust side to see a failure instead.
    let length = strlen(payload)
    let bytes = UnsafeBufferPointer(
        start: UnsafeRawPointer(payload).assumingMemoryBound(to: UInt8.self),
        count: length
    )
    guard let text = String(bytes: bytes, encoding: .utf8) else {
        return 3
    }

    guard let container = FileManager.default.containerURL(
        forSecurityApplicationGroupIdentifier: WidgetSnapshotBridge.appGroup
    ) else {
        return 1
    }

    let url = container.appendingPathComponent(WidgetSnapshotBridge.snapshotFileName, isDirectory: false)
    do {
        // `.atomic` writes to a temporary file in the same directory and
        // renames it over the destination, so the widget never reads a
        // half-written snapshot.
        try Data(text.utf8).write(to: url, options: .atomic)
    } catch {
        return 2
    }

    scheduleWidgetReload()
    return 0
}

/// Reload the widget timeline at most once per 15 s, always landing on the
/// latest snapshot: if a reload happened recently, schedule one for when the
/// window expires instead of dropping the update.
private func scheduleWidgetReload() {
    WidgetSnapshotBridge.reloadQueue.sync {
        let defaults = UserDefaults(suiteName: WidgetSnapshotBridge.appGroup) ?? .standard
        let now = Date()
        let last = defaults.object(forKey: WidgetSnapshotBridge.lastReloadKey) as? Date ?? .distantPast
        let elapsed = now.timeIntervalSince(last)

        if elapsed >= WidgetSnapshotBridge.minReloadInterval {
            defaults.set(now, forKey: WidgetSnapshotBridge.lastReloadKey)
            WidgetSnapshotBridge.pendingReload = false
            DispatchQueue.main.async {
                WidgetCenter.shared.reloadTimelines(ofKind: WidgetSnapshotBridge.widgetKind)
            }
        } else if !WidgetSnapshotBridge.pendingReload {
            WidgetSnapshotBridge.pendingReload = true
            let delay = max(0.05, WidgetSnapshotBridge.minReloadInterval - elapsed)
            DispatchQueue.main.asyncAfter(deadline: .now() + delay) {
                WidgetSnapshotBridge.reloadQueue.sync {
                    WidgetSnapshotBridge.pendingReload = false
                    let defaults = UserDefaults(suiteName: WidgetSnapshotBridge.appGroup) ?? .standard
                    let lastNow = defaults.object(forKey: WidgetSnapshotBridge.lastReloadKey) as? Date ?? .distantPast
                    guard Date().timeIntervalSince(lastNow) >= WidgetSnapshotBridge.minReloadInterval - 0.25 else {
                        return
                    }
                    defaults.set(Date(), forKey: WidgetSnapshotBridge.lastReloadKey)
                    WidgetCenter.shared.reloadTimelines(ofKind: WidgetSnapshotBridge.widgetKind)
                }
            }
        }
    }
}

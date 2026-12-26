use tauri_plugin_notification::{NotificationExt, Schedule};

// `App::get_webview_window` comes from the `Manager` trait; only the iOS webview
// setup below calls it, so keep the import iOS-only to avoid dead-code warnings
// on desktop.
#[cfg(target_os = "ios")]
use tauri::Manager;

use std::sync::{Mutex, OnceLock};

/// Notification ids this process has armed.
///
/// The plugin has no working `cancel_all` on mobile (its Rust wrapper calls the
/// mobile `cancel` command without the id list both platforms require) and its
/// `pending()` reply cannot be deserialised on iOS (it omits `schedule`), so we
/// keep our own registry. It is per-process: after a relaunch the OS still holds
/// what we armed before, which is why `scheduleAllReminders` re-arms every task
/// and `prune_native_notifications` drops what is no longer wanted.
fn armed_notification_ids() -> &'static Mutex<std::collections::HashSet<i32>> {
    static IDS: OnceLock<Mutex<std::collections::HashSet<i32>>> = OnceLock::new();
    IDS.get_or_init(|| Mutex::new(std::collections::HashSet::new()))
}

fn remember_armed(id: i32) {
    if let Ok(mut ids) = armed_notification_ids().lock() {
        ids.insert(id);
    }
}

#[cfg(mobile)]
fn forget_armed(id: i32) {
    if let Ok(mut ids) = armed_notification_ids().lock() {
        ids.remove(&id);
    }
}

/// Hash a task ID string to an i32 for notification identification.
/// Uses FNV-1a style hashing for deterministic mapping.
fn task_id_to_notification_id(task_id: &str) -> i32 {
    task_id
        .bytes()
        .fold(0u32, |acc, b| acc.wrapping_mul(31).wrapping_add(b as u32))
        as i32
}

/// Parse a reminder timestamp into an OffsetDateTime.
///
/// PocketBase returns date fields as "YYYY-MM-DD HH:MM:SS.SSSZ" while ISO-8601
/// wants a `T`; accept both (the JS side normalises before invoking — this is
/// the belt to its braces).
fn parse_fire_at(fire_at: &str) -> Result<time::OffsetDateTime, String> {
    let iso = fire_at.trim().replacen(' ', "T", 1);
    time::OffsetDateTime::parse(
        &iso,
        &time::format_description::well_known::Iso8601::DEFAULT,
    )
    .map_err(|e| format!("Invalid fire_at datetime: {}", e))
}

/// Schedule a native notification that fires even when the app is killed.
///
/// On iOS this uses UNUserNotificationCenter.
/// On Android this uses AlarmManager + setExactAndAllowWhileIdle.
/// On desktop, schedules via notify-rust (no guaranteed firing when app is closed).
#[tauri::command]
async fn schedule_native_notification(
    app: tauri::AppHandle,
    id: String,
    title: String,
    body: String,
    fire_at: String,
    action_type_id: Option<String>,
) -> Result<(), String> {
    let notify_id = task_id_to_notification_id(&id);

    let fire_time = parse_fire_at(&fire_at)?;

    let schedule = Schedule::At {
        date: fire_time,
        repeating: false,
        allow_while_idle: true,
    };

    let mut builder = app
        .notification()
        .builder()
        .id(notify_id)
        .title(title)
        .body(body)
        .schedule(schedule);
    if let Some(action_type_id) = action_type_id {
        builder = builder.action_type_id(action_type_id);
    }
    builder
        .show()
        .map_err(|e| format!("Failed to schedule notification: {}", e))?;

    remember_armed(notify_id);
    log::info!("Scheduled native notification {} for {}", notify_id, fire_at);
    Ok(())
}

/// Read and clear the notification tap persisted by the native layer.
///
/// A tap that cold-starts the app is delivered before any JS listener exists.
/// The vendored notification plugin saves the most recent tap (iOS UserDefaults
/// / Android SharedPreferences) and this command hands it to JS once at startup.
#[tauri::command]
async fn consume_pending_notification_tap(
    app: tauri::AppHandle,
) -> Result<Option<String>, String> {
    consume_pending_tap(app)
}

#[cfg(mobile)]
fn consume_pending_tap(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let raw = app
        .notification()
        .consume_pending_tap()
        .map_err(|e| format!("Failed to read pending notification tap: {}", e))?;
    if raw.is_empty() {
        Ok(None)
    } else {
        Ok(Some(raw))
    }
}

#[cfg(not(mobile))]
fn consume_pending_tap(_app: tauri::AppHandle) -> Result<Option<String>, String> {
    Ok(None)
}

/// Cancel a specific scheduled notification by task ID.
/// On mobile, cancels the OS-level scheduled notification.
/// On desktop, notifications cannot be cancelled (no-op).
#[tauri::command]
async fn cancel_native_notification(app: tauri::AppHandle, id: String) -> Result<(), String> {
    cancel_native(app, &id)
}

/// Cancel all pending scheduled notifications.
/// On mobile, cancels all OS-level scheduled notifications.
/// On desktop, notifications cannot be cancelled (no-op).
#[tauri::command]
async fn cancel_all_native_notifications(app: tauri::AppHandle) -> Result<(), String> {
    cancel_all_native(app)
}

#[cfg(mobile)]
fn cancel_native(app: tauri::AppHandle, id: &str) -> Result<(), String> {
    let notify_id = task_id_to_notification_id(id);
    app.notification()
        .cancel(vec![notify_id])
        .map_err(|e| format!("Failed to cancel notification: {}", e))?;
    forget_armed(notify_id);
    log::info!("Cancelled native notification {}", notify_id);
    Ok(())
}

#[cfg(not(mobile))]
fn cancel_native(_app: tauri::AppHandle, id: &str) -> Result<(), String> {
    log::info!("Cancel notification requested but not supported on desktop (id: {})", id);
    Ok(())
}

#[cfg(mobile)]
fn cancel_all_native(app: tauri::AppHandle) -> Result<(), String> {
    // The plugin's `cancel_all()` is a no-op on mobile (see armed_notification_ids),
    // so cancel the ids we know we armed instead.
    let ids: Vec<i32> = {
        let mut guard = armed_notification_ids()
            .lock()
            .map_err(|_| "Notification registry poisoned".to_string())?;
        let ids: Vec<i32> = guard.drain().collect();
        ids
    };
    if ids.is_empty() {
        return Ok(());
    }
    app.notification()
        .cancel(ids.clone())
        .map_err(|e| format!("Failed to cancel all notifications: {}", e))?;
    log::info!("Cancelled {} pending native notification(s)", ids.len());
    Ok(())
}

#[cfg(not(mobile))]
fn cancel_all_native(_app: tauri::AppHandle) -> Result<(), String> {
    log::info!("Cancel all notifications requested but not supported on desktop");
    Ok(())
}

/// Drop armed notifications whose task the client no longer wants reminders for.
///
/// The JS side passes the task ids that should still be armed; anything in our
/// registry outside that set is cancelled. Returns how many were pruned.
#[tauri::command]
async fn prune_native_notifications(
    app: tauri::AppHandle,
    keep_ids: Vec<String>,
) -> Result<u32, String> {
    prune_native(app, &keep_ids)
}

#[cfg(mobile)]
fn prune_native(app: tauri::AppHandle, keep_ids: &[String]) -> Result<u32, String> {
    let keep: std::collections::HashSet<i32> = keep_ids
        .iter()
        .map(|id| task_id_to_notification_id(id))
        .collect();
    let stale: Vec<i32> = {
        let mut guard = armed_notification_ids()
            .lock()
            .map_err(|_| "Notification registry poisoned".to_string())?;
        let stale: Vec<i32> = guard.iter().copied().filter(|id| !keep.contains(id)).collect();
        for id in &stale {
            guard.remove(id);
        }
        stale
    };
    let count = stale.len() as u32;
    if count > 0 {
        app.notification()
            .cancel(stale)
            .map_err(|e| format!("Failed to cancel stale notifications: {}", e))?;
        log::info!("Pruned {} stale native notification(s)", count);
    }
    Ok(count)
}

#[cfg(not(mobile))]
fn prune_native(_app: tauri::AppHandle, _keep_ids: &[String]) -> Result<u32, String> {
    Ok(0)
}

// Swift drop-in in the iOS app target (`Sources/paced/PacedWidgetBridge.swift`)
// writes the snapshot into the App Group container and reloads WidgetKit.
//
// Rust cannot call the Swift function as a plain `extern "C"`: this crate is
// also built as a `cdylib` for iOS (cargo links a `libpaced.dylib`), and that
// link fails on a symbol only the Swift object defines. Instead `main.mm`
// hands the Swift function pointer to `paced_widget_register_writer` before
// `start_app()`, and the command calls through it.
#[cfg(target_os = "ios")]
mod widget_bridge {
    use std::sync::atomic::{AtomicUsize, Ordering};

    pub type Writer = extern "C" fn(payload: *const std::os::raw::c_char) -> i32;

    static WRITER: AtomicUsize = AtomicUsize::new(0);

    /// Registers the Swift writer; called from `main.mm` before `start_app()`.
    #[no_mangle]
    pub extern "C" fn paced_widget_register_writer(writer: Option<Writer>) {
        WRITER.store(writer.map_or(0, |f| f as usize), Ordering::SeqCst);
    }

    pub fn write(payload: *const std::os::raw::c_char) -> Result<(), String> {
        let raw = WRITER.load(Ordering::SeqCst);
        if raw == 0 {
            return Err("Widget writer is not registered".to_string());
        }
        // SAFETY: only `paced_widget_register_writer` writes WRITER, and it only
        // ever stores the address of a valid `Writer` for the life of the app.
        let writer: Writer = unsafe { std::mem::transmute::<usize, Writer>(raw) };
        match writer(payload) {
            0 => Ok(()),
            other => Err(format!("Widget snapshot write failed (code {})", other)),
        }
    }
}

/// Write the home-screen widget snapshot (docs/design/widgets.md §3.3).
///
/// The web layer calls this with the v1 JSON document after every relevant
/// mutation (debounced, hash-skipped). iOS hands the payload to Swift, which
/// writes `widget-snapshot.json` into `group.app.paced.samuelmf` and reloads
/// the `Today` WidgetKit timeline (coalesced to one reload per 15 s). Desktop
/// and Android are no-ops until the Android Glance side lands.
#[tauri::command]
async fn widget_snapshot_write(payload: String) -> Result<(), String> {
    widget_snapshot_write_impl(payload)
}

#[cfg(target_os = "ios")]
fn widget_snapshot_write_impl(payload: String) -> Result<(), String> {
    use std::ffi::CString;

    let c_payload = CString::new(payload)
        .map_err(|_| "Widget snapshot payload contains an interior NUL byte".to_string())?;
    // SAFETY: `c_payload` is a valid NUL-terminated string that outlives the
    // call; the Swift side only reads it for the duration of the function.
    widget_bridge::write(c_payload.as_ptr())
}

#[cfg(not(target_os = "ios"))]
fn widget_snapshot_write_impl(_payload: String) -> Result<(), String> {
    // Desktop: no home-screen widget. Android: Glance receiver lands later.
    Ok(())
}

/// Configure iOS WKWebView to fix viewport sizing issue on initial launch.
///
/// This fixes a known WKWebView bug where the webview reports incorrect dimensions
/// at startup due to automatic content inset adjustments for safe areas.
/// Setting contentInsetAdjustmentBehavior to Never prevents this issue.
#[cfg(target_os = "ios")]
fn configure_ios_webview(window: &tauri::WebviewWindow) {
    let _ = window.with_webview(|webview| {
        use objc2::runtime::AnyObject;
        use objc2::msg_send;

        unsafe {
            // Get the WKWebView pointer
            let wk_webview: *mut AnyObject = webview.inner().cast();

            // Get the scrollView from WKWebView
            let scroll_view: *mut AnyObject = msg_send![wk_webview, scrollView];

            // UIScrollViewContentInsetAdjustmentBehavior values:
            // 0 = Automatic, 1 = ScrollableAxes, 2 = Never, 3 = Always
            // We use Never (2) to prevent automatic inset adjustments
            let never: isize = 2;
            let _: () = msg_send![scroll_view, setContentInsetAdjustmentBehavior: never];
        }
    });
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_os::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_haptics::init())
        .plugin(tauri_plugin_notification::init())
        .invoke_handler(tauri::generate_handler![
            schedule_native_notification,
            cancel_native_notification,
            cancel_all_native_notifications,
            prune_native_notifications,
            consume_pending_notification_tap,
            widget_snapshot_write,
        ])
        .setup(|app| {
            // Configure iOS WKWebView to fix viewport sizing issue
            #[cfg(target_os = "ios")]
            if let Some(window) = app.get_webview_window("main") {
                configure_ios_webview(&window);
            }

            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

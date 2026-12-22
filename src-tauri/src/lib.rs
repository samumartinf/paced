use tauri_plugin_notification::{NotificationExt, Schedule};

// `App::get_webview_window` comes from the `Manager` trait; only the iOS webview
// setup below calls it, so keep the import iOS-only to avoid dead-code warnings
// on desktop.
#[cfg(target_os = "ios")]
use tauri::Manager;

/// Hash a task ID string to an i32 for notification identification.
/// Uses FNV-1a style hashing for deterministic mapping.
fn task_id_to_notification_id(task_id: &str) -> i32 {
    task_id
        .bytes()
        .fold(0u32, |acc, b| acc.wrapping_mul(31).wrapping_add(b as u32))
        as i32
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
) -> Result<(), String> {
    let notify_id = task_id_to_notification_id(&id);

    let fire_time = time::OffsetDateTime::parse(
        &fire_at,
        &time::format_description::well_known::Iso8601::DEFAULT,
    )
    .map_err(|e| format!("Invalid fire_at datetime: {}", e))?;

    let schedule = Schedule::At {
        date: fire_time,
        repeating: false,
        allow_while_idle: true,
    };

    app.notification()
        .builder()
        .id(notify_id)
        .title(title)
        .body(body)
        .schedule(schedule)
        .show()
        .map_err(|e| format!("Failed to schedule notification: {}", e))?;

    log::info!("Scheduled native notification {} for {}", notify_id, fire_at);
    Ok(())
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
    app.notification()
        .cancel_all()
        .map_err(|e| format!("Failed to cancel all notifications: {}", e))?;
    log::info!("Cancelled all native notifications");
    Ok(())
}

#[cfg(not(mobile))]
fn cancel_all_native(_app: tauri::AppHandle) -> Result<(), String> {
    log::info!("Cancel all notifications requested but not supported on desktop");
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

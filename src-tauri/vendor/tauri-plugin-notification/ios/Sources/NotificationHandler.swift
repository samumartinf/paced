// Copyright 2019-2023 Tauri Programme within The Commons Conservancy
// SPDX-License-Identifier: Apache-2.0
// SPDX-License-Identifier: MIT

import Tauri
import UserNotifications

public class NotificationHandler: NSObject, NotificationHandlerProtocol {

  public weak var plugin: Plugin?

  private var notificationsMap = [String: Notification]()

  // Paced patch: a tap that cold-starts the app is delivered before any JS
  // listener exists, so keep the most recent tap in UserDefaults until JS
  // consumes it at startup (see consumePendingTap).
  private static let pendingTapKey = "paced_pending_notification_tap"

  internal func saveNotification(_ key: String, _ notification: Notification) {
    notificationsMap.updateValue(notification, forKey: key)
  }

  internal func savePendingTap(_ received: ReceivedNotification) {
    if let data = try? JSONEncoder().encode(received),
      let json = String(data: data, encoding: .utf8)
    {
      UserDefaults.standard.set(json, forKey: Self.pendingTapKey)
    }
  }

  internal func consumePendingTap() -> String? {
    let defaults = UserDefaults.standard
    guard let json = defaults.string(forKey: Self.pendingTapKey) else { return nil }
    defaults.removeObject(forKey: Self.pendingTapKey)
    return json
  }

  public func requestPermissions(with completion: ((Bool, Error?) -> Void)? = nil) {
    let center = UNUserNotificationCenter.current()
    center.requestAuthorization(options: [.badge, .alert, .sound]) { (granted, error) in
      completion?(granted, error)
    }
  }

  public func checkPermissions(with completion: ((UNAuthorizationStatus) -> Void)? = nil) {
    let center = UNUserNotificationCenter.current()
    center.getNotificationSettings { settings in
      completion?(settings.authorizationStatus)
    }
  }

  public func willPresent(notification: UNNotification) -> UNNotificationPresentationOptions {
    let notificationData = toActiveNotification(notification.request)
    try? self.plugin?.trigger("notification", data: notificationData)

    if let options = notificationsMap[notification.request.identifier] {
      if options.silent ?? false {
        return UNNotificationPresentationOptions.init(rawValue: 0)
      }
    }

    return [
      .badge,
      .sound,
      .alert,
    ]
  }

  public func didReceive(response: UNNotificationResponse) {
    let originalNotificationRequest = response.notification.request
    let actionId = response.actionIdentifier

    var actionIdValue: String
    // We turn the two default actions (open/dismiss) into generic strings
    if actionId == UNNotificationDefaultActionIdentifier {
      actionIdValue = "tap"
    } else if actionId == UNNotificationDismissActionIdentifier {
      actionIdValue = "dismiss"
    } else {
      actionIdValue = actionId
    }

    var inputValue: String? = nil
    // If the type of action was for an input type, get the value
    if let inputType = response as? UNTextInputNotificationResponse {
      inputValue = inputType.userText
    }

    let received = ReceivedNotification(
      actionId: actionIdValue,
      inputValue: inputValue,
      notification: toActiveNotification(originalNotificationRequest)
    )

    // Paced patch: persist the tap so a cold-start tap isn't lost before JS
    // boots. JS reads (and clears) it once on startup; a live tap also clears
    // it when handled by the JS listener.
    if actionIdValue != "dismiss" {
      savePendingTap(received)
    }

    try? self.plugin?.trigger("actionPerformed", data: received)
  }

  func toActiveNotification(_ request: UNNotificationRequest) -> ActiveNotification {
    // Paced patch: notificationsMap only holds what this process scheduled. A
    // reminder armed in an earlier session is gone from it — force-unwrapping
    // there crashed the app on the first tap after it had been terminated.
    let notificationRequest = notificationsMap[request.identifier]
    return ActiveNotification(
      id: Int(request.identifier) ?? -1,
      title: request.content.title,
      body: request.content.body,
      sound: notificationRequest?.sound ?? "",
      actionTypeId: request.content.categoryIdentifier,
      attachments: notificationRequest?.attachments
    )
  }

  func toPendingNotification(_ request: UNNotificationRequest) -> PendingNotification {
    return PendingNotification(
      id: Int(request.identifier) ?? -1,
      title: request.content.title,
      body: request.content.body
    )
  }
}

struct PendingNotification: Encodable {
  let id: Int
  let title: String
  let body: String
}

struct ActiveNotification: Encodable {
  let id: Int
  let title: String
  let body: String
  let sound: String
  let actionTypeId: String
  let attachments: [NotificationAttachment]?
}

struct ReceivedNotification: Encodable {
  let actionId: String
  let inputValue: String?
  let notification: ActiveNotification
}

import SwiftUI
import WidgetKit

// Timeline entry + provider for the "Today" widget (docs/design/widgets.md).
// The widget is read-only: it decodes the App Group snapshot the app wrote.
// The timeline has one entry now and a rollover entry at local midnight, which
// renders the stale state (`localDate != today`) until the app writes a fresh
// snapshot.

struct TodayEntry: TimelineEntry {
    let date: Date
    let snapshot: WidgetSnapshot?
    let isStale: Bool
}

extension WidgetSnapshotStore {
    static func makeEntry(at date: Date) -> TodayEntry {
        guard let snapshot = load() else {
            return TodayEntry(date: date, snapshot: nil, isStale: false)
        }
        return TodayEntry(date: date, snapshot: snapshot, isStale: isStale(snapshot, at: date))
    }

    /// Next local midnight strictly after `date` (DST-safe).
    static func nextMidnight(after date: Date) -> Date {
        let calendar = Calendar.current
        return calendar.nextDate(
            after: date,
            matching: DateComponents(hour: 0, minute: 0, second: 0),
            matchingPolicy: .nextTime
        ) ?? date.addingTimeInterval(6 * 60 * 60)
    }
}

struct TodayProvider: TimelineProvider {
    func placeholder(in context: Context) -> TodayEntry {
        TodayEntry(date: Date(), snapshot: .sample, isStale: false)
    }

    func getSnapshot(in context: Context, completion: @escaping (TodayEntry) -> Void) {
        let entry = WidgetSnapshotStore.makeEntry(at: Date())
        if context.isPreview, entry.snapshot == nil {
            completion(TodayEntry(date: entry.date, snapshot: .sample, isStale: false))
        } else {
            completion(entry)
        }
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<TodayEntry>) -> Void) {
        let now = Date()
        let entry = WidgetSnapshotStore.makeEntry(at: now)

        var midnight = WidgetSnapshotStore.nextMidnight(after: now)
        if midnight <= now {
            midnight = now.addingTimeInterval(60)
        }
        let rollover = WidgetSnapshotStore.makeEntry(at: midnight)

        completion(Timeline(entries: [entry, rollover], policy: .after(midnight)))
    }
}

struct PacedTodayWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: WidgetSnapshotStore.widgetKind, provider: TodayProvider()) { entry in
            TodayWidgetView(entry: entry)
        }
        .configurationDisplayName("Paced")
        .description("Today's habits and tasks.")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    }
}

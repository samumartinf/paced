import Foundation

// v1 widget snapshot contract — mirrors src/lib/utils/widget-snapshot.ts and
// docs/design/widgets.md §3.1.
//
// Decoding is deliberately tolerant: unknown keys are ignored, missing fields
// fall back to safe defaults, malformed array elements are skipped, and any
// week state other than `done` / `partial` is treated as `missed`. The widget
// never derives data of its own — it only draws what the app wrote.

// MARK: - Model

struct WidgetSnapshot: Decodable {
    let v: Int
    let generatedAt: String
    let localDate: String
    let locale: String
    let week: [WidgetWeekDay]
    let habits: [WidgetHabit]
    let counts: WidgetCounts
    let nextTask: WidgetTask?
    let tasks: [WidgetTask]

    enum CodingKeys: String, CodingKey {
        case v, generatedAt, localDate, locale, week, habits, counts, nextTask, tasks
    }

    init(
        v: Int = 1,
        generatedAt: String = "",
        localDate: String = "",
        locale: String = "en",
        week: [WidgetWeekDay] = [],
        habits: [WidgetHabit] = [],
        counts: WidgetCounts = WidgetCounts(),
        nextTask: WidgetTask? = nil,
        tasks: [WidgetTask] = []
    ) {
        self.v = v
        self.generatedAt = generatedAt
        self.localDate = localDate
        self.locale = locale
        self.week = week
        self.habits = habits
        self.counts = counts
        self.nextTask = nextTask
        self.tasks = tasks
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        self.init(
            v: c.tolerantInt(.v) ?? 1,
            generatedAt: c.tolerantString(.generatedAt) ?? "",
            localDate: c.tolerantString(.localDate) ?? "",
            locale: c.tolerantString(.locale) ?? "en",
            week: c.lossyArray(WidgetWeekDay.self, forKey: .week),
            habits: c.lossyArray(WidgetHabit.self, forKey: .habits),
            counts: c.decodeLossy(WidgetCounts.self, forKey: .counts) ?? WidgetCounts(),
            nextTask: c.decodeLossy(WidgetTask.self, forKey: .nextTask),
            tasks: c.lossyArray(WidgetTask.self, forKey: .tasks)
        )
    }
}

enum WidgetWeekState: String {
    case done
    case partial
    case missed
}

struct WidgetWeekDay: Decodable {
    let date: String
    let state: WidgetWeekState
    /// 0...1 share of units logged that day; used to grade partial dots.
    let intensity: Double

    enum CodingKeys: String, CodingKey {
        case date, state, intensity
    }

    init(date: String, state: WidgetWeekState, intensity: Double? = nil) {
        self.date = date
        self.state = state
        let fallback: Double
        switch state {
        case .done: fallback = 1
        case .partial: fallback = 0.5
        case .missed: fallback = 0
        }
        self.intensity = min(1, max(0, intensity ?? fallback))
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        let rawState = (c.tolerantString(.state) ?? "").lowercased()
        let parsedState = WidgetWeekState(rawValue: rawState) ?? .missed
        self.init(
            date: c.tolerantString(.date) ?? "",
            state: parsedState,
            intensity: c.tolerantDouble(.intensity)
        )
    }
}

struct WidgetHabit: Decodable, Identifiable {
    let id: String
    let name: String
    let icon: String
    let color: String
    let goal: Int
    let count: Int
    let done: Bool
    let streak: Int

    enum CodingKeys: String, CodingKey {
        case id, name, icon, color, goal, count, done, streak
    }

    init(
        id: String,
        name: String,
        icon: String = "activity",
        color: String = "#6b7280",
        goal: Int = 1,
        count: Int = 0,
        done: Bool? = nil,
        streak: Int = 0
    ) {
        let normalizedGoal = max(1, goal)
        let normalizedCount = max(0, count)
        self.id = id
        self.name = name
        self.icon = icon
        self.color = color
        self.goal = normalizedGoal
        self.count = normalizedCount
        self.done = done ?? (normalizedCount >= normalizedGoal)
        self.streak = max(0, streak)
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        self.init(
            id: c.tolerantString(.id) ?? "",
            name: c.tolerantString(.name) ?? "",
            icon: c.tolerantString(.icon) ?? "activity",
            color: c.tolerantString(.color) ?? "#6b7280",
            goal: c.tolerantInt(.goal) ?? 1,
            count: c.tolerantInt(.count) ?? 0,
            done: c.tolerantBool(.done),
            streak: c.tolerantInt(.streak) ?? 0
        )
    }
}

struct WidgetTask: Decodable, Identifiable {
    let id: String
    let title: String
    /// Local `HH:MM` when the task has a time of day, otherwise nil.
    let due: String?
    let priority: String

    enum CodingKeys: String, CodingKey {
        case id, title, due, priority
    }

    init(id: String, title: String, due: String? = nil, priority: String = "low") {
        self.id = id
        self.title = title
        self.due = due
        self.priority = priority
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        self.init(
            id: c.tolerantString(.id) ?? "",
            title: c.tolerantString(.title) ?? "",
            due: c.tolerantString(.due),
            priority: c.tolerantString(.priority) ?? "low"
        )
    }
}

struct WidgetCounts: Decodable {
    let habitsDone: Int
    let habitsTotal: Int
    let tasksDueToday: Int
    let tasksOverdue: Int

    enum CodingKeys: String, CodingKey {
        case habitsDone, habitsTotal, tasksDueToday, tasksOverdue
    }

    init(habitsDone: Int = 0, habitsTotal: Int = 0, tasksDueToday: Int = 0, tasksOverdue: Int = 0) {
        self.habitsDone = max(0, habitsDone)
        self.habitsTotal = max(0, habitsTotal)
        self.tasksDueToday = max(0, tasksDueToday)
        self.tasksOverdue = max(0, tasksOverdue)
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        self.init(
            habitsDone: c.tolerantInt(.habitsDone) ?? 0,
            habitsTotal: c.tolerantInt(.habitsTotal) ?? 0,
            tasksDueToday: c.tolerantInt(.tasksDueToday) ?? 0,
            tasksOverdue: c.tolerantInt(.tasksOverdue) ?? 0
        )
    }
}

// MARK: - Tolerant decoding helpers

private struct FailableDecodable<Value: Decodable>: Decodable {
    let value: Value?

    init(from decoder: Decoder) throws {
        value = try? Value(from: decoder)
    }
}

private extension KeyedDecodingContainer {
    func tolerantString(_ key: Key) -> String? {
        if let value = try? decodeIfPresent(String.self, forKey: key) {
            return value
        }
        return nil
    }

    func tolerantInt(_ key: Key) -> Int? {
        if let value = try? decodeIfPresent(Int.self, forKey: key) {
            return value
        }
        if let value = try? decodeIfPresent(Double.self, forKey: key) {
            return Int(value)
        }
        if let value = try? decodeIfPresent(Bool.self, forKey: key) {
            return value ? 1 : 0
        }
        if let value = try? decodeIfPresent(String.self, forKey: key) {
            return Int(value)
        }
        return nil
    }

    func tolerantDouble(_ key: Key) -> Double? {
        if let value = try? decodeIfPresent(Double.self, forKey: key) {
            return value
        }
        if let value = try? decodeIfPresent(Int.self, forKey: key) {
            return Double(value)
        }
        return nil
    }

    func tolerantBool(_ key: Key) -> Bool? {
        if let value = try? decodeIfPresent(Bool.self, forKey: key) {
            return value
        }
        if let value = try? decodeIfPresent(Int.self, forKey: key) {
            return value != 0
        }
        return nil
    }

    func decodeLossy<T: Decodable>(_ type: T.Type, forKey key: Key) -> T? {
        do {
            guard let wrapper = try decodeIfPresent(FailableDecodable<T>.self, forKey: key) else {
                return nil
            }
            return wrapper.value
        } catch {
            return nil
        }
    }

    func lossyArray<T: Decodable>(_ type: T.Type, forKey key: Key) -> [T] {
        do {
            guard let wrappers = try decodeIfPresent([FailableDecodable<T>].self, forKey: key) else {
                return []
            }
            return wrappers.compactMap { $0.value }
        } catch {
            return []
        }
    }
}

// MARK: - Snapshot store (App Group file)

enum WidgetSnapshotStore {
    static let appGroup = "group.app.paced.samuelmf"
    static let snapshotFileName = "widget-snapshot.json"
    /// Must match WidgetCenter.reloadTimelines(ofKind:) in the app target.
    static let widgetKind = "Today"

    static func snapshotURL() -> URL? {
        FileManager.default
            .containerURL(forSecurityApplicationGroupIdentifier: appGroup)?
            .appendingPathComponent(snapshotFileName, isDirectory: false)
    }

    /// Returns nil when the file is absent, unreadable, malformed or written
    /// by an unsupported snapshot version — the widget then shows the
    /// "Open Paced to get started" placeholder.
    static func load() -> WidgetSnapshot? {
        guard let url = snapshotURL(),
              let data = try? Data(contentsOf: url),
              let snapshot = try? JSONDecoder().decode(WidgetSnapshot.self, from: data),
              snapshot.v == 1
        else {
            return nil
        }
        return snapshot
    }

    /// Device local `YYYY-MM-DD`, same form the snapshot carries.
    static func localDateString(for date: Date) -> String {
        let formatter = DateFormatter()
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = TimeZone.current
        formatter.dateFormat = "yyyy-MM-dd"
        return formatter.string(from: date)
    }

    /// A snapshot whose `localDate` is not today is stale: the widget renders
    /// the rollover state instead of yesterday's ticks.
    static func isStale(_ snapshot: WidgetSnapshot, at date: Date) -> Bool {
        snapshot.localDate != localDateString(for: date)
    }
}

// MARK: - Sample snapshot (WidgetKit placeholder / gallery preview only)

extension WidgetSnapshot {
    static let sample = WidgetSnapshot(
        v: 1,
        generatedAt: "2026-12-23T08:15:00Z",
        localDate: "2026-12-23",
        locale: "en",
        week: [
            WidgetWeekDay(date: "2026-12-17", state: .done),
            WidgetWeekDay(date: "2026-12-18", state: .done),
            WidgetWeekDay(date: "2026-12-19", state: .missed),
            WidgetWeekDay(date: "2026-12-20", state: .partial, intensity: 0.5),
            WidgetWeekDay(date: "2026-12-21", state: .done),
            WidgetWeekDay(date: "2026-12-22", state: .missed),
            WidgetWeekDay(date: "2026-12-23", state: .partial, intensity: 0.5)
        ],
        habits: [
            WidgetHabit(id: "h1", name: "Gym", icon: "dumbbell", color: "#22c55e", goal: 1, count: 1, done: true, streak: 12),
            WidgetHabit(id: "h2", name: "Read", icon: "book-open", color: "#3b82f6", goal: 1, count: 0, done: false, streak: 4),
            WidgetHabit(id: "h3", name: "Journal", icon: "pen-line", color: "#a855f7", goal: 1, count: 1, done: true, streak: 31),
            WidgetHabit(id: "h4", name: "Water", icon: "droplet", color: "#06b6d4", goal: 4, count: 2, done: false, streak: 0),
            WidgetHabit(id: "h5", name: "Stretch", icon: "activity", color: "#f97316", goal: 1, count: 0, done: false, streak: 2)
        ],
        counts: WidgetCounts(habitsDone: 2, habitsTotal: 5, tasksDueToday: 3, tasksOverdue: 1),
        nextTask: WidgetTask(id: "t1", title: "Send invoice", due: "09:30", priority: "high"),
        tasks: [
            WidgetTask(id: "t1", title: "Send invoice", due: "09:30", priority: "high"),
            WidgetTask(id: "t2", title: "Book dentist", due: "18:00", priority: "medium"),
            WidgetTask(id: "t3", title: "Review PR #71", due: nil, priority: "low")
        ]
    )
}

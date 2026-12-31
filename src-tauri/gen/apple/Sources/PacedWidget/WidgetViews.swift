import SwiftUI
import UIKit
import WidgetKit

// Widget visuals for docs/design/widgets.md §4 — direction "A · Arc grid".
// Read-only: the views only render the decoded snapshot, no networking and no
// write-back.

// MARK: - Theme

enum WidgetTheme {
    /// Paced's green accent (the app's `--sidebar-primary` / example palette).
    static let accent = Color(hex: "#22c55e")
    static let overdue = Color(hex: "#ef4444")
    /// Light/dark follows the system, like the app.
    static var background: Color { Color(UIColor.systemBackground) }
    static var track: Color { Color.primary.opacity(0.14) }
}

extension Color {
    /// Parses `#rrggbb` (or `#rgb`) from the snapshot; falls back to grey for
    /// anything else.
    init(hex: String, fallback: Color = Color.gray) {
        var cleaned = hex.trimmingCharacters(in: .whitespacesAndNewlines)
        if cleaned.hasPrefix("#") { cleaned.removeFirst() }
        if cleaned.count == 3 {
            cleaned = cleaned.map { "\($0)\($0)" }.joined()
        }
        guard cleaned.count == 6, let value = UInt32(cleaned, radix: 16) else {
            self = fallback
            return
        }
        self = Color(
            .sRGB,
            red: Double((value >> 16) & 0xFF) / 255.0,
            green: Double((value >> 8) & 0xFF) / 255.0,
            blue: Double(value & 0xFF) / 255.0,
            opacity: 1.0
        )
    }
}

extension View {
    /// iOS 17+ draws the system widget background through `containerBackground`;
    /// older systems get a plain background.
    @ViewBuilder
    func pacedWidgetBackground() -> some View {
        if #available(iOS 17.0, *) {
            containerBackground(for: .widget) { WidgetTheme.background }
        } else {
            background(WidgetTheme.background)
        }
    }
}

// MARK: - Localised copy (en / es, chosen from snapshot.locale)

struct WidgetStrings {
    let today: String
    let openToStart: String
    let openToRefresh: String
    let addFirstHabit: String
    let noTasksDue: String
    let habitsSuffix: String
    let dueTodaySuffix: String
    let overdueSuffix: String

    init(locale: String) {
        if locale.lowercased().hasPrefix("es") {
            today = "Hoy"
            openToStart = "Abre Paced para empezar"
            openToRefresh = "Abre Paced para actualizar"
            addFirstHabit = "Añade tu primer hábito"
            noTasksDue = "Sin tareas pendientes"
            habitsSuffix = "hábitos"
            dueTodaySuffix = "para hoy"
            overdueSuffix = "vencidas"
        } else {
            today = "Today"
            openToStart = "Open Paced to get started"
            openToRefresh = "Open Paced to refresh"
            addFirstHabit = "Add your first habit"
            noTasksDue = "No tasks due"
            habitsSuffix = "habits"
            dueTodaySuffix = "due today"
            overdueSuffix = "overdue"
        }
    }

    func fraction(_ done: Int, _ total: Int) -> String { "\(done)/\(total)" }
    func habitsLine(_ done: Int, _ total: Int) -> String { "\(done)/\(total) \(habitsSuffix)" }
    func dueToday(_ count: Int) -> String { "\(count) \(dueTodaySuffix)" }
    func overdue(_ count: Int) -> String { "\(count) \(overdueSuffix)" }
}

// MARK: - Lucide icon name → asset catalog glyph (SF Symbol fallback)

enum LucideSymbol {
    /// Snapshot `icon` values come from the app's curated Lucide set
    /// (src/lib/habit-icons.ts) and are stored in mixed case ("bike",
    /// "MessageCircle", "book-open"). Normalise to lowercase-alphanumeric and
    /// look up the widget bundle's copy of the same Lucide glyph: every
    /// curated icon ships as a template SVG asset (`lucide-<kebab>`, generated
    /// from @lucide/svelte), so the widget draws the exact logo the app draws.
    private static let assets: [String: String] = [
        "activity": "lucide-activity", "alarmclock": "lucide-alarm-clock", "apple": "lucide-apple",
        "archive": "lucide-archive", "award": "lucide-award", "baby": "lucide-baby",
        "bed": "lucide-bed", "bicepsflexed": "lucide-biceps-flexed", "bike": "lucide-bike",
        "book": "lucide-book", "bookopen": "lucide-book-open", "brain": "lucide-brain",
        "briefcase": "lucide-briefcase", "brush": "lucide-brush", "bug": "lucide-bug",
        "bus": "lucide-bus", "calendar": "lucide-calendar", "camera": "lucide-camera",
        "carrot": "lucide-carrot", "check": "lucide-check", "clipboard": "lucide-clipboard",
        "code": "lucide-code", "coffee": "lucide-coffee", "cookingpot": "lucide-cooking-pot",
        "cross": "lucide-cross", "crown": "lucide-crown", "droplet": "lucide-droplet",
        "droplets": "lucide-droplets", "dumbbell": "lucide-dumbbell", "egg": "lucide-egg",
        "eye": "lucide-eye", "film": "lucide-film", "fish": "lucide-fish",
        "flame": "lucide-flame", "flower2": "lucide-flower-2", "footprints": "lucide-footprints",
        "gamepad2": "lucide-gamepad-2", "gift": "lucide-gift", "github": "lucide-github",
        "glasswater": "lucide-glass-water", "globe": "lucide-globe", "graduationcap": "lucide-graduation-cap",
        "handheart": "lucide-hand-heart", "heart": "lucide-heart", "heartpulse": "lucide-heart-pulse",
        "home": "lucide-house", "house": "lucide-house", "laptop": "lucide-laptop",
        "leaf": "lucide-leaf", "library": "lucide-library", "lightbulb": "lucide-lightbulb",
        "mail": "lucide-mail", "medal": "lucide-medal", "messagecircle": "lucide-message-circle",
        "moon": "lucide-moon", "mountain": "lucide-mountain", "music": "lucide-music",
        "notebook": "lucide-notebook", "notebookpen": "lucide-notebook-pen", "palette": "lucide-palette",
        "pawprint": "lucide-paw-print", "pen": "lucide-pen", "pencil": "lucide-pencil",
        "penline": "lucide-pen-line", "personstanding": "lucide-person-standing", "phone": "lucide-phone",
        "piggybank": "lucide-piggy-bank", "pill": "lucide-pill", "plane": "lucide-plane",
        "play": "lucide-play", "plus": "lucide-plus", "puzzle": "lucide-puzzle",
        "rabbit": "lucide-rabbit", "rocket": "lucide-rocket", "salad": "lucide-salad",
        "scale": "lucide-scale", "school": "lucide-school", "settings": "lucide-settings",
        "shirt": "lucide-shirt", "shoppingcart": "lucide-shopping-cart", "smile": "lucide-smile",
        "sparkles": "lucide-sparkles", "star": "lucide-star", "stethoscope": "lucide-stethoscope",
        "sun": "lucide-sun", "sunrise": "lucide-sunrise", "sunset": "lucide-sunset",
        "sword": "lucide-sword", "target": "lucide-target", "timer": "lucide-timer",
        "trash2": "lucide-trash-2", "treepalm": "lucide-tree-palm", "trendingup": "lucide-trending-up",
        "trophy": "lucide-trophy", "users": "lucide-users", "utensils": "lucide-utensils",
        "video": "lucide-video", "volleyball": "lucide-volleyball", "wallet": "lucide-wallet",
        "waves": "lucide-waves", "wind": "lucide-wind", "wine": "lucide-wine",
        "wrench": "lucide-wrench", "zap": "lucide-zap"
    ]

    /// SF Symbol fallback for icon values outside the curated set
    /// (legacy rows, MCP-created habits with an unknown name).
    static func symbol(for icon: String) -> String {
        switch normalise(icon) {
        case "dumbbell": return "figure.walk"
        case "bookopen": return "book.fill"
        case "droplet", "droplets": return "drop.fill"
        case "penline", "pen": return "pencil"
        case "moon": return "moon.fill"
        case "heart": return "heart.fill"
        case "coffee": return "cup.and.saucer.fill"
        case "activity": return "waveform.path.ecg"
        case "sun": return "sun.max.fill"
        case "target": return "target"
        case "music": return "music.note"
        case "zap": return "bolt.fill"
        case "checkcircle": return "checkmark.circle.fill"
        case "calendar": return "calendar"
        case "user", "users": return "person.fill"
        default: return "circle.fill"
        }
    }

    static func assetName(for icon: String) -> String? {
        assets[normalise(icon)]
    }

    private static func normalise(_ icon: String) -> String {
        icon.lowercased().filter { $0.isLetter || $0.isNumber }
    }
}

// MARK: - Habit arc tile

struct HabitDisplayModel: Identifiable {
    let id: String
    let name: String
    let icon: String
    let color: Color
    let goal: Int
    let count: Int
    let done: Bool

    init(habit: WidgetHabit, isStale: Bool) {
        id = habit.id
        name = habit.name
        icon = habit.icon
        color = Color(hex: habit.color)
        goal = max(1, habit.goal)
        // Stale snapshot = the rollover state: rings reset to 0/N.
        count = isStale ? 0 : max(0, habit.count)
        done = isStale ? false : habit.done
    }

    var clampedCount: Int { min(count, goal) }
}

struct ArcTile: View {
    let habit: HabitDisplayModel
    let size: CGFloat
    let showLabel: Bool
    let showCount: Bool

    private var segments: Int { min(max(1, habit.goal), 12) }
    private var lineWidth: CGFloat { max(2.5, size * 0.09) }
    private var badgeSize: CGFloat { max(10, size * 0.3) }

    var body: some View {
        VStack(spacing: 3) {
            ZStack {
                if habit.done {
                    Circle()
                        .fill(habit.color.opacity(0.14))
                }
                ring
                iconView
            }
            .frame(width: size, height: size)
            .overlay(
                Image(systemName: "checkmark.circle.fill")
                    .font(.system(size: badgeSize, weight: .bold))
                    .foregroundColor(habit.color)
                    .background(Circle().fill(WidgetTheme.background))
                    .opacity(habit.done ? 1 : 0),
                alignment: .bottomTrailing
            )

            if showLabel {
                Text(habit.name)
                    .font(.system(size: 10.5, weight: habit.done ? .semibold : .regular))
                    .foregroundColor(habit.done ? Color.primary : Color.secondary)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
            }
            if showCount {
                Text("\(habit.clampedCount)/\(habit.goal)")
                    .font(.system(size: 10, weight: .medium))
                    .foregroundColor(.secondary)
                    .lineLimit(1)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("\(habit.name) \(habit.clampedCount)/\(habit.goal)"))
    }

    /// The habit's Lucide logo from the widget bundle's asset catalog (template
    /// SVG tinted like the app does); SF Symbol fallback for unknown icon names.
    @ViewBuilder
    private var iconView: some View {
        let tint: Color = habit.done ? habit.color : Color.primary.opacity(0.75)
        if let asset = LucideSymbol.assetName(for: habit.icon) {
            Image(asset)
                .renderingMode(.template)
                .resizable()
                .scaledToFit()
                .frame(width: size * 0.42, height: size * 0.42)
                .foregroundColor(tint)
        } else {
            Image(systemName: LucideSymbol.symbol(for: habit.icon))
                .font(.system(size: size * 0.32, weight: .semibold))
                .foregroundColor(tint)
        }
    }

    private var ring: some View {
        let progress = min(1.0, max(0.0, Double(habit.count) / Double(max(1, habit.goal))))
        let segmentCount = segments
        return ZStack {
            ForEach(0..<segmentCount, id: \.self) { index in
                segment(index: index, count: segmentCount, progress: progress)
            }
        }
        .rotationEffect(.degrees(-90))
        .padding(lineWidth / 2)
    }

    @ViewBuilder
    private func segment(index: Int, count: Int, progress: Double) -> some View {
        let start = Double(index) / Double(count)
        let end = Double(index + 1) / Double(count)
        let gap = count > 1 ? min(0.012, (end - start) * 0.12) : 0.0
        let trimStart = start + gap
        let trimEnd = end - gap
        let fill = min(max(progress * Double(count) - Double(index), 0.0), 1.0)
        let fillEnd = trimStart + (trimEnd - trimStart) * fill

        Circle()
            .trim(from: CGFloat(trimStart), to: CGFloat(max(trimStart, trimEnd)))
            .stroke(habit.color.opacity(0.16), style: StrokeStyle(lineWidth: lineWidth, lineCap: .round))
        if fill > 0 {
            Circle()
                .trim(from: CGFloat(trimStart), to: CGFloat(max(trimStart, fillEnd)))
                .stroke(habit.color, style: StrokeStyle(lineWidth: lineWidth, lineCap: .round))
        }
    }
}

// MARK: - Week dot row

struct WeekDotRow: View {
    let week: [WidgetWeekDay]
    let isStale: Bool

    var body: some View {
        HStack(spacing: 2) {
            ForEach(Array(week.enumerated()), id: \.offset) { index, day in
                dot(for: day, isToday: !isStale && index == week.count - 1)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("Week"))
    }

    @ViewBuilder
    private func dot(for day: WidgetWeekDay, isToday: Bool) -> some View {
        ZStack {
            if isToday {
                Circle()
                    .strokeBorder(Color.primary.opacity(0.2), lineWidth: 1)
                    .frame(width: 12, height: 12)
            }
            switch day.state {
            case .done:
                Circle()
                    .fill(WidgetTheme.accent)
                    .frame(width: 7, height: 7)
            case .partial:
                Circle()
                    .trim(from: 0, to: 0.5)
                    .fill(WidgetTheme.accent.opacity(0.45 + 0.55 * day.intensity))
                    .frame(width: 7, height: 7)
                    .rotationEffect(.degrees(-90))
            case .missed:
                Circle()
                    .fill(Color.primary.opacity(0.14))
                    .frame(width: 7, height: 7)
            }
        }
        .frame(width: 12, height: 12)
    }
}

// MARK: - Shared pieces

struct WidgetHeader: View {
    let snapshot: WidgetSnapshot
    let done: Int
    let maxVisible: Int
    let compact: Bool
    let strings: WidgetStrings

    private var extra: Int { max(0, snapshot.counts.habitsTotal - maxVisible) }

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 4) {
            Text(strings.today)
                .font(.system(size: compact ? 13 : 15, weight: .semibold))
                .foregroundColor(.primary)
            if extra > 0 {
                Text("+\(extra)")
                    .font(.system(size: 11, weight: .medium))
                    .foregroundColor(.secondary)
            }
            Spacer(minLength: 0)
            Text(strings.fraction(done, snapshot.counts.habitsTotal))
                .font(.system(size: compact ? 13 : 15, weight: .semibold))
                .foregroundColor(.primary)
        }
    }
}

struct WidgetTaskFooter: View {
    let snapshot: WidgetSnapshot
    let strings: WidgetStrings

    var body: some View {
        HStack(alignment: .center, spacing: 5) {
            if let task = snapshot.nextTask {
                Image(systemName: "clock")
                    .font(.system(size: 10, weight: .semibold))
                    .foregroundColor(.secondary)
                Text(task.title)
                    .font(.system(size: 11, weight: .medium))
                    .foregroundColor(.primary)
                    .lineLimit(1)
                if let due = task.due, !due.isEmpty {
                    Text(due)
                        .font(.system(size: 11))
                        .foregroundColor(.secondary)
                }
            } else {
                Text(strings.noTasksDue)
                    .font(.system(size: 11))
                    .foregroundColor(.secondary)
                    .lineLimit(1)
            }
            Spacer(minLength: 0)
            if snapshot.counts.tasksOverdue > 0 {
                Text(strings.overdue(snapshot.counts.tasksOverdue))
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundColor(WidgetTheme.overdue)
                    .lineLimit(1)
            }
        }
    }
}

struct EmptyHabitView: View {
    let text: String

    var body: some View {
        Text(text)
            .font(.system(size: 12, weight: .medium))
            .foregroundColor(.secondary)
            .multilineTextAlignment(.center)
            .minimumScaleFactor(0.75)
            .frame(maxWidth: .infinity)
    }
}

// MARK: - Size layouts

struct SmallWidgetView: View {
    let snapshot: WidgetSnapshot
    let isStale: Bool
    let strings: WidgetStrings

    private var models: [HabitDisplayModel] {
        snapshot.habits.map { HabitDisplayModel(habit: $0, isStale: isStale) }
    }

    private var doneCount: Int {
        isStale ? 0 : min(snapshot.counts.habitsDone, snapshot.counts.habitsTotal)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            WidgetHeader(snapshot: snapshot, done: doneCount, maxVisible: 4, compact: true, strings: strings)
            if models.isEmpty {
                Spacer(minLength: 0)
                EmptyHabitView(text: strings.addFirstHabit)
                Spacer(minLength: 0)
            } else {
                Spacer(minLength: 0)
                LazyVGrid(
                    columns: [
                        GridItem(.flexible(), spacing: 6),
                        GridItem(.flexible(), spacing: 6)
                    ],
                    spacing: 6
                ) {
                    ForEach(Array(models.prefix(4))) { habit in
                        ArcTile(habit: habit, size: 44, showLabel: false, showCount: false)
                            .frame(maxWidth: .infinity)
                    }
                }
                Spacer(minLength: 0)
            }
        }
    }
}

struct MediumWidgetView: View {
    let snapshot: WidgetSnapshot
    let isStale: Bool
    let strings: WidgetStrings

    private var models: [HabitDisplayModel] {
        snapshot.habits.map { HabitDisplayModel(habit: $0, isStale: isStale) }
    }

    private var doneCount: Int {
        isStale ? 0 : min(snapshot.counts.habitsDone, snapshot.counts.habitsTotal)
    }

    private var extra: Int { max(0, snapshot.counts.habitsTotal - 6) }

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(alignment: .center, spacing: 6) {
                Text(strings.today)
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundColor(.primary)
                if extra > 0 {
                    Text("+\(extra)")
                        .font(.system(size: 11, weight: .medium))
                        .foregroundColor(.secondary)
                }
                Spacer(minLength: 0)
                if !snapshot.week.isEmpty {
                    WeekDotRow(week: snapshot.week, isStale: isStale)
                }
                Text(strings.fraction(doneCount, snapshot.counts.habitsTotal))
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundColor(.primary)
            }
            if isStale {
                Text(strings.openToRefresh)
                    .font(.system(size: 10.5, weight: .medium))
                    .foregroundColor(.secondary)
                    .lineLimit(1)
            }
            Spacer(minLength: 0)
            if models.isEmpty {
                EmptyHabitView(text: strings.addFirstHabit)
                Spacer(minLength: 0)
            } else {
                HStack(alignment: .top, spacing: 2) {
                    ForEach(Array(models.prefix(6))) { habit in
                        ArcTile(habit: habit, size: 34, showLabel: true, showCount: false)
                            .frame(maxWidth: .infinity)
                    }
                }
            }
            Spacer(minLength: 0)
            WidgetTaskFooter(snapshot: snapshot, strings: strings)
        }
    }
}

struct LargeWidgetView: View {
    let snapshot: WidgetSnapshot
    let isStale: Bool
    let strings: WidgetStrings

    private var models: [HabitDisplayModel] {
        snapshot.habits.map { HabitDisplayModel(habit: $0, isStale: isStale) }
    }

    private var doneCount: Int {
        isStale ? 0 : min(snapshot.counts.habitsDone, snapshot.counts.habitsTotal)
    }

    private var extra: Int { max(0, snapshot.counts.habitsTotal - 6) }

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .center, spacing: 6) {
                Text(strings.today)
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundColor(.primary)
                if extra > 0 {
                    Text("+\(extra)")
                        .font(.system(size: 11, weight: .medium))
                        .foregroundColor(.secondary)
                }
                Spacer(minLength: 0)
                if !snapshot.week.isEmpty {
                    WeekDotRow(week: snapshot.week, isStale: isStale)
                }
                Text(strings.fraction(doneCount, snapshot.counts.habitsTotal))
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundColor(.primary)
            }

            if isStale {
                Text(strings.openToRefresh)
                    .font(.system(size: 10.5, weight: .medium))
                    .foregroundColor(.secondary)
                    .lineLimit(1)
            }

            if models.isEmpty {
                EmptyHabitView(text: strings.addFirstHabit)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else {
                LazyVGrid(
                    columns: [
                        GridItem(.flexible(), spacing: 8),
                        GridItem(.flexible(), spacing: 8),
                        GridItem(.flexible(), spacing: 8)
                    ],
                    spacing: 10
                ) {
                    ForEach(Array(models.prefix(6))) { habit in
                        ArcTile(habit: habit, size: 44, showLabel: true, showCount: true)
                    }
                }
            }

            Divider().opacity(0.5)

            HStack(spacing: 10) {
                Text(strings.habitsLine(doneCount, snapshot.counts.habitsTotal))
                Text(strings.dueToday(snapshot.counts.tasksDueToday))
                if snapshot.counts.tasksOverdue > 0 {
                    Text(strings.overdue(snapshot.counts.tasksOverdue))
                        .foregroundColor(WidgetTheme.overdue)
                }
                Spacer(minLength: 0)
            }
            .font(.system(size: 11, weight: .medium))
            .foregroundColor(.secondary)
            .lineLimit(1)

            if snapshot.tasks.isEmpty {
                Text(strings.noTasksDue)
                    .font(.system(size: 11))
                    .foregroundColor(.secondary)
            } else {
                VStack(alignment: .leading, spacing: 6) {
                    ForEach(Array(snapshot.tasks.prefix(3))) { task in
                        HStack(alignment: .center, spacing: 6) {
                            Image(systemName: "clock")
                                .font(.system(size: 10, weight: .semibold))
                                .foregroundColor(.secondary)
                            Text(task.title)
                                .font(.system(size: 12, weight: .medium))
                                .foregroundColor(.primary)
                                .lineLimit(1)
                            Spacer(minLength: 0)
                            if let due = task.due, !due.isEmpty {
                                Text(due)
                                    .font(.system(size: 11))
                                    .foregroundColor(.secondary)
                            }
                        }
                    }
                }
            }
        }
    }
}

// MARK: - Entry view

struct TodayWidgetView: View {
    let entry: TodayEntry
    @Environment(\.widgetFamily) private var family

    var body: some View {
        content
            .padding(12)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .pacedWidgetBackground()
    }

    @ViewBuilder
    private var content: some View {
        if let snapshot = entry.snapshot {
            let strings = WidgetStrings(locale: snapshot.locale)
            switch family {
            case .systemMedium:
                MediumWidgetView(snapshot: snapshot, isStale: entry.isStale, strings: strings)
            case .systemLarge:
                LargeWidgetView(snapshot: snapshot, isStale: entry.isStale, strings: strings)
            default:
                SmallWidgetView(snapshot: snapshot, isStale: entry.isStale, strings: strings)
            }
        } else {
            NoSnapshotView(
                strings: WidgetStrings(locale: Locale.preferredLanguages.first ?? "en")
            )
        }
    }
}

struct NoSnapshotView: View {
    let strings: WidgetStrings

    var body: some View {
        VStack(spacing: 6) {
            Image(systemName: "list.bullet")
                .font(.system(size: 22, weight: .semibold))
                .foregroundColor(.secondary)
            Text(strings.openToStart)
                .font(.system(size: 12, weight: .medium))
                .multilineTextAlignment(.center)
                .foregroundColor(.secondary)
                .minimumScaleFactor(0.75)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

# App Store & Play screenshot refresh — design spec

**Status:** produced — the v2 set is the current store set for both stores
(`docs/store-screenshots/`, see §2b); es-ES is still to do.
**Why.** The current store screenshots (iPhone 6.7" light/dark task + habit,
Sep 2025) are plain app captures: they read as "generic task app", predate the
Today view, dark-mode fix, widgets and the new icon, and none of them says what
the app is for. Requirements distilled from Appure's 2026 screenshot guide
(first three are a standalone ad; one benefit per image; readable at 300 px;
consistent template; capture current app; do not show other platforms on App
Store; localise).

## 1. The set (iPhone 6.7", 1290 × 2796, PNG/JPG, no alpha)

Six panels, captured 29 Dec 2026 from a local dev build (430 × 932 viewport, DPR 3,
Europe/London, fixed date 29 Dec 2026, seeded realistic data, throwaway
PocketBase). Captions sit 56 px above the phone; the old 176 px caption + 118 px
top padding left a hole between title and phone and has been replaced (caption
150 px, line-height 0.95, phone top 460 px, phone width 1010 px).

| #   | Caption (en-GB)                  | What the screen shows                                                                                                         | The one point                                                                                                     |
| --- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| 1   | **Know what's next.**            | Today view: Overdue → Due today → Coming up → Habits → Done today, with the Done-today count in the header.                   | The product's core promise — "what's left today" in one screen.                                                   |
| 2   | **Habits that stick.**           | Habits tab, Day view: week strip, habit cards with counts (0/1, 3/5, 1/1) and the completion tick.                            | Habit tracking with visible progress.                                                                             |
| 3   | **Every task in its place.**     | Tasks tab, name-grouped list: Today (7), This week (3), Sometime (2).                                                         | Tasks that organise themselves by when they matter.                                                               |
| 4   | **Works offline. Syncs itself.** | Today view with the "You're offline" banner ("Changes are saved on this device and will sync when you're back online.").      | Handles no-signal reality without losing anything. Replaces the old offline-chip idea; the banner is the real UI. |
| 5   | **Your data stays yours.**       | Settings: Account (a demo address), Preferences, Integrations (AI access, Support), Data (Export & import, Reset local data). | Ownership and privacy as features, not footnotes.                                                                 |
| 6   | **Dark mode, done right.**       | Today view in dark mode (same content as panel 1).                                                                            | A polished dark theme that does not fall back to white-on-white.                                                  |

Deferred: a **Home-screen widgets** panel. It needs a real iOS Simulator capture
(home screen + widget), which we will add as a seventh slot (or swap in for
panel 6) when the Simulator session happens. Do not fake it.

Screens were captured from the web build (the same app), so the status bar
(9:41, signal, Wi-Fi, battery, Dynamic Island) is composed in the template
rather than taken from iOS. When the Simulator-only captures happen (widget),
those can replace the composed status bar for every panel.

The panels used for the review live at
`~/.hermes/cache/scratch/paced-shots-2026-12-29/` (`p1.png` … `p6.png`).

## 2b. Produced set — the current store set (v2, 31 Dec 2026)

The set from the competitor review (`screenshots-competitor-review.md`) and the
B-direction prototype: a full-sentence caption with an accent second line, the
phone tilted −5°, a floating "Today" card on panel 1 and a wifi-off badge on
panel 4. Captured after the Today view change that puts Habits first (PR #182),
so panel 1 shows habits at the top.

Both stores, en-GB, committed so the exact bytes uploaded are versioned:

| Store     | Size        | Template                                                                                            | Files                                                                                            |
| --------- | ----------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| App Store | 1290 × 2796 | `docs/marketing/screenshot-template-v2.html` (iPhone 6.7" frame, Dynamic Island)                    | `docs/store-screenshots/app-store/en-GB/01-habits-and-tasks.png` … `06-dark-mode-done-right.png` |
| Play      | 1080 × 2400 | `docs/marketing/screenshot-template-v2-play.html` (Android status bar, no island; v2 scaled ×0.837) | `docs/store-screenshots/play/en-GB/01-habits-and-tasks.png` … `06-dark-mode-done-right.png`      |

| #   | Caption                           | Screen                                                                                 |
| --- | --------------------------------- | -------------------------------------------------------------------------------------- |
| 1   | **Habits + tasks.** / _One app._  | Today view (habits first) + floating card "TODAY · 1 overdue · 2 due today"            |
| 2   | **Habits that** / _stick._        | Habits tab, **cards view** — 20-week heat grids per habit                              |
| 3   | **Every task,** / _in its place._ | Tasks tab                                                                              |
| 4   | **Offline** / _first._            | Today view with the "You're offline" banner + wifi-off badge, status bar without Wi-Fi |
| 5   | **Your data** / _stays yours._    | Settings                                                                               |
| 6   | **Dark mode,** / _done right._    | Today view, dark mode                                                                  |

- Template v2 params:
  `?c1=&c2=&img=&screen=light|dark[&card=Title|row 1|row 2][&icon=wifi-off][&signal=none]`.
  Caption 132 px (auto-shrunk to fit 1290), phone 940 px wide tilted −5°,
  floating card at right/1770 +3°, wifi-off badge a 330 px circle at left −100 /
  top 540 that bleeds off the canvas edge (168 px glyph), `signal=none` hides
  the Wi-Fi glyph in the composed status bar. The Play template is the same
  design at 1080 × 2400 (caption 112 px, phone 790 px, badge 276 px).
- Captures: `~/.hermes/cache/scratch/des2/mock/v2-*.png`, taken 31 Dec 2026 from
  the local dev server after re-running `pb-shots/seed.py` (fresh relative
  dates) and after the habits-first change. The seed backdates each habit
  `startDate` 140 days and writes 140 days of completions so the cards-view heat
  grids are full (45 days left half the grid empty).
- Still missing: the widgets panel (needs a real iOS Simulator home-screen
  capture — no simulator device installed yet) and es-ES.

### 2c. iPad + Play tablet (31 Dec 2026)

No new design — the landing-page iPad captures (`src/lib/assets/screenshots/ipad-*.png`,
the indigo build) reused as-is, four panels in both sizes:

| Slot                                    | Size        | Files                                                                             |
| --------------------------------------- | ----------- | --------------------------------------------------------------------------------- |
| App Store 13" (`APP_IPAD_PRO_3GEN_129`) | 2064 × 2752 | `docs/store-screenshots/ipad-13/en-GB/01-habits-light.png` … `04-kanban-dark.png` |
| App Store 11" (`APP_IPAD_PRO_3GEN_11`)  | 1640 × 2360 | `docs/store-screenshots/ipad-11/en-GB/01-habits-light.png` … `04-kanban-dark.png` |
| Play 10" (`tenInchScreenshots`)         | 1640 × 2360 | same four files as the 11" set                                                    |

Order: `01-habits-light`, `02-kanban-light`, `03-habits-dark`, `04-kanban-dark`
(day grid + kanban board, light then dark). The `ipad-13` kanban panels are
the 1640 × 2360 captures upscaled ×1.26 with `sips` (the two habit panels are
native 2064 × 2752); the 11" habit panels are the same captures downscaled to
1640 × 2360.

### 2d. Superseded: the first indigo set (30 Dec 2026)

The v1 indigo panels (`01-know-whats-next` … `06-dark-mode-done-right`, from
`docs/marketing/screenshot-template.html` / `screenshot-template-play.html`)
were uploaded to both stores on 31 Dec and are what App Store 0.1.51 was
submitted with. They were replaced by the v2 set (2b) the same day — the bytes
live in git history (PR #179) and the v1 templates stay for reference. Swapping
the App Store version to v2 needs 0.1.51 out of review (ASC blocks screenshot
edits while a version is waiting for review).

### 2e. Play listing art (Jan 2027)

| Asset           | Size                          | File                                                  |
| --------------- | ----------------------------- | ----------------------------------------------------- |
| App icon        | 512 × 512 PNG, RGB (no alpha) | `docs/store-assets/play/icon-512.png`                 |
| Feature graphic | 1024 × 500 PNG                | `docs/store-assets/play/feature-graphic-1024x500.png` |

The icon is the indigo dot-grid artwork (same pixels as `static/ios/1024.png`
and `static/android/android-launchericon-512-512.png`), flattened to RGB with
`ffmpeg -i static/android/android-launchericon-512-512.png -vf format=rgb24 -pix_fmt rgb24`
because Play wants an opaque 32-bit PNG. The feature graphic is rendered from
`docs/marketing/feature-graphic.html?c1=Habits + tasks.&c2=One app.&sub=Offline first · Your data stays yours&img=<v2-dashboard-light capture>`
at 1024 × 500, DPR 1: dot-grid tile + wordmark, accent caption, tilted phone
with the Today capture. Both upload by hand in Play Console (the Play API has
no endpoint for the icon or the feature graphic).

### 2f. App Store live-listing swap — Product Page Optimization (Jan 2027)

0.1.51 went live with the v1 indigo panels, and ASC locks a version's
screenshots once it is Ready for Sale — so the v2 set goes out through a
**Product Page Optimization** experiment on 0.1.51 (no new build):
`appStoreVersionExperiments` "v2 store screenshots" (`trafficProportion` 50),
treatment "v2 screenshots" (en-GB) carrying the v2 iPhone 6.7" panels plus the
iPad 11"/13" sets, submitted for review 1 Jan 2027. When approved, promote the
treatment onto the product page (`POST /v1/appStoreVersionPromotions` with
`appStoreVersion` + `appStoreVersionExperimentTreatment`).

## 3. Play Store version

Play has its own rules: phone screenshots 1080 × 1920 (or 1080 × 2400), up to
8; feature graphic 1024 × 500 (required for a promoted listing); no iPhone
frames on Android screenshots — use a Pixel frame or frameless panels. Reuse
the same six captions and the same background/caption template so the stores
feel like one product.

## 4. Localisation

- Capture the UI in **en-GB** and **es-ES**; store per-locale screenshots via
  ASC's per-localisation screenshot sets and Play's per-language listings.
- Caption drafts: 1 "Tu día, de un vistazo." / 2 "Hábitos y tareas, juntos." /
  3 "Hecho con un toque." / 4 "Sin conexión. Se sincroniza solo." /
  5 "Hoy, en tu pantalla de inicio." / 6 "Tus datos. Tu servidor."
- Leave template slack for longer strings (Spanish and German run longer);
  check nothing wraps to a third line.

## 5. Production workflow

1. Run the app in the iOS Simulator against a throwaway/local server with
   realistic sample data; override the status bar; take the six screens
   (light UI for 1–4, widget on a clean Home Screen for 5, Settings for 6).
2. Compose each in the single template (Figma or a small HTML/CSS page shot
   at 1290 × 2796). Export PNG, no transparency.
3. Check: 300 px thumbnail read, contrast, one idea per panel, same font /
   position / frame across the set, screens match the shipping build.
4. Upload to ASC (per localisation) and Play; update
   `docs/screenshots/` and the landing's `src/lib/assets/screenshots/` (hero
   shows the new Today screen in light and dark).
5. Later: run a Product Page Optimization (iOS) / store listing experiment
   (Play) on the first screenshot once there is enough traffic to measure.

## 6. Landing page sync (same refresh)

- Hero device mock: swap `iphone-task-light/dark` for the new Today captures.
- DeviceShowcase: replace stale task/habit captures that predate Today and
  the dark-mode fix; keep light + dark pairs.
- Keep images compressed (WebP where the pipeline allows) and give every
  screenshot a descriptive `alt` that matches its caption.

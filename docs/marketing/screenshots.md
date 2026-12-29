# App Store & Play screenshot refresh — design spec

**Status:** draft for sign-off — 29 Dec 2026.
**Why.** The current store screenshots (iPhone 6.7" light/dark task + habit,
Sep 2025) are plain app captures: they read as "generic task app", predate the
Today view, dark-mode fix, widgets and the new icon, and none of them says what
the app is for. Requirements distilled from Appure's 2026 screenshot guide
(first three are a standalone ad; one benefit per image; readable at 300 px;
consistent template; capture current app; do not show other platforms on App
Store; localise).

## 1. The set (iPhone 6.7", 1290 × 2796, PNG/JPG, no alpha)

Six panels, ordered so that 1–3 sell on their own in search results. One idea
per panel, 2–4 words per line, no subtitles.

| #   | Caption (en-GB)                  | What the screen shows                                                                                                             | The one point                                                                                            |
| --- | -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| 1   | **Know what's next.**            | Today view (Home): Overdue → Due today → Coming up → Habits → Done today, with one row highlighted. Crop in so the list is large. | The product's core promise — "what's left today" in one screen.                                          |
| 2   | **Habits and tasks, together.**  | Habits tab (Day view) with progress arcs, streaks and today's completions visible.                                                | The differentiator: habit tracker _and_ task manager in one app (the thing no competitor next door has). |
| 3   | **Done in one tap.**             | A task being ticked: the check / strike state or the item just landed in Done today. Enlarge the checkbox + row.                  | Proof the core action is effortless; "done" is the reward.                                               |
| 4   | **Works offline. Syncs itself.** | Tasks or Today while offline (the offline status chip visible) with a realistic list.                                             | Handles the underground / no-signal reality; no data loss.                                               |
| 5   | **Today, on your Home Screen.**  | An iOS Home Screen with the Paced widget (small or medium).                                                                       | Remembers without opening the app (widget = visible on the Home screen).                                 |
| 6   | **Your data. Your server.**      | Settings → server / data section (own-server URL, export/import) — the screen that shows ownership.                               | Privacy and self-hosting as a feature, not a footnote.                                                   |

If a 7th slot is wanted later: dark-mode variant of panel 1 with caption
"Dark mode, done right." — not before 1–6 exist.

**Order rationale:** 1 = value, 2 = differentiator, 3 = proof of the core
action, 4 = real-world reliability, 5 = daily visibility, 6 = trust / "why
not the others". Nothing after 3 is an ad in itself; it is there to convert
people who opened the page.

## 2. Template rules (one for the whole set)

- **Canvas:** 1290 × 2796 (current 6.7" size; 1320 × 2868 also accepted).
  Keep the existing 1290 × 2796 so the ASC upload stays one size.
- **Background:** one dark gradient for all six — the landing hero's purple →
  indigo tones on near-black (e.g. `#0B1020 → #1E1B4B`, accent `#7C3AED` /
  `#2563EB`). A dark canvas makes light screens pop and stops the set from
  blending into a light App Store page; check it on a dark page too.
- **Caption:** top band, centred, max two lines, heavy sans (ExtraBold/Black —
  Inter, or the app's UI font if it holds up in heavy weight). White; one word
  in the accent violet at most. No text over UI. Check at 300 px wide: if you
  cannot read it, too small. Contrast ≥ 4.5:1.
- **Device:** current iPhone frame (not an old model), cropped off the bottom
  edge so the screen is large and the caption band has empty space. Status bar
  clean: `xcrun simctl status_bar booted override --time 9:41 --batteryState
charged --batteryLevel 100`. Same frame position on every panel.
- **One focal point per panel:** zoom/crop the card, arc, checkbox, chip or
  widget that proves the caption; the rest of the screen is context.
- **Content:** realistic data (real project names, a few overdue / due-today
  items, a habit with a streak) — never empty states.
- **Do not** show Android devices or other platforms on App Store images
  (guideline 2.3.10). The iPad set (13", 2064 × 2752) reuses the same template
  with iPad frames if the iPad version stays on sale.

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

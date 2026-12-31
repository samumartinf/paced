# Competitor store screenshot review — UK App Store, 31 Dec 2026

First three panels of nine apps across habit trackers and to-do apps, pulled
from the iTunes Search API (`country=gb`, `entity=software`) and read panel by
panel. Purpose: what a "modern" Paced set should look like for the next
version (the 30 Dec set — six captioned panels, dark indigo, flat phone — is
the baseline; this is the v2 direction).

| App                        | Rating      | Palette                                            | Caption style                                                                                                         | Widgets                                                         | Notable                                                                                      |
| -------------------------- | ----------- | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Streaks                    | 4.8 (4.2k)  | per-screen gradients, full-bleed                   | none — raw UI                                                                                                         | no                                                              | old-school; zero copy on any of the 5 panels                                                 |
| HabitKit                   | 4.7 (838)   | black, phone frame                                 | one short line each: "See your habits add up." / "Your habits right at home." / "Your routine at a glance."           | panel 2: iOS home screen with real widgets                      | same dark set as ours, plus a widget panel                                                   |
| Dots: Habit Tracker Widget | 4.8 (112)   | dark navy + dot-grid texture                       | two-line couplets: "Day by day. / Dot by dot."                                                                        | panel 2 home-screen widgets; panel 4 floating widgets, no phone | app is named after its widget                                                                |
| Structured                 | 4.8 (30.5k) | soft pink, tilted white phones                     | lowercase phrase: "your simple day planner", "establish routines & habits", "let AI plan your day"                    | panel 5: widget + notification                                  | panel 1 is award badges (App Store Awards finalist, Forbes, Editors' Choice, App of the Day) |
| Todoist                    | 4.8 (20.6k) | pastel gradient per panel (peach, mint, yellow)    | full sentence, sentence case: "Capture tasks at the speed of thought", "Clarity on everything that needs to get done" | none                                                            | award badge line on panel 1 (NYT Wirecutter, App of the Day); floating task cards in panel 2 |
| Atoms                      | 4.7 (1.4k)  | white, editorial serif                             | benefit line: "Small steps, big momentum", "We meet you where you are"                                                | none                                                            | laurel badges, book-led brand                                                                |
| (Not Boring) Habits        | 4.7 (678)   | dark hero, textured grey frames                    | numbered steps: "Set your goal." → "Make progress every day." → "Reach mastery!"                                      | panel 5: widget cards, no phone                                 | gamified mountain/confetti; ADA badge                                                        |
| Habitify                   | 4.4 (2.4k)  | light blue, phone frame                            | headline + subtitle: "Stop Rebuilding Habits From Scratch" / "Your habits don't reset after one bad day"              | panels 3, 5                                                     | speech-bubble annotation; multi-device panel (Mac + iPhone + Watch)                          |
| Microsoft To Do            | 4.7 (51k)   | pastel mint/pink, tilted phone + isometric devices | short line: "Your daily planner", "Anywhere you are", "Personalise your lists"                                        | none                                                            | cross-device illustration panels                                                             |

## What the top charts do

1. **A widget panel is table stakes in habit trackers.** Five of six habit
   apps open with one within the first five panels; two (Dots, HabitKit) put
   it in the first two. It is the ambient-usage pitch, and it is the only
   panel most users see before installing.
2. **The caption is a sentence, not a label.** The newer sets (Todoist,
   Structured, Habitify) use a full benefit phrase — often with a subtitle
   line — instead of a two-word title.
3. **Credibility first, where you have it.** Every app with an award leads
   with a badge strip (App of the Day, Editors' Choice, NYT Wirecutter, ADA).
   Paced has none to show yet — that slot is better spent on the core promise.
4. **Light pastel is the mainstream look** (Structured, Todoist, Microsoft,
   Habitify) while the habit-grid apps (HabitKit, Dots, Not Boring) stay
   dark. Dark is a legitimate lane for this category, not a legacy choice.
5. **Tilted frames and floating cards** break the flat template: the phone is
   angled a few degrees and one or two cards (task, widget, stat chip) float
   off the frame. Only Habitify uses annotations; nobody arrows at things.
6. **Multi-device composites** sell cross-platform (Habitify Mac + Watch,
   Microsoft's isometric laptop + phone). Paced has web, iOS, Android,
   desktop — that panel writes itself.
7. Nobody shows empty states or setup screens; panels are real data, dense.

## Paced v2 — a script that uses those patterns

Order matters: panels 1–3 have to sell on their own in the search viewer.

1. **"Habits and tasks. One app."** — Today view; a floating "2 due today ·
   3/5 habits" chip off the frame. This is the differentiator none of the
   habit-only leaders have (Streaks has no tasks; HabitKit has no tasks).
2. **"Your day, on the Home Screen."** — the real iOS home screen with the
   Paced small + medium widgets (Simulator capture — do not mock the
   hardware; widget is shipped in 0.1.51).
3. **"Streaks that add up."** — habit grid view, dense completions, floating
   streak chip.
4. **"Tasks that stay out of your way."** — kanban board; maybe tilted iPad
   if the panel needs weight.
5. **"Works offline. Syncs itself."** — offline banner over a real screen.
6. **"Your data. Your server."** — self-host / export settings; the open
   source, no-tracking pitch.
7. (optional) **"Everywhere you are."** — multi-device composite (iPhone,
   Mac, iPad, web) for the cross-platform panel.

## Design direction — two options to prototype

- **A. Light pastel (the top-chart look).** Off-white with an indigo-tinted
  gradient per panel, dark text, indigo accent on one word, phone tilted 6–8°,
  floating card. Matches Structured / Todoist / Microsoft; puts Paced beside
  the mainstream to-do apps rather than the dark habit grids.
- **B. Indigo dark, upgraded.** Keep the current brand palette, but: full
  sentence caption (larger, one accent word), tilted phone, a floating chip,
  widget + multi-device panels, no flat straight-on frame. Matches HabitKit /
  Dots and keeps the brand.

Recommendation: prototype panel 1 in both, look at them side by side, pick
the one that reads better at 258 px, and build the set from it.

## Open questions

- Can we actually show "4.8 ★" (or a review count) as social proof? Only if
  the App Store listing shows it — check the live rating before adding it.
- The widget panel needs the real home screen (Simulator boot, widget added
  to the phone's home screen) — capture pipeline note: the existing dev
  capture script can't fake the home screen.
- es-ES set is still to produce (both listings are en-GB only today).

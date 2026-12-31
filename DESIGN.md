---
version: alpha
name: Paced
description: Clean, minimal, product-first. One person in London, building with care.
colors:
  brand: '#4338CA'
  brand-light: '#6366F1'
  brand-dark: '#3730A3'
  background: '#FAFAFA'
  background-dark: '#09090B'
  surface: '#FFFFFF'
  surface-dark: '#18181B'
  border: '#E4E4E7'
  border-dark: '#27272A'
  text-primary: '#18181B'
  text-primary-dark: '#FAFAFA'
  text-secondary: '#71717A'
  text-secondary-dark: '#A1A1AA'
  text-muted: '#A1A1AA'
  text-muted-dark: '#71717A'
  habit-emerald: '#10B981'
  habit-blue: '#3B82F6'
  habit-purple: '#8B5CF6'
  habit-orange: '#F97316'
  habit-red: '#EF4444'
  habit-pink: '#EC4899'
  habit-amber: '#F59E0B'
  habit-cyan: '#06B6D4'
  habit-indigo: '#6366F1'
typography:
  body-lg:
    fontFamily: system-ui, -apple-system, sans-serif
    fontSize: 1.125rem
    lineHeight: 1.75
  body-md:
    fontFamily: system-ui, -apple-system, sans-serif
    fontSize: 1rem
    lineHeight: 1.5
  body-sm:
    fontFamily: system-ui, -apple-system, sans-serif
    fontSize: 0.875rem
    lineHeight: 1.5
  label-md:
    fontFamily: system-ui, -apple-system, sans-serif
    fontSize: 0.875rem
    fontWeight: 600
    lineHeight: 1.25
  label-sm:
    fontFamily: system-ui, -apple-system, sans-serif
    fontSize: 0.75rem
    fontWeight: 600
    lineHeight: 1.25
  caption:
    fontFamily: system-ui, -apple-system, sans-serif
    fontSize: 0.625rem
    lineHeight: 1
  habit-name:
    fontFamily: system-ui, -apple-system, sans-serif
    fontSize: 1rem
    fontWeight: 700
    lineHeight: 1.25
rounded:
  sm: 4px
  md: 8px
  lg: 12px
  xl: 16px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  '2xl': 32px
components:
  card:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text-primary}'
    rounded: '{rounded.xl}'
  card-dark:
    backgroundColor: '{colors.surface-dark}'
    textColor: '{colors.text-primary-dark}'
  habit-button:
    rounded: '{rounded.full}'
    size: 56px
  habit-button-compact:
    rounded: '{rounded.full}'
    size: 36px
  dashboard-row:
    rounded: '{rounded.lg}'
    padding: '{spacing.sm}'
  icon-sm:
    size: 16px
  icon-md:
    size: 20px
  icon-lg:
    size: 24px
---

## Overview

Paced is a habit tracker and task manager built by one person in London. The
design language is **Things 3 meets indie software**: clean, confident whitespace,
zero decoration that doesn't earn its place. The product speaks with a personal
voice — no "we," no "the team," just "I." Visual choices prioritize density and
information hierarchy over ornamentation. Every pixel should justify itself.

**Mood:** Calm competence. The user should feel like they're holding a
well-made tool, not browsing a marketing site.

## Colors

### Brand

- **Brand ({colors.brand}):** The only indigo on screen. Used for interaction
  signals — links, selected states, the primary accent. Appears sparingly.
  Dark mode: lightens to `{colors.brand-light}`.
- **Brand light ({colors.brand-light}):** Hover states and selected backgrounds.
- **Brand dark ({colors.brand-dark}):** Active/pressed states.

### Surfaces

- **Background ({colors.background}):** Page-level fill. Light mode only.
  Dark mode: `{colors.background-dark}`.
- **Surface ({colors.surface}):** Card and component backgrounds. Light mode
  only. Dark mode: `{colors.surface-dark}`.
- **Border ({colors.border}):** Divider lines, card edges. Always paired with
  the `border-border` Tailwind class (never raw `border`). Dark mode:
  `{colors.border-dark}`.

### Text

- **Primary ({colors.text-primary}):** Headlines, body text, high-emphasis
  content. Dark mode: `{colors.text-primary-dark}`.
- **Secondary ({colors.text-secondary}):** Supporting text, metadata, labels.
  Dark mode: `{colors.text-secondary-dark}`.
- **Muted ({colors.text-muted}):** Placeholders, disabled states, tertiary info.
  Dark mode: `{colors.text-muted-dark}`.

### Habit colors

Eight semantic colors for habit personalization: emerald, blue, purple, orange,
red, pink, amber, cyan, indigo. Each has a `-500` Tailwind shade for filled
states and a `-100` shade for selected backgrounds. Defined in
`src/lib/types.ts` as `HabitsColorOptions`.

## Typography

System font stack — no custom typefaces, no webfont requests. Weight and size
carry hierarchy. Body text uses default tracking; labels use semibold weight.

- **body-lg:** Habit descriptions, onboarding prose.
- **body-md:** Task descriptions, settings body copy.
- **body-sm:** Dashboard labels, meta text, timestamps.
- **label-md:** Section headers, button text.
- **label-sm:** Form labels, tab text, priority badges.
- **caption:** Day-of-week labels, streak counters, microcopy.
- **habit-name:** Habit titles only. Bold, compact, scannable.

Font sizes stay between `0.625rem` and `1.125rem`. Nothing decorative. Nothing
below 10px.

## Layout

Vertical space is precious. The dashboard has no greeting, no date string —
data begins at the top of the viewport. Sections are separated by `gap-4`
(16px). Intra-component gaps use `gap-2` (8px) or `gap-3` (12px).

- Container max-width: `max-w-3xl` (768px) for dashboard and list views.
- Mobile: full-width with `px-4` horizontal padding.
- Desktop: `px-6` horizontal padding.
- Bottom padding on scrollable containers: `pb-6` to clear the NavBar.

The `compact` prop is the canonical pattern for density variants — components
shrink themselves rather than spawning separate "compact" versions. Used on
`TaskListItem` (hides description), `HabitCompletionArc` (44px instead of 70px),
and dashboard rows.

## Elevation & Depth

Flat by default. Cards use `border border-border` for definition, not shadows.
Hover states add `shadow-sm` and a slightly darker border. No `shadow-md` or
`shadow-lg` in the app UI. Depth is communicated through borders and spacing,
not elevation.

## Shapes

- **Buttons:** `rounded-full` for icon buttons (habit toggles, FABs).
- **Cards:** `rounded-xl` (12px) for content cards, `rounded-2xl` (16px) for
  habit cards with drag handles.
- **Form inputs:** `rounded-lg` (8px).
- **Modals/sheets:** `rounded-t-2xl` (top corners only on mobile sheets).

Border radius never exceeds 16px except for circular elements.

## Components

### Icons

**Lucide exclusively.** The icon set is `@lucide/svelte`, rendered through
`HabitIcon` (maps string names to Lucide components). Never use emoji as an
icon. Never use raw Unicode symbols. If a concept needs an icon and Lucide
doesn't have one, use the closest Lucide equivalent — don't reach for emoji.

Available sizes: `sm` (16px), `md` (20px), `lg` (24px). `HabitIcon` handles
sizing and fallback (defaults to `Activity`).

Habit icons are curated to 72 options in
`src/lib/habit-icons.ts` and `mcp-worker/src/icons.ts`.

### HabitCard

The primary habit display. Drag handle on icon + name area. Calendar button for
completions history. Edit button opens detail sheet. For multi-completion habits,
`HabitCompletionArc` shows radial progress. For single-completion habits, a
check button toggles state. Background fills with habit color on completion.

**Do not** build custom habit UI that duplicates these polished components.

### HabitRow

Compact dashboard variant. Single row: icon + name + completion toggle.
No tracker grid, no edit buttons, no calendar. Uses `compact` on the inner
completion arc.

### Dashboard

Three sections in a vertical stack: habits, tasks, empty states.
Habits: top 3 as `HabitRow`. Tasks: top 6 as `TaskListItem` with `compact`
prop. Sort: overdue → due today → priority → in-progress.

No emoji. No greeting text. No date. No decoration.

### Priority Signals

JIRA-style arrows, not signal bars:

- **Urgent:** `ChevronsUp` in red
- **High:** `ArrowUp` in orange
- **Medium:** `Minus` in yellow
- **Low:** `ArrowDown` in default

Defined in `src/lib/utils/utils.ts` (`getPriorityIcon`, `getPriorityColor`).

## Do's and Don'ts

### Do

- **Use `border-border`** on every border. Never raw `border`.
- **Use `HabitIcon`** for all habit icons. Never a limited custom set.
- **Use the `compact` prop** for density variants. Never build separate compact
  components.
- **Use token references** (`{colors.brand}`) in component definitions.
- **Lead with the product.** The UI should show data, not itself.
- **Use the personal voice.** "I built this" not "we built this."
- **Check existing components before building.** `HabitCard`, `HabitRow`,
  `HabitIcon`, `TaskListItem`, `CreateTaskModal` cover most needs.
- **Match the screen you are adding to.** A new control inherits the palette,
  radii and control sizes of the screen it lands on. The login card uses
  `gray-*` surfaces, `rounded-lg`, `h-12` inputs with a left icon and the
  purple-to-blue gradient primary button; the settings and app screens use
  the `bg-background` / `border-border` / `text-muted-foreground` tokens.
  Never drop a `bg-background` panel onto a `bg-slate-900` card (or a
  `gray-*` panel into a token screen) — check it in both light and dark before
  shipping.
- **Theme comes only from mode-watcher.** Never toggle `html.dark`,
  `localStorage.theme` or `data-theme` by hand (and never import a library that
  does — svelte-ux's `SpringValue` brought its own theme store that stripped
  the class and left white text on white). Read `mode` / `userPrefersMode`,
  call `setMode` / `toggleMode`; the root layout owns `<ModeWatcher />`,
  `app.html` sets the theme before first paint, and `resyncTheme()` re-applies
  it when the app resumes.

### Don't

- **Don't use emoji.** Anywhere. Not as icons, not as decoration, not in copy.
  Emojis break the clean aesthetic, render inconsistently across platforms,
  and clash with the Lucide design language.
- **Don't add greeting text or date strings** to the dashboard. Vertical space
  is for data.
- **Don't use signal bars** for priority. JIRA arrows only.
- **Don't nest component variants.** `button-hover` is a sibling, not a child.
- **Don't build custom habit UI** when the component library already covers it.
- **Don't add server routes** (`+server.ts`). Paced uses `adapter-static` — all
  data goes through PocketBase SDK client-side.
- **Don't import `package.json` directly** in components. Use Vite `define` +
  `__APP_VERSION__` global.
- **Don't use `source` for env vars** in non-interactive shells. Export
  explicitly.
- **Don't push without running `pnpm build` first.**

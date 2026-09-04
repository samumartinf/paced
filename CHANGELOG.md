# Changelog

## 0.1.23 (2026-06-06)


### Features

* native notification scheduling + JIRA-style priority icons (#25) (b2c0c48)

## 0.1.22 (2026-06-03)


### Bug Fixes

* inject version via Vite define instead of importing package.json (e6c239f)

## 0.1.21 (2026-06-03)


### Bug Fixes

* **ci:** add -R flag to gh release view in desktop release workflow (96bef52)

## 0.1.20 (2026-06-03)


### Features

* add Cloudflare Worker MCP server for Hermes agent (a9c6a13)
* add Cloudflare Worker MCP server for Hermes agent (a9c6a13)
* add new types based on the new mcp_tokens collection (c6b039f)
* enhance security of MCP servers (c94f16b)
* MCP token auth system + Connect AI settings page (45e7752)
* **mcp:** add create_project tool (d0bbbb4)


### Bug Fixes

* escape characters and truncated placeholder in connect settings page (a11e173)
* Fix MCP worker PocketBase authentication (a0b8f7e)
* **mcp:** use ~ instead of = for localDate filter (datetime matching) (1782452)
* remove repeated entry in the settings (1c62ff5)
* **ui:** add border-border to Card component root (eeaaf3f)
* **ui:** add border-border to settings pages for dark mode harmony (9120f9a)
* use PocketBase client directly instead of server endpoints (453abf8)

## 0.1.19 (2026-06-01)


### Features

* add project sharing via email (6011214)
* add task reminder/notification system, deprecate size and effort UI (8538f5b)
* compact dashboard — HabitRow + TaskListItem with real components (cf609ea)
* Enhance KanbanListSelector with due date view and implement DueDateTaskList component (6571433)
* Implement ArchivedTaskList component and integrate task handling in the UI (85bf3d3)
* install polish, default to todos, fix + centering, sync version (f05cf32)
* new hero messaging + rating nudge modal (b50a9d6)
* redesign dashboard as home view with habits + tasks + overdue items (4d70f05)
* separate habits view, add nav tabs, Lucide icon component (94b9110)
* tip/donation nudge after 30 completed tasks (d92c62d)


### Bug Fixes

* Adjust modal layout for better responsiveness and visual alignment (5aa938b)
* align reminder types with PocketBase schema and switch to pnpm (be931bf)
* include shared project tasks in fetch and real-time subscription (346f038)
* Prevent parent modals from closing when pressing Escape in CreateProjectModal; update modal to handle close action (8d8c297)
* show tasks created by collaborators in owned shared projects (c0bf7e0)
* shrink Shared badge and checkmark to prevent horizontal scroll in project dropdown (4844030)
* three dots visibility, habit undo-complete, arc number centering (e99cb32)
* update pnpm lockfile and fix typo in CLAUDE.md (0b51684)
* use explicit project IDs for shared task filter (9c63776)
* use HabitCard/HabitList components, remove broken LucideIcon (9d480a4)
* use Popover component for dropdowns to prevent overflow clipping (d9e0194)

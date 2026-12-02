# The full task page (`/project/task/:id`)

## What Vantage already does

- Reads by id through the `tasks` entity (`list: false`), live by NOTIFY; the row rule decides
  who reads (chunk 09 access tests). Nothing to build for loading or refreshing.
- Pickers and lists read their entities (`projects`, `customers`, `tasks` by `parent_id`,
  `task_dependencies`) under the same rules.
- Refusals in words through `fail()`.

## What nodo already has

`components/task/TaskForm.tsx` (one form, two frames: panel and page), `TaskStateButton`,
`PriorityStars`, `ChipFields` (`AssigneeField`, `TagField`, `FieldRow`), `DeadlineField`,
`DescriptionEditor`, `SaveChangesPrompt`, `Chatter`, `lib/task.ts` (`stagesOf`, `timeInStage`,
`stateLabel`), `lib/todoForm.ts` (`EMPTY`, `changed`, `toArgs`, `unsaved`), `TodoPanel.tsx` (the
to-do's own copy of the form state), `form/VersionHistory.tsx`, `TodoMenu.tsx`.

## What Odoo shows (shots 01, 02, 05, 07; `view_task_form2`)

Control panel: New, breadcrumb, ⋮, save/discard icons, pager "2 / 2"; smart buttons (Sales
Order, Parent Task, Recurring Tasks, Sub-tasks n/m (%), Blocked Tasks, Rating). Stage bar right
above the sheet. Sheet: title, stars, state; left Project, Milestone (projects with milestones),
Assignees; right Tags, Customer and Sales Order Item (billable projects), Deadline with the repeat
toggle, Allocated Time "0h (0%)" (timesheet projects); Properties; tabs Description, Timesheets,
Sub-tasks, Blocked By (projects with dependencies), Extra Info (debug mode only: parent, company,
sequence, assign and stage dates, working time). Chatter on the right at 1440 px.

## Our design (mockups/task-page.html)

**`lib/useRecordForm.ts` first** (P01 review #10 and "Also for the next parts"): one hook for
server values + edits + echo, dirty, `save(send)`, `discard()`, Ctrl/Alt+S, Alt+J, `beforeunload`,
the router blocker and the Save / Discard / Keep editing prompt. `TaskForm` and `TodoPanel` both
use it before P02 adds fields (no behaviour change; their web tests stay green). The task's
stage/state "flow" becomes two more fields of the same hook.

**`lib/task/write.rhai` gains the field appliers** that save_task builds by hand today (title,
priority, deadline, assignees, tags, description) as `wr::fields(t, args, ctx)` returning
`#{ patch, lines, add, remove, link_add, link_remove, create_tags }` (review #10, #7's "save_*
tag diff"), so `create_task`, `save_task` and later P08's sub-task form share them.

**Layout, full page, 1440 px**: header row: "← Office Design / AnalystP02: new from form",
pager (when opened from a board: `location.state.order`), **New**, Save, Discard, ⋮. Under it a
chip row of smart buttons that apply (read-only): "Sales order S00036", "↑ Parent: <title>",
"↳ Sub-tasks 1/3", "Blocks 2 tasks", "Repeats · 3 tasks". Stage bar (built). Title row (built).
Two columns:
- left: **Project** (picker, change-project.md), Milestone (read-only with deadline, red when
  late; hidden when the project has no milestones), Assignees;
- right: Tags, **Customer** (picker, billable projects only), Sales Order Item (read-only),
  Deadline (+ "Repeats every 2 weeks until Dec 31", read-only, P11), Allocated time "5h (0%)"
  (read-only, projects with timesheets; title "Changed in Timesheets").
Tabs: **Description** (editor, built) | **Sub-tasks n** (read-only list: state icon, title,
assignees, deadline; rows open their page; "Adding and closing sub-tasks comes with sub-tasks."
muted) | **Blocked by n** (read-only list, projects with dependencies) | **Time** (hours spent,
remaining, "Logging time comes with Timesheets"; projects with timesheets). Folded "Details"
(project managers): company, created, assigned, last stage change, working time to assign /
close; read-only. Chatter below the tabs (built; at ≥ 1280 px it may sit on the right as Odoo's:
keep below, as the panel, unless the UX review says otherwise).

A read-only placeholder never says "Odoo" or names a part number: "comes with sub-tasks",
"changed in Timesheets" (README Decisions, screen text).

**Panel** (P01): the same fields; Project picker included; the ⋮ gains Duplicate, Archive,
Delete; tabs stay on the full page (the muted line already says so).

**Phone**: one column; tabs become a select; Save in the top bar (built pattern).

**Data**: `task` gains read-only columns `allow_milestones`, `allow_timesheets`,
`allow_task_dependencies`, `allow_billable` (from the project, for showing rows),
`sale_order_name`, `parent_name`, `dependent_count`, `recurrence_label` (from
`project_task_recurrence`: interval, unit, type, until), `recurring_count`, `has_timesheets`,
`company_name`. Lists: the `tasks` entity filtered by `parent_id` (add `parent_id` to the API's
filter whitelist); `task_dependencies` entity (read) for Blocked By.

**Pager**: the board passes its card order in `navigate(taskPath(id), { state: { order } })`
("Open full page" and links from the board); ↑ ↓ and J K walk it with the leave prompt; a page
opened from a link has no pager.

## How it is checked

Display only: gallery `/gallery#task-form` (full page clean, dirty, saving, refused, archived,
read-only, create mode, phone; with and without milestones / timesheets / billing), web tests on
`useRecordForm` (moved from TaskForm/TodoPanel tests), and side-by-side shots of 250 in both apps.

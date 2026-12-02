# P02 the full task form: features

Studied 2026-12-02 in Odoo (task 250 "AnalystP02: new from form" and its copy 251, created,
moved, duplicated, archived, unarchived and deleted through Odoo's UI as Mitchell; agents/README.md
"Test records"), the code (`project/models/project_task.py` write/copy/unlink,
`sale_project`, `sale_timesheet`, `hr_timesheet`, `mail_thread`) and the rows each save wrote.

What exists (P01 / chunk 09): `/project/task/:id` and the side panel share `TaskForm.tsx`; stage
bar, title, stars, state menu, assignees, tags, deadline, description editor (full page), chatter,
explicit Save through `save_task` and the stage writer `lib/task/write.rhai`. P02 extends that
page; it doesn't replace it.

Built 2026-12-02 by the implementer (see "Build notes" at the end).

Statuses: `specced` = note (and scenario where there is business logic) written; `built`
already there; `read-only` = shown, edited by the part named; `not yet` = belongs to the part
named; `postponed` = waiting on a question or a standing rule; `ours` = beyond Odoo.

## The page frame

| feature | Odoo | status | scenario | notes |
|---|---|---|---|---|
| `useRecordForm` (values, dirty, save, discard, leave prompt) shared by TaskForm and TodoPanel | | built | | task-page.md; review #10, first commit |
| Breadcrumb "Project / title", Back keeps the board's scroll | breadcrumb | built | | |
| Save / Discard, Ctrl+S / Alt+S, Alt+J, leave prompt | autosave | built | | binding: forms save explicitly |
| Pager "3 / 22" walking the board's order when opened from a board | record pager | built | | task-page.md; hidden when opened from a link |
| "New" on the page: blank task in the same project | New button | built | | new-task.md, Q-F1 |
| ⋮ menu: Duplicate, Archive / Unarchive, Delete, Version history, Copy link | ⋮ actions | built | task_form | duplicate-archive-delete.md, description-history.md |
| ⋮ Share task, Convert to template, Convert to Task/Sub-task, Send SMS, Edit Properties, print Timesheets | ⋮ actions | not yet | | P14, P15, P08, around the request (SMS, properties), Timesheets |
| Archived banner with Unarchive; fields read-only while archived | "ARCHIVED" ribbon | built | | duplicate-archive-delete.md |
| Read-only frame for people who may only read (Monica) | | built | | |
| Phone layout: one column, Save in the top bar | | built | | task-page.md |

## Header and fields

| feature | Odoo | status | scenario | notes |
|---|---|---|---|---|
| Stage bar, clickable, folded stages under "…", time in stage | statusbar | built | | P01 |
| Title, priority stars (3), state menu (Waiting when blocked) | | built | | |
| **Project**: pick another project; stage, company, customer, sales order item, milestone, followers follow; transfer notice | project_id | built | task_form | change-project.md, Q-F2, Q-F3, Q-F4 |
| Milestone: shown with its deadline (late in red); reset by a project change | milestone_id | read-only | | picking: P09 (was "pick existing" in chunks.md; moved, see change-project.md) |
| Assignees (company check, notices, personal columns) | user_ids | built | | |
| Tags (pick, create) | tag_ids | built | | |
| **Customer** (billable projects): pick, clear; phone and sales order item follow | partner_id | built | task_form | customer.md, Q-F3 |
| Sales Order Item: shown, set by Odoo's rule on project / customer change | sale_line_id | read-only | task_form | customer.md; editing and "+" new order: Sales |
| Deadline (red when late) | date_deadline | built | | |
| Repeat line "Repeats every 2 weeks until Dec 31" next to the deadline | recurring_task toggle | read-only | | editing: P11 |
| Allocated time "5h (0%)" (timesheets projects) | allocated_hours | read-only | | editing: Timesheets area (chunks.md "Other areas") |
| Task properties | task_properties | not yet | | around the request (none used here) |

## Smart buttons (one line of chips under the header)

| feature | Odoo | status | notes |
|---|---|---|---|
| Sales order "S00036" | Sales Order button | read-only | text only; the order screen is Sales |
| Parent task link | Parent Task | read-only | link to its page; editing P08 |
| Sub-tasks n/m | Sub-tasks | read-only | opens the Sub-tasks tab |
| Blocked tasks n | Blocked Tasks | read-only | P10 |
| Recurring tasks n | Recurring Tasks | read-only | P11 |
| Rating | Rating | not yet | P03 |

## Tabs

| feature | Odoo | status | notes |
|---|---|---|---|
| Description: editor keeping Odoo's HTML, a version per change | Description | built | description-history.md |
| Version history (restore an older version) | ⋮ Version History | built | description-history.md; reuses chunk 02's `VersionHistory` |
| Sub-tasks: read-only list (state, title, assignees, deadline), each opens its page | Sub-tasks tab | read-only | adding, closing, reordering: P08 |
| Blocked By: read-only list | Blocked By tab | read-only | P10 |
| Time: hours spent / remaining, read-only | Timesheets tab | read-only | logging time: Timesheets area |
| Extra Info (company, dates, working time) | debug mode only | built | ours: a folded "Details" line for project managers, read-only |

## Lifecycle

| feature | Odoo | status | scenario | notes |
|---|---|---|---|---|
| New task (blank page, Save creates it, land on it) | New / form | built | task_form | new-task.md, Q-F1 |
| Quick add "Edit" opens the blank page with the typed title | quick create Edit | built | | Q-F1: the board's quick add stays as P01 built it (Add, or Edit = add then the side panel); the blank page opens from the page's New and the board's "New task on its own page" |
| Duplicate: "(copy)", what Odoo copies, Task Created note, land on the copy | Duplicate | built | task_form | duplicate-archive-delete.md, Q-F4 |
| Archive / Unarchive (sub-tasks shown under it go too) | Archive | built | task_form | Q-F4, Q-F5 |
| Delete with its messages, followers, activities; refused with logged time or files | Delete | built | task_form | Q-F4 |
| Card ⋮ Duplicate on the board (P01 "not yet") | | built | | same action, from the card menu |
| Activities on a task (Activity button) | Activity | not yet | | P05 |
| Chatter, followers | | built | | chunk 09 |

## Build notes (implementer, 2026-12-02)

- Layer 1: `web/nodo/src/lib/useRecordForm.ts` (+ tests) now holds the form state of both
  `TaskForm` and `TodoPanel`; `wr::fields` / `wr::apply_links` / `wr::deadline_input` in
  lib/task/write.rhai hold save_task's field appliers, also used by create_task.
- Server: lib/task/move.rhai (project_change, customer_change, merge, follow_and_notify,
  carry_subtasks), lib/task/copy.rhai (duplicate), lib/mail/records.rhai (delete_mail, shared
  with delete_todo), `sl::task_sale_line` takes any customer (commercial entity from the
  partner row), `h::version` shared by description_version and task_description_version.
  Actions create_task, duplicate_task, archive_task, unarchive_task (Undo passes the sub-tasks
  archive took), delete_task, task_description_version; save_task takes project_id, partner_id
  and refuses changes while archived.
- Spec decisions taken while building: the `move-to-billable` scenario clears the task's
  customer first (as Odoo's 250 had none at that move; a set customer is kept on a move);
  "Sales Order Item" tracking now sorts as 100 (after Milestone 21), convert_to_task too; the
  transfer notice body is written from the code (no demo row to compare); the Internal project
  (a company's timesheet project) isn't offered in the picker, as in Convert to Task; sub-task
  moves get their own tracking message but no transfer notice; delete keeps the other tasks of
  a repeat as they are (only the last task's settings are deleted).
- `partner` is now read-only (`allow: []`): nothing in nodo writes contacts.

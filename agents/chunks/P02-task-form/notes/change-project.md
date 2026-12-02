# Moving a task to another project

## What Vantage already does

- Picker over a table: the `projects` entity of `api/nodo.yaml` with the `project` table's rule
  (who may read which project); nothing to build for the list itself.
- Atomic writes: `save_task` is `atomic: true`; the move is part of the same Save.
- Live updates: `project_task` NOTIFY already reaches both boards (the card leaves one board and
  appears on the other without a reload).
- Refusals in words: `fail("…")` shows on the page's "Not saved: …" line.

## What nodo already has

`lib/task/write.rhai` `wr::write` (the one stage/state writer: patch, ONE tracking message, stage
events, next occurrence, dependants), `lib/task/stage.rhai` (`stage_change`, `duration`,
`keeps_state`, `project_stage`), `lib/sale_line.rhai` `task_sale_line`, `lib/mail/followers.rhai`
`subscribe_adding`, `lib/mail/notify.rhai` `nt::notify`, `lib/convert.rhai` `converted_notice`
(the same notice shape as the transfer notice), `table/project.yaml` `follower_map`,
`first_stage_id`, `first_stage_name`, `allow_billable`, `partner_name`.

## What Odoo does (task 250, 2026-12-02, and `project_task.py:write`)

Observed, Office Design (1, billable, customer Joel Willis) → R&D (2, not billable) → Home
Construction (5, billable, customer Acme) → Internal (9, company 1, own stage) → Office Design:

| move | stage | state | customer | sales order item | company | message (one, tracking) |
|---|---|---|---|---|---|---|
| 1 → 2 (stage New in both) | kept, `date_last_stage_update` kept, `duration_tracking` re-stamped (`{"1": 0, "d": now, "s": 1}`) | kept | cleared (2 isn't billable), phone cleared | — | — | subtype Note (2): "Office Design → Research & Development (Project)", "Joel Willis → None (Customer)" |
| 2 → 5 | kept | kept | Acme (the project's, the task had none), phone from Acme | S00038 line 86 (Acme's newest service line with hours left) and its order 38 | — | Note: Project, Customer, Sales Order Item |
| 5 → 9 (In Progress, Approved; 9 has only stage 19) | → 19 "Internal" (the project's first: fold, sequence, id), `date_last_stage_update` now, `date_end` none | Approved → In Progress | cleared | cleared | → 1 | **Stage Changed (30)**: Project, State, Stage, Customer, Sales Order Item |
| 9 → 1 | → New (1) | kept | Joel Willis (project's) | none (Joel has no line) | → none | Stage Changed: Project, Stage, Customer; then New's template "Reception of …" emailed to Joel |

Followers: the new project's followers are subscribed with their project subtypes mapped to task
subtypes (`_message_auto_subscribe_followers`); an existing follower gets the new subtypes added
(Mitchell, following R&D with Discussions, went from no subtypes to {1}). No follower is removed.
Assignees stay (Marc stayed through the company change: he is in company 1).

From the code (not triggered here, no follower of the new projects has "Task Created"):
- `write`: the new project's followers whose subtypes include **Task Created (40)** get a notice
  (`message_notify`, `user_notification`): "Task Transferred from Project <a>Office Design</a>
  to <a>Research & Development</a>" (links to the projects). Same path as convert's "Task
  Converted from To-Do".
- `_compute_milestone_id`: a milestone of another project is reset (to the parent's when the
  parent is in the new project, else none).
- `_compute_company_id`: company = the new project's (or the parent's).
- `sale_project._compute_partner_id`: not billable → customer cleared; billable and no customer →
  the project's (`sale_timesheet`: the employee-rate map's customer first when the project bills
  by employee rate).
- `_compute_sale_line` (sale_project + sale_timesheet): not billable → none; none yet → the
  parent's, else the milestone's, else the project's own line when its customer is the task's,
  else the customer's newest service line with hours left (`last_sol_of_customer`). A line that
  is already set is kept when still billable. `_compute_sale_order_id`: the line's order when its
  customer matches.
- Portal assignees not following the new project are removed (nodo never has portal assignees:
  `b::apply_users` refuses them).
- **Sub-tasks** shown under the parent (`display_in_project = false`) move with it: same project,
  company, stage reset, state reset (`tasks_to_check`).
- **Timesheets**: `account.analytic.line._compute_project_id` moves the task's time entries to
  the new project (project, analytic account, customer, sales order line on the entries).
- The project list offers active projects of the task's company or none (`domain="[('active',
  '=', True), '|', ('company_id', '=', False), ('company_id', '=?', company_id)]"`), templates
  included; the field can be cleared (the task becomes a private task, Q-F2).

## Anti-patterns left behind

- Odoo shows nothing before Save: the customer and sales order item silently vanish when the
  project isn't billable. We say it under the picker before saving (below).
- Odoo offers template projects in the list; we don't (templates are P15).

## Our design

**Screen** (`TaskForm.tsx`, full page and panel): the Project row becomes a picker
(`ProjectPicker`, combobox over `db.projects` filtered active, not template, readable, company
rule as Odoo's domain; the panel shows it too). After picking, a muted line under it, from the
picked project's row (no server call): "Moves to Research & Development · stage New · customer
removed (not billable)" / "· customer Acme Corporation" / "· stage stays New". Discard restores.

**Save**: `save_task` gains `project_id` (int). Body calls a new `lib/task/move.rhai`:

```
mv::project_change(t, project, stages, columns, customer_rows, sale_lines, at)
  -> #{ patch, lines, stage_change, refuse }
```
- refuses: not readable / template / archived project ("Pick a project you can see"), company
  rule ("That project is in another company"), Q-F3 (time logged), Q-F2 (no project);
- patch: `project_id`, `company_id`, `partner_id` + `partner_phone`, `sale_line_id` +
  `sale_order_id` (`sl::task_sale_line`, generalised for any customer: customer.md),
  `milestone_id` (reset when not the new project's), `duration_tracking` re-stamped (`st::duration`
  with the same stage) when the stage stays;
- stage: when the current stage isn't one of the new project's (`project_column`), its first
  (`project.first_stage_id`), as a `stage_change` handed to `st::combine` and `wr::write`, so the
  state reset, `date_last_stage_update`, `date_end`, the stage's template/rating events and the
  Stage Changed subtype come from the one writer;
- lines in Odoo's order: Project (4), State (5), Stage (6), Customer (10), Milestone (21), Sales
  Order Item (100), after the save's other lines (Title 1, Priority 2, Assignees 3, Deadline 7).

After the row write, in `save_task`: `fl::subscribe_adding` for each of the new project's
`follower_map` entries (subtypes added to existing followers, never removed); the transfer
notice `m::transferred(task_id, old_project, new_project, author, at)` (new, beside
`cv::converted_notice`) through `nt::notify` to the `task_created` followers (each gets the event,
README Decisions: every notice is an event); sub-tasks per Q-F4 (same `mv::project_change` per
sub-task, one tracking message each).

**Returns** `#{ …, moved: #{ project_id, stage_name } }`; the page toasts "Moved to Research &
Development." and the breadcrumb follows. The panel, opened over the old board, closes after a
move (the card left the board).

## How it is checked

Scenarios in `tests/scenarios/task_form.yaml`: `move-same-stages` (1 → 2, the first row above),
`move-to-billable` (2 → 13 AGR: customer Acme, line 71, the project's own), `move-resets-stage`
(to a project without the stage: state reset, Stage Changed), what-ifs for the transfer notice,
the refusals and sub-tasks. Display (the consequence line, picker contents) in the web gallery
(`/gallery#task-form`), and once in Odoo: a task nodo moved opens there with the same chatter.

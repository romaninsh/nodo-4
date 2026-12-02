# Groundwork before the project chatter (architecture items marked P05)

## What Vantage already does
- Row actions, relation rules (`t.ref(...).exists()`), API entities: nothing to build; these items
  only move existing YAML onto fewer keys.

## The items, in the order to do them

### 1. One card key for both boards (P04 review #8, start of P05)
Status: open. `table/board_task.yaml` (P01) and `table/work_card.yaml` (P04) are two read-only
card keys over project_task; the computed columns are written three times.
- Add `board_rank`, `is_blocked`, `recurring_task` to `work_card`.
- Move `move_task`, `set_task_state`, `set_task_priority`, `set_task_color` to `table: work_card`
  (their bodies already re-read `task`); list them in the `work_cards` entity's row actions.
- ProjectBoard reads `work_cards` filtered by `project_id`.
- Delete `board_task.yaml`, `page/board_tasks.yaml` and the `board_tasks` API entity.
- Move `tests/scenarios/project_board.yaml` and `tests/fixtures/project_board.json` records from
  `board_task` to `work_card`. About 15 files; no behaviour change. Check: project_board.yaml,
  my_tasks.yaml, task_form.yaml green; board e2e (drag, state, star, colour) on a throwaway task.

### 2. Spike: `task`'s rule through `todo_detail` (P04 review #9)
Status: open, a spike, its own commit. `task` would become `t.ref("detail").exists()` plus
`where("project_id", "is_not", ())`, leaving ONE copy of the task-rule SQL (in todo_detail).
Must show: no write path runs the rule (admin pages, MCP views, `save_task`'s write checks; every
writer is on `lib/access/body_checked_actions.yaml`), and work_card (after #1) still narrows the
same (ids, count, md5 for Mitchell 2, Marc 5, Monica 6, as the P04 FEEDBACK entry did). If either
fails: the reason in NOTES.md, two copies stay. Do it BEFORE `project_record` (record-table.md),
because that table is the third place the company/privacy SQL would go.

### 3. `cv::pickable` → `lib/project.rhai` (P01 review #13)
Status: done (P02): `lib/project.rhai` has `usable` / `require_usable`; `grep pickable` finds
nothing. P05 adds `readable(project, person)` / `writable(project, person)` next to them
(project-chatter-access.md).

### 4. Model ids (P03 review #9, P04 review #14)
Status: open. `res_model_id: 2146` is literal in `create_todo_from_anywhere.yaml:67`,
`schedule_activity.yaml:74`, `restore_activity.yaml:32` and `table/activity.yaml:78`. Project
activities need 2149 (`project.project`, ir_model). Use the `odoo_model` table lookup (P03) in
the generalised activity actions (activities-and-files.md); no literal ids.

### 5. Message builders per model (P02 review #3, review #8 of the To-do review)
Status: `m::user_notice(model, …)` and `record_link(model, id, label)` exist (P02). Still
task-only: `m::comment(task, …)` (`lib/odoo_mail.rhai:350`, writes `model: "project.task"`,
`subject: task name`, `message_id(tid)`), `m::invite(task_id, …)`, and the activity builders.
P05 gives each a `(model, record)` form. Odoo's difference seen in the DB: a message or note
posted on a PROJECT has `subject` NULL (5442, 5443), while on a task Odoo writes the task's name
(5306). Everything else is the same shape (`comment`, subtype 1/2, author's company,
`email_from`/`reply_to` the author, `email_add_signature` true, parent = newest message,
Message-Id `<…-openerp-<id>-project.project@…>`).

### 6. Notify events name the record (P03 review #1)
Status: done (record_name passed by the builders). P05's project builders must set
`record_name` to the project's name so a project notice's email heading is right.

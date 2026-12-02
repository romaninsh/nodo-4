# Edit a project column: rename, email, ratings, fold by default (and shared stages)

## What Vantage already does
- Explicit save, Save / Discard, unsaved-changes prompt: To-do's `EditColumnDialog`.
- Rename in my language keeping the others: `tags::renamed` (as `save_column`).
- The write under the `task_stage` rule and the stamps; live updates to every board using the
  stage (NOTIFY on `project_task_type`).
- Pickers: `mail_template` table (P03) already reads templates 28 and 29.

## What the user sees (Odoo)
Column ⋮ → Edit (managers) opens "Edit: <name>" (shots/05-odoo-edit-stage.png on a
non-billable project, 06-odoo-edit-shared-done.png on Office Design's Done):
- **Stage Name** (large input);
- **Email Template** (placeholder "No email"; templates of project tasks: "Project: Request
  Acknowledgment" 28, "Project: Task Rating Request" 29);
- SMS Template, Rotting in N days (around the request: won't);
- **Ask for Ratings** toggle, then **Customer Ratings Status** ("When reaching this stage" /
  "On a periodic basis" + frequency), **Rating Email** (required, placeholder "Default"),
  **Update Stage** checkbox ("Automatically modify the state when the customer replies…") —
  all hidden unless one of the stage's projects is billable (`sale_project`
  `show_rating_active`); on project 20 (not billable) they don't show at all;
- **Projects** (tags of every project sharing the stage, "+4"; editable: adds/removes link rows);
- **Fold by Default**; Sequence in debug mode only.
Save / Discard. No message anywhere.

## What the original's code does
- `group_config_menu.js:editGroup` → `FormViewDialog` on `task_type_edit`.
- `project_task_type.py:write`: `active` false archives the stage's tasks (not reachable from
  this dialog); `rating_active` changes flip the company-wide subtypes
  `mt_project_task_rating` / `mt_task_rating` `hidden` / `default` when it is the first stage
  turning ratings on or the last turning them off.
- `_compute_rating_request_deadline` (depends on `rating_status`, `rating_status_period`):
  now + period days whenever either changes.
- `sale_project`: `_onchange_project_ids` clears `rating_active` when no linked project is
  billable.
- `_check_personal_stage_not_linked_to_projects`: a project stage never gets an owner.
- Who: `task_type_manager_rule` (managers: all CRUD), project users only their own personal
  stages.

## What the database shows
Stage 50 on project 20, renamed "AP7 Development" with Fold by Default on (15:54:23):
`name {"en_US": "AP7 Development"}`, `fold t`, `write_uid 2`, `write_date` now. No other row,
no message. (Office Design's Done dialog opened and discarded: nothing written.)

## Anti-patterns
- **A shared stage changes silently everywhere.** Renaming Office Design's "New" renames it on
  11 other boards; the dialog only shows tags of project names. Ours says it before the change:
  under the name, "Also used by Research & Development, Renovations and 9 other projects.
  Changes here show on all of them." (Q-P7-1).
- **Fields that do nothing here**: SMS (no SMS in nodo), Rotting (around the request), periodic
  ratings (need a schedule: Decisions, "No scheduled jobs"). Left out; a stage already set to
  periodic shows "Asks for a rating every <period> (set elsewhere)" read-only, and our save
  doesn't touch `rating_status`.
- "Update Stage" is a misleading label: it changes the task's **state**, not its stage. Ours:
  "Set the task's state from the customer's rating".

## Our design
- **Rename in place** on the header (To-do's `ColumnTitle`, managers): `save_stage` with
  `label` only.
- Action **`save_stage`** (row action on `project_column`, `atomic: false` (one row); params
  all optional but `label`: `label: string`, `fold: bool`, `mail_template_id: int` (0 = none),
  `rating_active: bool`, `rating_template_id: int`, `auto_validation_state: bool`). Checks:
  manager ("Only project managers can change columns"); project readable; label not empty ("Give
  the column a name"); a template must be a `mail_template` of model `project.task` ("Pick an
  email of tasks"); `rating_active` true needs a rating template ("Pick the rating email") and a
  billable project among the stage's projects ("Ratings need a billable project"; Odoo hides the
  switch then). Writes one patch of `task_stage`: `name` via `tags::renamed`; `fold` true/false
  when sent; `mail_template_id`; `rating_active`, `rating_template_id`,
  `auto_validation_state`. `rating_status` (required, "stage" by default) and
  `rating_status_period` are never sent, so `rating_request_deadline` (recomputed by Odoo only
  when those two change) is left alone. Turning ratings off keeps `rating_template_id` (Odoo keeps it too). Returns
  `#{ id, name, fold }`. No message, no task written.
- Company-wide subtypes (`mt_project_task_rating` hidden/default) are **not** written, as the
  user decided for feature switches in Q-P6-2 ("affects that project only, no company-wide
  flip"). Flagged in questions.md ("Decided by an earlier answer").
- Dialog **"Edit column"** (mockups/project-columns.html §2): Name; the shared note (Q-P7-1);
  "Email the customer when a task arrives" picker (None / Request acknowledgment / …, the
  template's name without Odoo's "Project:" prefix); Fold by default (hint "Starts folded when
  the board opens"); a **Customer rating** section only when `show_rating_active`: "Ask the
  customer for a rating when a task arrives" switch, then "Rating email" picker (required) and
  "Set the task's state from the customer's rating" checkbox (hint "Good rating → Approved,
  otherwise Changes requested; when the customer replies"). Save (Ctrl/Alt+S) / Discard.
- Projects (sharing a stage with more projects, unlinking one): not on the board (Q-P7-1,
  recommended: read-only note here, editing in P17's stage list).

## How it is checked
- Scenarios: project_columns.yaml `edit-column`, `rename-shared-column`, `ratings-on`,
  `ratings-need-template`, `ratings-not-billable`, `edit-not-manager`.
- Display: the shared note from `project_column.other_projects` (run_data_script as Mitchell on
  Office Design: New → 11 others).
- After building: rename a throwaway project's column in nodo, check Odoo's board.

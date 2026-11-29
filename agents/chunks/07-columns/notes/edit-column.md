# Edit a column: rename, Fold by default (and names in my language)

## What the user sees (Odoo)
Column "…" → Edit opens a dialog "Edit: <name>" (shots/odoo-edit-column.png):
- **Stage Name** (large input),
- **Rotting in** [0] days,
- **Fold by Default** (toggle),
- Save / Discard (and the close ×).
There is **no inline rename** on the header: the title only shows a tooltip. In debug mode a
Sequence field appears too (`groups="base.group_no_one"`).

## What the original's code does
- `group_config_menu.js:editGroup`: `FormViewDialog` on `project.task.type`, view
  `project/views/project_task_type_views.xml:task_type_edit`; reloads the board on save.
  For a personal stage the Email Template, Projects and rating fields are hidden
  (`invisible="user_id"` / `not rating_active`).
- `canEditGroup`: allowed for anyone when grouped by personal stage (only the Project stage
  needs a project manager).
- `name` is `translate=True`: a save in language X sets X's key, others stay.
- "Rotting in" is `rotting_threshold_days`; rotting is computed on the **Project** stage
  (`stage_id`, `project_task.py:_get_rotting_domain`), never on a personal stage, so on a
  To-do column the field does nothing.
- Required name: an empty name can't be saved.

## What the database shows
On stage 41: renamed to "Analyst7: Waiting on others" and Fold by Default on, Save →
`name {"en_US": "Analyst7: Waiting on others"}`, `fold t`, `write_date` now, `write_uid 2`;
the board reloaded with the column folded. Sequence unchanged. No other row.
(In debug mode the same dialog's Sequence put stages 5-8 back to 1-4.)

## Anti-patterns
- A field that does nothing: "Rotting in" on a personal column. Ours leaves it out (Q-C3).
- A dialog for a one-word change: ours renames in place on the header (Q-C3).

## What Vantage already does
- Explicit save (binding rule): the dialog is a form with Save / Discard; nothing to invent.
- The write under the row rule (only my own columns) and the audit stamps (`normalise`).
- Translated names: chunk 06's `lib/tags.rhai:renamed` and `name_local` expression column.

## Our design (Q-C3 answered 2026-11-29: rename in place, plus a small Edit dialog)
- Action `save_column` (row action on `personal_stage`, params `label: string`,
  `fold: bool` **optional**): trims; empty → `fail("Give the column a name")`; `name` =
  `renamed(row.name, label, session.lang)` (move `renamed`/`lang_of` into a shared
  `lib/names.rhai`, or import `tags`); `fold`, only when sent, written as true/false (Odoo
  writes false on untick, NULL only on create). One patch. Returns `#{ id, name, fold }`.
  A name another column already has is accepted (Odoo has no unique rule on stage names).
- **Rename in place** on the header (ours, the user's choice): double-click the name, or
  Enter on the focused header, turns it into an input with the name selected and a ✓; Enter
  or ✓ saves (`save_column` with `label` only), Esc discards, a click elsewhere saves when
  changed (a one-field edit, like Odoo's quick create; the "forms save explicitly" rule is
  about forms and dialogs). Empty name: the input stays open with "Give the column a name"
  under it. Wireframe mockups/columns.html section 2.
- Dialog **"Edit column"** (⋮ → Edit…; mockups/columns.html section 3): Name, "Fold by
  default" switch with the hint "Starts folded when you open the board", Save (Ctrl/Alt+S) /
  Discard; closing with changes asks Save / Discard / Keep editing (binding rule). No
  "Rotting in".
- **Names in my language** (chunk 06's Q-T7 decision): add `name_local` to
  `table/personal_stage.yaml` (same `sql::coalesce(sql::json(name, lang), sql::json(name,
  "en_US"))` as `tag.name_local`), expose it in the api's `stages` columns, and show it on
  the board header, the phone strip, the form's stage bar and the list's group headers. The
  seven default columns are created in the person's language too (`default_stages` writes
  `en_US` only today; Odoo uses the user's language: `_populate_missing_personal_stages`
  `with_context(lang=…)`. Only English is installed, so this changes nothing now).

## How it is checked
- Scenarios: columns.yaml `rename-in-place`, `edit-column`, `edit-empty`,
  `edit-column-french`, `column-actions-leave-project-tasks-alone`.
- Access: personal_stage.yaml (Marc can't rename Mitchell's Inbox: row rule).
- Display of `name_local`: read through `run_data_script` with a fr_FR session.

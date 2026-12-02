# Quick add on My Tasks: a to-do, or a task in a project, straight into my column

Scenario: `tests/scenarios/my_tasks.yaml` `quick-add-task-in-my-column` (the to-do path is
To-do's `quick_add`, already covered by board.yaml).

## What Vantage already does

- `atomic: true` script actions; `fail(...)` texts to the web.
- Both writers exist: `quick_add` (to-do into one of my columns, keywords #tag @user !) and
  `quick_add_task` (task into a project's stage: Task Created, followers, assignee notices,
  the stage's events, P01/P03). Only one parameter is new.

## What Odoo does (2026-12-02 11:25-11:26, as Mitchell, `/odoo/my-tasks`)

The column's `+` opens `quick_create_task_form` (`project_task_views.xml:630`): **Task Title**,
**Project** (empty shows "Private"), **Assignees** (prefilled with me), Add / Edit / delete.

| what I did | rows Odoo wrote |
|---|---|
| Inbox `+`, title only (257) | a to-do exactly as To-do's quick add: no project, no stage, me in `project_task_user_rel` with stage Inbox (5), `date_assign`, follower me, Task Created "This new task is not part of any project." (the same body as To-do's 137 and nodo's 231) |
| Inbox `+`, project Office Design (258) | project task in Office Design's **first stage** New (1), customer Joel (8) from the project, access token, me assigned with personal stage **Inbox** (the column), followers me + project followers (6, 8), Task Created "…created in the "Office Design" project.", New's Reception email to Joel (auto_comment 5432) |
| Today `+`, project R&D (259) | the same in R&D's New, my personal stage **Today** (6): the column I added from, not my first one; Reception "Dear customer" |

So: no project → a to-do; a project → a project task in that project's first stage, assigned to
me, in the column I added from. Odoo's project picker lists every project I may use (no stage
filter on My Tasks).

## Our design

- The column's quick add is To-do's `QuickAdd` (keywords, Enter adds, Esc closes, pinned at the
  bottom on a phone) plus one **Project** picker on the right of the title: "To-do" (lock,
  default) or a project (projects I may use with at least one stage, favourites first, search).
  Chip state sets the default: with only "Project tasks" on, the picker starts on the last
  project used on My Tasks (kept per browser).
- To-do → `quick_add { name, stage_id: <column> }` (unchanged).
- Project → `quick_add_task { project_id, personal_stage_id: <column>, name, user_ids? }`:
  - `stage_id` becomes optional; when missing, the project's first stage (`project.first_stage_id`,
    already a column on `project`); a project with no stage → "This project has no stages yet".
  - new `personal_stage_id: int?`: must be one of my active columns ("That column is not one of
    yours"); I am added as an assignee (ours: always; Odoo lets me remove myself, which only
    makes the card vanish from the board I am adding to) and my link row gets that column; other
    assignees (from @words) get their own first column as now.
  - Everything else as now (customer, sale line, token, followers, Task Created, notices,
    the first stage's events).
- After adding: the card appears highlighted at its place in the column (the shared Board's
  "fresh" card); the quick add stays open for the next one (To-do's behaviour). README's "after
  creating, navigate to the new entity" is for forms, not the board's quick add (as To-do and
  P01).
- "Edit" (Odoo's button that opens the full form with what was typed): our New ▾ "New task on
  its own page" (P02) covers it; on My Tasks it opens the blank task page with the project
  chosen, or the to-do panel for a to-do.

## How it is checked

Scenario `quick-add-task-in-my-column` (+ refusals). The picker and chip defaults are display:
web tests on the quick add in the gallery.

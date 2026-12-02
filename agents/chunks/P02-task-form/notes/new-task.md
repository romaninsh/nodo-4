# New task on the full form

## What Vantage already does

- An action returning the new id; the web navigates with react-router (README: "land on new
  entities").
- `atomic: true` keeps the task, its followers, rel rows and messages together.

## What nodo already has

`lib/task/create.rhai` `cr::create_task` and `cr::new_task_row` (P01: the quick add and a
repeating task's next occurrence create through it: Task Created, project followers, assignee
rows and notices, the stage's template event, access token on portal projects), the board's quick
add with **Add** and **Edit** (Edit adds, then opens the side panel on the new task).

## What Odoo does (task 250, 2026-12-02)

`/odoo/project/1/tasks/new` (the form's New button, shot 01): a blank form in the project, stage
New ("1m"), state In Progress, **customer prefilled with the project's** (Joel Willis; only on a
billable project and only on a new task: `_onchange_project_id`), no assignee (in a project
`_default_user_ids` is empty), chatter "Creating a new record…". Save wrote the same rows as a
quick add in New: the task (stage 1, `date_last_stage_update`, `duration_tracking {"d", "s": 1}`,
`access_token` (portal project), `partner_phone` from the customer, `sequence` 10, no company),
followers Mitchell (no subtypes: his Office Design follow has none), Marc (Discussions, a project
follower), Joel (the customer, added by New's template email); messages "Task Created" (29) and
the Reception template email (5399, notification to Joel, Odoo's failed email). A form create
with values posts no tracking message.

## Anti-patterns left behind

- Odoo's New writes nothing until Save but shows "Creating a new record…" in a chatter that
  can't be used yet: we show no chatter until the task exists.

## Our design (Q-F1 decides where "New" leads)

- **Route** `/project/:projectId/task/new` renders `TaskForm` in create mode (`id` undefined):
  stage bar of the project (its first stage picked, clickable), title focused, stars, state
  menu, Project (prefilled, changeable), Assignees (empty), Tags, Customer (the project's when
  billable), Deadline, Description editor; no chatter, no ⋮, no pager. Save is enabled once the
  title isn't empty; Discard and leaving ask as everywhere.
- **Where it opens from**: the task page's **New** button (beside Save) and "New task" in the
  project board's toolbar menu; the board's New keeps opening the quick add (fast path). The
  quick add's **Edit** stays as P01 built it (adds, then opens the panel) unless the user picks
  otherwise in Q-F1.
- **Action** `create_task` (`kind: script`, `table: task`, not a row action, atomic): params
  `project_id`, `stage_id`, `name`, `priority`, `state`, `user_ids`, `tag_ids`, `new_tags`,
  `partner_id`, `date_deadline`, `description`. Checks: project user (`acc::require_project_user`),
  project usable (`cv::pickable`), stage is the project's (`st::project_stage`), title,
  deadline range, assignees (`b::apply_users` + the company check of save_task: shared as
  `asg::check_new(…)` in `lib/task/assignees.rhai` rather than a third copy), customer rule
  (customer.md). Writes `cr::new_task_row(...)` plus priority, state, deadline, description
  (sanitised; no version on create: check on build that Odoo writes no `html_field_history`
  on a form create with a description), then `cr::create_task(...)` with the assignees and tags
  (new tags created with `tg::create`). Returns `#{ id, events }`.
- After Save: `navigate(taskPath(id), { replace: true })`, toast "Task created." (and the
  template line from `eventsToast` when the stage emails the customer).
- `quick_add_task` and `create_task` share `cr::create_task`; quick add stays the board's.

## How it is checked

Scenario `new-task-from-form` (rows as 250's create, minus Joel's follower and the Reception
message, which P03's processor writes from the event) and what-ifs `new-task-refusals` (no title,
a stage of another project, a project I can't use). The create-mode screen: gallery
(`/gallery#task-form`: create mode, title empty, saving, refused).

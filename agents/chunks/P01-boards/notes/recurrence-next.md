# Closing a repeating task creates its next occurrence

The user's Q-B3 ("build both in P01"): closing a repeating task (Done or Cancelled) from nodo
writes the next occurrence exactly as Odoo does, before P11 brings the repeat settings screens.

Scenarios: `tests/scenarios/project_board.yaml` `close-repeating-creates-next`,
`close-repeating-past-until`, `close-repeating-not-newest`, `cancel-repeating-blocked-copy-waits`
(drafts; they replace the old `close-repeating-task` refusal).

## What Vantage already does

- `atomic: true` on `set_task_state` / `save_task`: the closed task, the new occurrence, its
  sub-tasks, rows, messages and events land together or not at all.
- `table/task.yaml` hook `normalise` stamps `write_uid` / `write_date` (and `create_*`).
- `lib/outbox.rhai` `ob::emit` for the stage template events (events.md).
- Nothing else is Vantage's: the copy is Odoo's rule, rebuilt in `lib/task/recurrence.rhai`.

## What Odoo does

Studied 2026-12-02 02:32-02:38 in Odoo as Mitchell (isolated tab), rows compared with psql.
Code: `project/models/project_task.py` `_inverse_state` :455, `copy_data` :869,
`_resolve_copied_dependencies` :989, `create` :1181; `project/models/project_task_recurrence.py`
`_create_next_occurrences` :68, `_create_next_occurrences_values` :91; `sale_project/models/
project_task_recurrence.py` (adds `sale_line_id` to the copied fields).

### When an occurrence is created

`state` is the field that triggers it (its inverse), so only a write of `state` counts: the
card's state menu and the panel's state (Save). A stage move never does (it doesn't close; Odoo
only resets an open state to In Progress). An occurrence is created when ALL hold:

1. the new `state` is closed (`1_done` or `1_canceled`; both count, also Done → Cancelled);
2. the task has a `recurrence_id`;
3. the task is the **newest** of its recurrence: its id is the highest `project_task.id` with
   that `recurrence_id` (active or not). Closing an older occurrence creates nothing
   (`_inverse_state` :456, from the code; not exercised in the UI);
4. the recurrence allows it: `repeat_type != 'until'`, OR the task has no `date_deadline`, OR
   (`repeat_until` is set AND `(date_deadline + delta)` as a UTC date `<= repeat_until`).
   Observed: 235 (deadline Dec 10, every 2 weeks until Dec 31) → 238 created (Dec 24); closing
   238 → nothing (Jan 7 > Dec 31), no row written at all.

`delta` = `repeat_interval` × `repeat_unit` (`day`, `week`, `month`, `year`) as Python's
`relativedelta`: days and weeks add 1 × n / 7 × n days; months and years keep the day and clip
it to the month's last day (Jan 31 + 1 month = Feb 28; Feb 29 2028 + 1 year = Feb 28 2029); the
time of day (UTC) is kept. `recurring_task` itself is not checked (a task with a recurrence has
it true).

Reopening a closed occurrence creates or removes nothing. The closed task keeps `recurrence_id`
and `recurring_task` (235 and 238 both still `recurrence_id` 3, `recurring_task` true).

### The rows (task 235 closed → 238, sub-task 236 → 239; 245 → 246)

**The closed task** (235): exactly the plain state write (card-actions.md): `state`,
`date_last_stage_update` = now, write stamps; ONE tracking message `In Progress → <b>Done</b>
<i>(State)</i>`, subtype Task Done (35), under its newest message (5365 under 5358). Nothing else
on it changes.

**The new occurrence** (`project_task` 238), all other columns as the closed task:

| column | value | 238 observed |
|---|---|---|
| `name` | the same (no "(copy)") | "AnalystP01R: weekly report" |
| `project_id`, `partner_id`, `partner_phone`, `company_id`, `sale_line_id`, `milestone_id`, `email_from`, `displayed_image_id`, `task_properties`, `allocated_hours`, `sequence`, `active`, `is_template` | copied as they are (NULL stays NULL) | 1, 8, "(683)-556-5104", NULL, …, 10 |
| `description` | copied byte for byte (incl. `data-last-history-commits`); `html_field_history` NULL | same md5 |
| `stage_id` | the project's **first** stage (`project_task_type_rel` of the project, ordered by stage `sequence`, `id`); the closed task's own stage when the project has none | 1 (New), was 2 |
| `state` | `01_in_progress`, or `04_waiting_normal` when the project allows dependencies and a copied blocker is open (below) | 01_in_progress; 246: Waiting |
| `priority` | `"0"` | was "2" |
| `color` | copied, NULL becomes 0 | 0 |
| `date_deadline` | closed task's + delta; NULL stays NULL | Dec 24 09:00, was Dec 10 09:00 |
| `recurrence_id` | **the same** recurrence (3) | 3 |
| `recurring_task` | copied (true) | t |
| `parent_id` | NULL | |
| `display_in_project` | true | t |
| `has_template_ancestor` | false | f |
| `date_assign` | now when it has assignees, else NULL | 02:34:08 |
| `date_last_stage_update` | now | 02:34:08 |
| `date_end` | now when the first stage is folded, else NULL | NULL |
| `duration_tracking` | `{"d": now, "s": <first stage>}` | `{"d": "2026-12-02 02:34:08", "s": 1}` |
| `access_token` | a new one when the project is `portal` / `invited_users` (as quick add) | new uuid |
| hours, `working_*`, `rating_last_value`, `progress`, `overtime` | 0 | 0 |
| `create_uid`, `write_uid` | the person closing | 2 |

Not copied: followers, messages, activities, attachments, personal stages, `date_end`,
`state`, dependencies (handled below).

**Its rows in other tables**:

- `project_task_user_rel`: each **active** assignee of the closed task, each in **their first
  personal stage** (not the closed task's personal stage): Marc 12, Mitchell 5. `create_*`
  NULL, `write_*` stamped (the quick add pattern, `asg::add_assignee`).
- `project_tags_project_task_rel`: the same tags (9).
- `project_role_project_task_rel`: the same roles (none in the demo; table not modelled yet:
  copy when the table exists, else note it in FEEDBACK as "roles not copied, none in use").
- `task_dependencies_rel` (only when the project allows dependencies, `allow_task_dependencies`):
  for every task the closed one **waits on** a row (new, blocker) — 246 → 241; and for every
  task **waiting on** the closed one, open or closed, a row (dependant, new) — (237, 238). The
  closed task's own rows stay. If a blocker or dependant is itself one of the copied tasks (a
  sub-task), the copy's id is used instead.
- followers (as any new task, quick-add-task.md): the person closing (no subtypes when he
  follows the project with none: 727), then the project's followers mapped
  (`cr::project_followers`: Marc Messages 728), then each assignee (Messages, already there for
  Marc); the customer (Joel, 730) is added by the Reception post, i.e. P03's processor
  (events.md).
- messages, in this order (ids from 238): "Task Created", `notification`, subtype 29,
  `<div><p>This new task has been created in the "Office Design" project.</p></div>` (5363; the
  same row as a form create, `m::created_in_project`); one assignment notice per assignee but
  the person closing (`user_notification`, subtype 2, "You have been assigned to the Task …",
  5364, with Marc's email notification 351 by his preference); then, after the closed task's
  tracking message, the first stage's template ("Reception of …", 5367, `auto_comment`, to
  Joel), which is an **event** in nodo (`stage_template`, events.md), never written in the
  action. No tracking message for the Waiting state of a copy (246 has none). No "Blocked By"
  message. No rating.
- `project_task_recurrence`: **Odoo also writes a duplicate recurrence row** (4 for 238, 6 for
  246; same four values, create stamps now) that no task points to: `copy_data` copies the
  recurrence, then the create values put the old `recurrence_id` back. An orphan nobody reads.
  Q-R1 below; recommended: don't write it.

**Sub-tasks**: every **active** sub-task of the closed task (open or closed; 236 was open) is
copied under the new occurrence with the same rules, recursively: `parent_id` = the new task,
`stage_id` = its project's first stage, `priority` "0", `state` In Progress, its own
`date_deadline` + the **parent's** delta (NULL stays NULL), `recurrence_id` its own (NULL),
`recurring_task` false (NULL → f), `display_in_project` false (same project as the parent),
`color` NULL → 0, assignees, tags, followers, Task Created, assignment notices and the stage
template event as a new task (239: followers 725, 726, 729; messages 5361, 5362, 5366). The
original sub-tasks are untouched (236 stays open under 235). Odoo creates the sub-task rows'
messages before the parent's; the order doesn't matter to anyone.

**Tasks waiting on the closed task** (237): Odoo first frees them, then the copied rows make
them wait on the new occurrence, all in one save, so the net is **no change**: 237 stayed
Waiting, was **not written** (write_date unchanged) and got **no message**. Only when no
occurrence is created (past "until", not the newest) are they freed as for any task
(move-task.md "Closing frees waiting tasks"): closing 238 moved 237 to In Progress with message
5384.

## Anti-patterns left behind

- The orphan `project_task_recurrence` row on every occurrence (Q-R1).
- Odoo sends the stage template's email inside the close; nodo emits `stage_template` events
  (events.md), so closing never waits on a mail server.

## Our design

### `table/task_recurrence.yaml` (new)

Over `project_task_recurrence`: `id`, `repeat_interval` (int), `repeat_unit` (string, enum
day/week/month/year), `repeat_type` (forever/until), `repeat_until` (date), stamps. Read only
for P01 (`deny: [insert, update, delete]` for the API; nodo writes none in P01 unless Q-R1 says
otherwise). P11 brings its form.

`table/task.yaml` gains `email_from`, `displayed_image_id`, `task_properties` (json) so the copy
carries them.

### `lib/task/recurrence.rhai` (new, pure)

- `delta_add(ts, interval, unit)` → the timestamp + delta with month/year day clipping.
- `should_repeat(task, rec, newest_id)` → bool: rules 1-4 above (`newest_id` read by the caller:
  the highest task id with that `recurrence_id`, archived included).
- `next_row(task, rec, first_stage, at)` → the new task's row map (the table above), `parent_id`
  given by the caller for sub-tasks; `state` left to the caller (Waiting or In Progress).
- `first_stage(project_stages)` → the project's first stage by `sequence`, `id` (`project_stage`
  joined to `task_stage`).

### The writer: `lib/task/create.rhai` `create_task(h, row, assignees, tag_ids, author, at)`

Move quick_add_task's steps 3-7 (insert, `date_assign`, followers: me then
`cr::project_followers`, `asg::add_assignee` per assignee, tags, `m::created_in_project` with its
followers' notices, one `m::assigned` notice per assignee but me, `st::stage_events` for the
first stage) into this one function; `quick_add_task` calls it, and so does the next occurrence.
Returns the new id. No copy of quick add's body.

### `lib/task/recurrence.rhai` `create_next(h, task, at)` (writes through handles)

1. `rec = task_recurrence.get(task.recurrence_id)`; newest = max id in the recurrence;
   `should_repeat` false → return ().
2. `create_task` for the copy (row from `next_row`, the active assignees, the same tags); then
   recursively each active sub-task (`parent_id` = the copy, deadline + the parent's delta).
3. When the project allows dependencies: insert the `task_dependency` rows (copy, blocker) for
   each blocker of the closed task and (dependant, copy) for each dependant, mapping copied
   sub-tasks to their copies; the same for each copied sub-task's own dependencies.
4. The copy's `state`: `04_waiting_normal` when the project allows dependencies and one of its
   blockers is open, else `01_in_progress` (patched before any message; no tracking message).
5. Returns the copy's id.

### `set_task_state` and `save_task`

Drop the refusal ("This task repeats: …"). After the closed task's patch and tracking message,
when the new state is closed and the old wasn't (or both closed: Odoo creates on every closed
write, rule 1), call `rc::create_next(...)`; **then** compute `st::dependants_after` (it must
see the new dependency rows, so tasks waiting on the closed one stay Waiting and get nothing),
and write the dependants as today. Return `#{ state, dependants, next_id }`; the web toast says
"Done. The next one is on <date or 'the board'>." and the board shows the new card in the first
column (navigate-to-new rule doesn't apply: the person closed a task, they didn't create one;
Q-R2).

## How it is checked

The four scenarios. After building: close a throwaway repeating task in nodo and compare its
copy, sub-task copy, rel rows and messages with 238/239 in Odoo, then open the copy in Odoo's
form (Recurrent toggle on, "2 Tasks in Recurrence" smart button, chatter "Task Created").

## Open questions

- **Q-R1 (the duplicate repeat row)**: Odoo writes a second, unused copy of the repeat settings
  (`project_task_recurrence`) each time it makes the next occurrence; nothing ever reads it.
  (a) don't write it (recommended: invisible in Odoo, no task points to it); (b) write it as
  Odoo does, for identical tables.
- **Q-R2 (what the person sees)**: after closing a repeating task in nodo, (a) a toast "Done.
  Next one created for Dec 24" with the new card appearing in the first column (recommended);
  (b) also open the new occurrence in the side panel.

# Moving a task to another stage (drag, Shift+arrow, the panel's stage bar)

Scenario: `tests/scenarios/project_board.yaml` `move-to-in-progress` and its what-ifs,
`reorder-in-column`, `panel-saves-stage`.

## What Vantage already does

- `atomic: true` on a `kind: script` action: the task row, the column's sequences, the tracking
  message, its notifications and the outbox rows land together or not at all.
- Row actions over the API; refusals with `fail("…")` reach the web whole.
- `table/task.yaml` hook `normalise` stamps `write_uid` / `write_date` on every task write.
- Nothing else is Vantage's: the writes are Odoo's rules, rebuilt in `lib/task/stage.rhai`.

## What Odoo does (`project/models/project_task.py`)

`write()` with `stage_id` (lines 1347-1457), observed on tasks 232 and 233 (2026-12-02):

| step | Odoo | source / row seen |
|---|---|---|
| guard | refuses a stage on a task without a project ("You can only set a personal stage on a private task.") | :1350 |
| `date_end` | now when the new stage is folded, else NULL | `update_date_end` :1495; 232 into Cancelled 01:13:42 set, back to New cleared |
| `date_last_stage_update` | now | :1354 |
| `duration_tracking` | whole minutes in the old stage added to its key, then `s` = new stage, `d` = now (`"%Y-%m-%d %H:%M:%S"`) | `mail_tracking_duration_mixin._compute_duration_tracking`; 232: `{"1": 0, "d": "…01:13:11", "s": 2}` |
| `state` | back to `01_in_progress` unless closed (`1_done`, `1_canceled`) or `04_waiting_normal`, when the write doesn't set `state` | :1456; 232 Changes Requested → In Progress at 01:15:26 |
| tracking | ONE message, `message_type` tracking, subtype **Stage Changed (30)** (stage wins over state, `_track_log_get_default_subtype`), lines in field order State (5) before Stage (6): `Changes Requested → <b>In Progress</b> <i>(State)</i><br>New → <b>In Progress</b> <i>(Stage)</i>`; parent = the newest message but user notifications (`b::post_parent`); `record_company_id` = the author's company (1); threaded `message_id`; `email_add_signature` true | messages 5334, 5336, 5337, 5338, 5341, 5344 |
| notifications | followers of the task subscribed to subtype 30 are notified (inbox or email by their preference); none here | none written for 232/233 |
| stage template | the new stage's `mail_template_id` (New → 28 "Reception of …") is posted **after** the tracking (subtype Note, `auto_comment`, to the customer; the customer becomes a follower) unless the task is a template | `_track_template_parameters` :1651; 5339 after 5338 |
| rating request | when the new stage has `rating_active` and `rating_status = 'stage'`, its `rating_template_id` is sent to the customer **before** the tracking message (a `rating_rating` row with a token, a Note `notification` message to the customer, `rating_last_value` 0), only if the task has a customer, the customer isn't the mover, and it isn't a template | :1436, `_send_task_rating_mail` :2192; rating 9 + message 5335 before 5336 |
| personal stages | untouched (`project_task_user_rel.stage_id` stays) | 233: Marc's row 237 stayed in Inbox 12 when moved to Cancelled |
| order | a drag-drop calls `web_resequence` on the target column: every card in the column, in board order, renumbered from the first sequence; each written (`sequence`, `write_uid`, `write_date`) | 232 dropped on top of In Progress: 232=0, 30=1, 32=2, 34=3, 33=4, 31=5, 39=6, 38=7, all stamped 01:13:11 |
| sub-tasks, project | no effect on sub-tasks or the project on a stage write | |

The form's stage bar (click, then Save) writes the same, without the resequence.

## Anti-patterns left behind

- Odoo sends the stage emails inside the save: a slow or failing mail server slows or fails the
  move. We write an **event** in the same transaction instead (events.md); the email is sent by
  a processor (P03), never in the move.
- Odoo writes every card of the column on each drop (the whole resequence), so a drop at the top
  of a long column rewrites all of it. We keep it (complement: Odoo's next resequence expects
  its own numbering), but only when the column order actually changes.

## Our design

### `lib/task/stage.rhai` (new; review #11's `lib/task/`)

Pure functions, as `lib/board.rhai`:

- `stage_change(task, old_stage, new_stage, at)` → `#{ patch, lines, state_changed }`:
  the task patch (`stage_id`, `date_last_stage_update`, `date_end`, `duration_tracking`,
  maybe `state: "01_in_progress"`) and the tracking lines `#{ seq: 5, label: "State", … }`,
  `#{ seq: 6, label: "Stage", old: <old stage label>, new: <new label> }`. Moves
  `cv::duration` and `cv::keeps_state` here from `lib/convert.rhai` (convert imports them).
- `stage_tracking(task_id, author, lines, parent_id, at)` → the message map: `m::tracking`
  with subtype 30, `record_company_id = author.company_id`, threaded `message_id`, signature
  (generalise `m::tracking` with an optional subtype instead of copying it).
- `stage_events(task, new_stage, author, msg_id, at)` → the outbox rows to insert
  (events.md): `stage_template` when `new_stage.mail_template_id` and the task isn't a
  template; `rating_request` when `rates` and `task.partner_id != ()` and
  `task.partner_id != author.partner_id`.
- `task_order(rows)` and `task_cmp(a, b)`: Odoo's project card order (`priority desc, sequence,
  state, date_deadline, id desc`); `b::resequence` is reused as is.

### `action/move_task.yaml` (new)

`kind: script`, `label: Move to stage`, `table: task`, `atomic: true`,
params `stage_id: int`, `after_id: int?`, `include_closed: bool?`.

1. `acc::require_task_write(t, session)` (new in `lib/task_access.rhai`): project users and
   managers only ("Only project users can change tasks"); the task must be readable (the row
   rule already says so for the bound row).
2. The stage is one of the task's project's (`project_stage` has `<project>:<stage>`), else
   "That stage isn't one of this project's". A personal stage id is refused by the same check.
3. Stage differs → `st::stage_change`, patch the task, insert the tracking message
   (`b::post_parent` over the task's messages), then notifications: inbox ones for
   inbox-preference internal followers of subtype 30 (`fl::subtype_recipients` +
   `nt::inbox`), and one `notify_email` outbox row for the email ones (Q-B2). Then
   `st::stage_events` rows.
4. Order: the target column's cards as the board shows them (project, stage, open unless
   `include_closed`, `display_in_project`), `st::task_order`, then `b::resequence(before, moved,
   after_id)` and patch each `sequence` (stamped by the hook). Same stage and same place: no
   write at all.
5. Returns `#{ stage_id, sequence, events: [<kinds>] }`; the web shows a toast when `events`
   isn't empty (Q-B6).

The exceptions on `task` and `task_user` (rule `throw`s) gain `move_task` as they list
`save_task` (until review #2 step 2 replaces the throws with API `deny:`).

### The panel's Save (`save_task` gains `stage_id`, `state`)

`save_task` calls the same `st::stage_change` and puts its lines into the one tracking message
of the save (Odoo's single message per write: Title 1, Priority 2, Assignees 3, State 5, Stage 6,
Deadline 7), posted with subtype 30 when the stage changed, the state's subtype when only the
state changed, else a note (as now). No resequence (Odoo's form doesn't). Same events.

## Closing frees waiting tasks (as Odoo, studied 2026-12-02 02:35-02:37)

The user's Q-B3. Odoo: `state` is a stored computed field depending on `depend_on_ids.state`
(`_compute_state` :398), recomputed on every task waiting on the one whose state changed;
mail.thread tracks computed fields (`_compute_field_value`), so each changed dependant gets its
own tracking message. Observed in Office Design (dependencies on) with 240 "blocker one", 241
"blocker two", 242 waiting on 240, 243 waiting on 240 and 241, 244 waiting on 240 but forced Done:

| action | the closed/reopened task | each dependant whose state changes | dependants that don't change |
|---|---|---|---|
| 240 → Done (02:36:15) | state, `date_last_stage_update`, stamps; tracking 5379 `In Progress → <b>Done</b> <i>(State)</i>`, subtype 35, under its newest message | 242 Waiting → In Progress: **only** `state` and `write_uid`/`write_date` (the closer, same instant); `date_last_stage_update` and `duration_tracking` **not** touched; ONE tracking message 5380 `<div>Waiting → <b>In Progress</b> <i>(State)</i>\n</div>`, `message_type` tracking, subtype **Task In Progress (31)**, author the closer (partner 3), `record_company_id` 1, `email_add_signature` true, parent = 242's newest message (5373, its Reception), posted after the closed task's | 243 (still waits on 241) and 244 (closed): no write, no message |
| 240 → In Progress (02:36:29) | tracking 5381 `Done → <b>In Progress</b>`, subtype 31, under 5379 | 242 In Progress → Waiting: `state` + write stamps only; message 5382 `<div>In Progress → <b>Waiting</b> <i>(State)</i>\n</div>`, subtype **Task Waiting (36)**, parent 5380 | 243, 244 untouched |

- No `mail_notification` rows for 5380/5382: nobody followed subtypes 31/36 on 242. Followers
  of those subtypes would be notified like any tracking message (`st::post_tracking` does).
- Only dependants in a project with `allow_task_dependencies` are recomputed; a closed dependant
  never changes; a dependant still waiting on another open task stays Waiting.
- Rule for an open dependant when a blocker reopens: any open state (In Progress, Changes
  Requested, Approved) → Waiting.
- Closing a **repeating** task whose next occurrence is created: the dependants wait on the new
  occurrence (Odoo copies the dependency rows), so the net is no change: no write, no message
  (237 in recurrence-next.md). Compute the dependants after creating the occurrence.

**The implementer's build matches this**: `set_task_state` / `save_task` patch only `state`
(the hook stamps `write_*`) and post one State line with the new state's subtype through
`st::post_tracking` (newest-message parent, followers told), after the closed task's message.
Scenario `close-frees-waiting` asserts it; it now also asserts the untouched
`date_last_stage_update` and the Waiting message's subtype 36.

## How it is checked

Scenario `move-to-in-progress` (+ 6 what-ifs), `reorder-in-column`, `panel-saves-stage`.
After building: one drag in nodo on a throwaway task in Office Design, compared row by row with
232's rows in Odoo (task, message, sequences), and the task opened in Odoo's form (stage bar,
chatter line "Stage changed").

# Mark as done and undo (the card's check circle)

Studied 2026-11-28 on to-do 137 "Analyst: plain quick add": done, then undone, rows diffed
after each click.

## What Vantage already does

- A row action over the API (`row_actions: [toggle_done]` on `todos`): exists.
- The write and its tracking message landing together: `atomic: true`; nothing to build.
- Who may toggle: the `todo` row rule (only assignees reach the row); nothing new.

## What the user sees

Bottom right of every card: a check-circle. Open to-do: outline, title "Mark as done". Done
(`state = '1_done'`): filled green, title "Mark as to-do". Clicking toggles it; the card stays
where it is (same column) and is drawn at 50 % opacity while done. With the "Open" filter on, a
done card stays visible until the next reload. On a phone the same button is bigger.

## What the original's code does

- `project_todo/static/src/components/todo_done_checkmark/todo_done_checkmark.js:TodoDoneCheckmark`
  - `onMounted`: `notDoneState = (state == '1_done') ? '01_in_progress' : state`.
  - `onDoneToggled`: `state != '1_done'` → write `'1_done'`; else write `notDoneState`.
  - **Where "the previous open state" lives: nowhere on the server.** It is a variable of the
    button in the browser, taken when the card was drawn. Undo in the same page gives back the
    state the card had when it was drawn; after a reload a done card always undoes to
    `01_in_progress`.
  - Only `'1_done'` counts as done. A cancelled to-do (`1_canceled`) shows the empty circle and a
    click marks it **done**; undo (same page) puts it back to `1_canceled`.
- `project/models/project_task.py:write`: `'state' in vals` → `date_last_stage_update = now`.
  `date_end` changes only with the project `stage_id` (`update_date_end`), never for a to-do.
  Leaving a blocked state for an open one forces `04_waiting_normal` only when task
  dependencies are on (never for to-dos).
- `project_task.py:_inverse_state`: recurrence only (to-dos have none).
- `project_task.py:_track_log_get_default_subtype`: the tracking message's subtype follows the
  new state: `1_done` → 35 "Task Done", `01_in_progress` → 31 "Task In Progress",
  `1_canceled` → 34, `03_approved` → 33, `02_changes_requested` → 32, `04_waiting_normal` → 36.
  Because these subtypes are not internal, Odoo posts the tracking with `message_post`
  (threaded, company set) rather than `_message_log`.
- `mail/data/mail_templates_chatter.xml:mail_tracking_template` + `mail/models/mail_thread.py:_message_compute_body_with_trackings`:
  the body format. `state` has `tracking=5`; its label is "State"; values are the selection
  labels ("In Progress", "Changes Requested", "Approved", "Cancelled", "Done", "Waiting").
- `mail_thread.py:_message_compute_parent_id`: `parent_id` = the newest message of the to-do
  that is a comment or email; if none, the newest message of any type except
  `user_notification` (by `date desc, id desc`).

## What the database shows

Mark done (08:19:32):

- `project_task`: `state '1_done'`, `date_last_stage_update '2026-11-28 08:19:32'` (seconds),
  `write_uid 2`, `write_date` now. `date_end` stays NULL; `duration_tracking` unchanged;
  `project_task_user_rel` unchanged (**the card stays in its column, it does not move to Done**).
- `mail_message` 5022:

  | column | value |
  |---|---|
  | message_type | 'tracking' |
  | subtype_id | 35 (Task Done) |
  | body | `<div>In Progress → <b>Done</b> <i>(State)</i>\n</div>` (exactly; `\n` is a newline; arrow U+2192) |
  | parent_id | 5015 (the "Task Created" message, the newest non-notice message) |
  | author_id, email_from, reply_to | 3, `"Mitchell Admin" <admin@example.com>` |
  | record_company_id | 1 |
  | message_id | `<…-openerp-137-project.task@host>` |
  | is_internal, subject, email_layout_xmlid | NULL |
  | email_add_signature | true |
  | date | now, seconds |

- No `mail_notification`, no `mail_mail` (followers follow "Messages" only).

Undo (08:19:55): `state '01_in_progress'`, `date_last_stage_update` now again; message 5023,
subtype 31, body `<div>Done → <b>In Progress</b> <i>(State)</i>\n</div>`, `parent_id` 5022.

## Anti-patterns

- **Undo depends on what the browser remembers**: the same click restores a different state
  before and after a reload. To-dos only ever use `01_in_progress`, `1_done` and (rarely)
  `1_canceled`, and nothing in To-do sets the other states, so we decide on the server:
  done → `01_in_progress`; anything else → `1_done`. The one visible difference: a cancelled
  to-do marked done and undone comes back In Progress, not Cancelled (Q4, answered 2026-11-28:
  undo always returns to `01_in_progress`).
- **Done and the "Done" column are unrelated.** Kept as Odoo does it (Q6, answered
  2026-11-28): ticking never moves the card, dragging to Done never ticks it.

## Our design

`toggle_done` (existing row action on `todo`, now `atomic: true`: the state change and its
tracking message must land together, or Odoo's chatter misses the change):

1. `old = row.state`; `next = if old == "1_done" { "01_in_progress" } else { "1_done" }`.
2. `todo` patch: `state`, `date_last_stage_update = now` (seconds); the hook stamps
   `write_uid`/`write_date`.
3. `lib/odoo_mail.rhai:post_tracking(task_id, me, "State", label(old), label(next), subtype)`
   → a `message` row as in the table above: `parent_id` per the rule above, subtype from the
   map above, body `<div>${escape(old_label)} → <b>${escape(new_label)}</b> <i>(State)</i>\n</div>`
   (when the old label is empty Odoo leaves it out: `<div> → <b>…`; not reachable here).
4. Return `#{ state: next }`.

The web card: filled check and 50 % opacity when `state == "1_done"`; opacity also for
`1_canceled` (empty check). Title "Mark as done" / "Mark as to-do". No change of column.

## How the rest is checked

- The card's look after a toggle: on the web screen.
- In Odoo: toggle a to-do of admin's in nodo-4, open it in the Odoo tab: chatter shows
  "In Progress → Done (State)" under "Task Created", same as Odoo's own.

## Scenario

`tests/scenarios/board.yaml`, scenario `toggle-done`: "Mitchell marks a to-do done",
"Mitchell undoes it"; what-if `cancelled-todo` (Q4: a cancelled to-do is marked done, then
undone to `01_in_progress`). That only assignees can toggle is an
access rule, checked with `access_test_run`, not a scenario.

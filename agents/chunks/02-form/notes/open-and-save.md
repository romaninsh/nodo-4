# Open and save the form

Studied 2026-11-28 on the Odoo demo as Mitchell Admin (uid 2, partner 3): created to-do 176
"Analyst2: form test" from /odoo/to-do/new, then changed title, assignees, tags and deadline
in one save, then priority, done and stage in another, removed and re-added myself, cleared the
deadline; to-do 177 from the board's quick add "Edit". Rows diffed after each save.

## What Vantage already does

- One transaction for the to-do, its link rows, followers and messages: a `kind: script`
  action with `atomic: true`; nothing to build.
- Who may save: the `todo` row rule plus the "I am an assignee" check in the body, as every
  chunk 01 action does; nothing new except one more rule exception per new action.
- Reading one to-do by id with its description: an API entity with `api: { list: false }`
  (`vantage-api`), so the board's `todos` collection doesn't carry every description.
- Audit columns: the `normalise` hooks of `todo` and `todo_user`.
- Live updates: `todo` already listens to `project_task`; an open form follows changes made in
  Odoo or by a co-assignee.

## What the user sees

- **Opening**: a click on a card, a list row's "View", Enter on a selected card (chunk 01 keys),
  or the URL /odoo/to-do/<id>. The breadcrumb says "To-dos / <title>". "New" (control panel)
  opens an empty form at /odoo/to-do/new: me as the only assignee, no stage highlighted (it
  lands in my first column, Inbox) and an empty title. The view gives the description the focus
  (`default_focus="1"`), but the new form showed the cursor in the title.
- **Pager** "3 / 15": the to-dos the board (or list) had loaded, in its order (columns left to
  right, cards top to bottom, under its filters). ‹ › move; the first/last wrap. Opening by URL
  gives "1 / 1".
- **Nothing is written while editing.** Every field, also the stars, the done check and the
  stage bar, only marks the form dirty; the cloud "Save manually" and × "Discard all changes"
  appear next to the breadcrumb. Odoo saves when the user clicks the cloud, presses Alt+S, or
  **leaves**: breadcrumb, pager, "New", another menu, closing the tab (beforeunload), and (seen)
  Enter in the deadline box. Discard reverts to the stored values. A new record with no title
  can't be saved: the title turns red, toast "Missing required fields" (seen), and leaving asks
  to discard.
- **⋮ menu**: Duplicate, Archive (Unarchive when archived), Delete, Version History, and "Convert
  to Task" for project users (chunk 09). No Share, no Print, no other apps' entries
  (`todo_form_cog_menu.js` returns none; `todo_form_controller.js:actionMenuItems` keeps only
  those keys).
- **Archived**: a red "Archived" ribbon; stars and check sit left under the title.
- **"Edit" in the quick add** (board): creates the to-do exactly as "Add" (keywords parsed: 177
  "Analyst2: edit from quick add #office !" became title without keywords, tag Office, priority
  1, `date_assign` NULL, Inbox, "Task Created") and then opens its form.

## What the original's code does

- `project_todo/static/src/views/todo_form/todo_form_controller.js:TodoFormController`: the
  menu filter and the Version History entry (`description` is the versioned field).
- `todo_form_control_panel.js`: the chatter toggle (localStorage `isChatterOpened`, forced on
  for small screens and when coming from the activity view). Chatter is chunk 03.
- `project/models/project_task.py:write` (one `write` per save with the changed fields only):
  - `user_ids` in vals: afterwards `_populate_missing_personal_stages` (new assignee rows get
    the user's first stage, creating the 7 defaults if they have none); `date_assign = now` only
    if the to-do had no assignee before; cleared if it has none after (unreachable: required);
  - `state` in vals: `date_last_stage_update = now`;
  - `_task_message_auto_subscribe_notify` for assignees added by this save, minus me;
  - `description` is moved into the same write (sudo detail, no effect for us);
  - `personal_stage_type_id` writes MY `project_task_user_rel.stage_id` (`stage-bar.md`).
- Followers for added assignees: `project_task.py:_message_auto_subscribe_followers` (default
  subtypes: here only 1 "Messages"). Removed assignees stay followers.
- Tracking (`mail/models/mail_track_mixin.py`, `mail_thread.py:_message_compute_body_with_trackings`,
  template `mail.mail_tracking_template`): tracked fields of a to-do and their sequence:
  `name` 1 "Title", `priority` 2 "Priority", `user_ids` 3 "Assignees", `state` 5 "State",
  `date_deadline` 7 "Deadline" (also `project_id` 4, `stage_id` 6, `allocated_hours` 8,
  `partner_id` 10, `parent_id` 20... not editable on the to-do form). **Not tracked**: tags,
  description, personal stage, active, sequence, colour.
- One save writes **one** tracking message holding every changed tracked field, one line each,
  in tracking-sequence order, lines joined by `<br>`. Its shape depends on whether `state`
  changed (`project_task.py:_track_log_get_default_subtype`):
  - state changed: posted (`message_post`): `subtype_id` = the state's subtype (35 Done,
    31 In Progress, 34 Cancelled...), `is_internal` NULL, `record_company_id` = my company,
    `email_add_signature` true, `message_id` `<…-openerp-<id>-project.task@host>`, `parent_id`
    per toggle_done's rule (newest comment/email, else newest message but assignment notices);
  - otherwise logged (`_message_log`): subtype 2 (Notes), `is_internal` true, no company, no
    parent, signature false, `message_id` `<…-openerp-message-notify@host>`.
- Value labels (`mail_track_mixin.py:_tracking_value_format`... lines 520-610): selections by
  label ("Low priority", "In Progress"), empty → `None`; datetimes "Dec 4, 2026, 10:00 AM
  (GMT+00:00)" in the author's tz, empty → `None`; many2many: display names joined `", "`,
  empty → `` (the old part is then left out: `<div>→ <b>…`). For assignees the old list is in
  `res_users` order (`name, login`, i.e. partner name); the new one is the old list minus the
  removed users, then the added users in the order they were added (the client sends one link
  command per pick; the cache appends).

## What the database shows

Create from the form (176, title + description, me as assignee, 10:26:03):
- `project_task` as a quick add (`create-side-effects.md`) except **`date_assign` = now**
  (the form sends `user_ids`), `description` = the editor's HTML, `html_field_history` NULL
  (the mixin drops it on create). `project_task_user_rel` (me, Inbox 5). Follower me (604, subtype
  1). "Task Created" (5111). No tracking message on create.

Save 1 (10:27:07: title, +Marc, +Office, +new tag Analyst2Tag, deadline Dec 4 10:00):
- `project_task`: `name`, `date_deadline '2026-12-04 10:00:00'`, `write_uid 2`, `write_date`;
  `date_assign` unchanged (it had an assignee).
- `project_task_user_rel` 151 (task 176, user 5, stage 12 = Marc's Inbox, `create_*` NULL,
  `write_uid 2`, `write_date` = the save time).
- `project_tags_project_task_rel` (176, 11), (176, 19).
- `project_tags` 19 `{"en_US": "Analyst2Tag"}`, colour 7: **created at 10:26:47, when picked,
  before the save** (Odoo's `name_create` RPC).
- `mail_followers` 605 (partner 6, subtype 1).
- `mail_message` 5112: the assignment notice to Marc (`user_notification`, exact shape as
  `create-side-effects.md`, clean title "Analyst2: form test renamed"); `mail_notification` 277
  type email (failed send) and `mail_mail` 266: ours writes an inbox notification and no mail
  (Q1).
- `mail_message` 5113, written after the notice:

  ```
  <div>Analyst2: form test → <b>Analyst2: form test renamed</b> <i>(Title)</i><br>Mitchell Admin → <b>Mitchell Admin, Marc Demo</b> <i>(Assignees)</i><br>None → <b>Dec 4, 2026, 10:00 AM (GMT+00:00)</b> <i>(Deadline)</i>
  </div>
  ```
  (`tracking`, subtype 2, internal, no parent, no company, signature false, message-notify id).

Save 2 (10:27:33: High priority, done, stage Today):
- `project_task`: `priority '2'`, `state '1_done'`, `date_last_stage_update '2026-11-28 10:27:33'`,
  `write_*`. My rel row 150: `stage_id 6`, `write_*`.
- `mail_message` 5114: `<div>Low priority → <b>High priority</b> <i>(Priority)</i><br>In Progress → <b>Done</b> <i>(State)</i>\n</div>`,
  **subtype 35**, `parent_id 5113`, `is_internal` NULL, `record_company_id 1`, signature true,
  `<…-openerp-176-project.task@…>`.

Save 3 (10:27:46: removed myself): rel 150 deleted; follower 604 stays; message 5115
`<div>Marc Demo, Mitchell Admin → <b>Marc Demo</b> <i>(Assignees)</i>\n</div>` (note).
`date_assign` unchanged. The form stays open (I still follow it) with no stage highlighted.

Save 4 (10:28:04: re-added myself): rel 152 (me, **Inbox 5**, not my old Today), message 5116
`Marc Demo → <b>Marc Demo, Mitchell Admin</b> (Assignees)`; no notice (never to myself).
(Odoo let me write as a follower only because admin is a project manager.)

Save 5 (10:29:35: deadline cleared, Analyst2Tag removed): `date_deadline` NULL; the tag link
deleted (the tag stays); message 5118 `<div>Dec 4, 2026, 10:00 AM (GMT+00:00) → <b>None</b> <i>(Deadline)</i>\n</div>`.

Description-only saves (10:26:16, 10:28:38): `description`, `html_field_history`, `write_*`;
no message (`description.md`).

## Anti-patterns

- **Stars, done and stage on the form wait for Save, while on the card they save at once.**
  Kept as Odoo (Q-F1, changed by the user 2026-11-28: forms save explicitly; a slip must not be
  saved by itself). Odoo's real anti-pattern is **saving silently on leaving**: ours never saves
  without Save; leaving with changes asks "Save changes?" (below). One save = one history line.
- **A tag created and left behind when the form is discarded** (Odoo creates it on pick). Ours
  creates new tags inside the save (Q-F3, answered 2026-11-28).
- **One save, one combined history line** is not an anti-pattern: we write the same, so Odoo's
  chatter looks identical.

## Our design

What changes for the implementer (names binding):

**API** (`api/todo.yaml`): new entity `todo_detail` (table key `todo_detail`, below),
`api: { list: false }`, columns `[name, description, revisions]`, `deny` writes, row action
`save_todo`. `todos` gets row action `save_todo` too (the form works from the board's record).
New project action `create_todo`. `tags` stays read only.

**Table** `todo_detail` (new key over `project_task`, same row rule and hooks as `todo` by
`!include` of its invariants or copied; reads only): `id`, `name`, `description`,
`html_field_history` (json, hidden), `revisions` (json `expr:` the history's metadata without
patches: `[{revision_id, create_date, create_uid, create_user_name}]`, via
`sql::expr("(SELECT coalesce(jsonb_agg(r - 'patch'), '[]') FROM jsonb_array_elements(html_field_history->'description') r)")`).
`todo` gets `html_field_history` (json) as a column too, for the actions.

**Shared rules** move into `lib/board.rhai` (pure; rows in, patches and lines out), so the
board's single-field actions and the form give the same rows:

| helper | returns |
|---|---|
| `apply_name(row, value)` (exists; split) | `()` / `#{ refuse }` / `#{ patch, line }` with line `#{ seq: 1, label: "Title", old, new }` |
| `apply_priority(row, value)` | the same, seq 2 |
| `apply_users(row_user_ids, new_ids, people)` | `#{ add: [...], remove: [...], line }`, seq 3, labels per the ordering rule above; refuses an empty list "A to-do needs at least one assignee" |
| `apply_state(row, done)` | `#{ patch: { state, date_last_stage_update }, line, subtype }`, seq 5 (Q4: undone → `01_in_progress`) |
| `apply_deadline(row, value, old_label, new_label)` | seq 7 |
| `tracking(task_id, author, lines, state_change, parent_id, at)` in `lib/odoo_mail.rhai` | ONE `message` row: lines sorted by `seq`, each `old → <b>new</b> <i>(Label)</i>` (old left out when ""), joined `<br>`, wrapped `<div>…\n</div>`; posted shape when `state_change` (subtype from the new state, parent, company, signature true, res message id), else the note shape |

The existing `priority_tracking`, `field_tracking` and `state_tracking` become one-line calls of
`tracking` (same output; chunk 01's scenarios must stay green).

**Action `save_todo`** (`kind: script`, `table: todo`, `atomic: true`: the to-do, its assignee
and tag links, new tags, followers, the notice and the tracking message are one save in Odoo;
half of it would leave Odoo's chatter or columns wrong). Params, all optional, only the changed
ones sent (a map entry with `()` is dropped):

| param | type | meaning |
|---|---|---|
| `name` | string | new title |
| `priority` | string | '0'..'3', exact (no star toggle on the form: the widget sends the value) |
| `done` | bool | true → `1_done`; false → `01_in_progress` (Q4) |
| `date_deadline` | string | ISO datetime; `""` clears |
| `user_ids` | array | the full new set of assignees (user ids) |
| `tag_ids` | array | the full new set of existing tag ids |
| `new_tags` | array | names typed with `Create "<name>"` (`assignees-and-tags.md`) |
| `stage_id` | int | my personal stage (`stage-bar.md`) |
| `description` | string | HTML (`description.md`) |

Body, in Odoo's order:
1. I must be an assignee (`fail("You are not on this to-do")`); a project task is refused by the
   existing hooks.
2. Validate everything first (title, priority, users exist and are internal and active, stage is
   mine, at least one assignee); any refusal fails the whole save, nothing written.
3. `todo` patch: name, priority, state + `date_last_stage_update`, deadline, description (+
   `html_field_history`); always written when anything changed, also for tags/assignees/stage
   only (binding rule: audit columns, live update). `date_assign = now` only if the to-do had no
   assignee (never true from the form; keep the rule).
4. Assignees: delete removed `todo_user` rows; insert added ones with `ensure_stages(user)`;
   `follow(partner)` for each added user (skipped when already following); removed users keep
   following.
5. Tags: create `new_tags` (case-insensitive match first, as quick_add), then insert/delete
   `todo_tag` links to match.
6. My stage: patch my `todo_user.stage_id` (no resequence).
7. Messages: one assignment notice per added user other than me (before the tracking message,
   as Odoo), then ONE tracking message when any tracked field changed.
8. Returns `#{ id, write_date }`.

**Action `create_todo`** (no `table:`, `atomic: true`, same reason): params `name` (required,
"Give the to-do a title"), `description`, `priority`, `done`, `date_deadline`, `user_ids` (default
`[me]`; me is always added, as Odoo's create does), `tag_ids`, `new_tags`, `stage_id` (default my
first column). Writes the quick add's row set (`create-side-effects.md`) with `date_assign = now`,
no keyword parsing, description sanitised, `html_field_history` NULL, followers (others then me),
"Task Created", one notice per co-assignee, **no tracking message**. Returns `#{ id }`. Shares
`quick_add`'s insert code through a new `lib/board.rhai:new_todo_row(...)` so both write the
same columns.

**Web** (`web/todo`, wireframes `mockups/form-panel.html` and `mockups/form-phone.html`, approved
2026-11-28; their "Saving… / autosave" annotations are replaced by the save rule below; a to-do opened by link that I can't read shows "This to-do isn't on your board. It may
have been deleted, or you are no longer assigned to it." with "Back to the board"):
routes `/todo/:id` and `/todo/new`, a component `TodoForm`. On a computer it is a wide side
panel over the right of the board, which stays visible and dimmed (Q-F5); on a phone it is a full
screen. The URL changes, so links and Back work, and `/todo/:id` opens the panel over the board
directly. Top bar: breadcrumb "To-dos / <title>", the ⋮ menu (Duplicate, Archive/Unarchive,
Delete, Version History; Convert to Task greyed as "later" until chunk 09), the pager "n / m"
over the board's current order, **Save** and **Discard** (enabled only while there are unsaved
changes, with an "Unsaved changes" mark; "Saving…" while the call runs, "Saved" after), and
close (×). Body in Odoo's order: stage bar
(unfolded steps + "More…"), title, stars, done check, Assignees, Tags, Deadline, description
editor; Archived ribbon.

Saving (Q-F1, changed by the user 2026-11-28): **explicit, no autosave.** Every field (title,
stars, done check, stage bar, assignees, tags, deadline, description) only changes the form;
nothing is sent until **Save** (button, Alt+S or Ctrl+S/Cmd+S), which sends ONE `save_todo`
with every changed field (one history line, as Odoo). **Discard** (Alt+J) puts the stored values
back. Closing the panel (×, Esc, a click on the board), the pager, "New", or a route change with
unsaved changes asks **"Save changes?"** with **Save** / **Discard** / **Keep editing**; it never
saves silently (`beforeunload` shows the browser's own leave warning). Save in that prompt
continues the move only if the save succeeds. A refused save keeps the user's values, shows
"Not saved: <the action's message>" next to Save and marks the field (an empty title: red,
"Give the to-do a title"). Removing myself is confirmed inline when I click × on my chip and
then written by Save like any other change. A new to-do (`/todo/new`) is created by
`create_todo` on Save; without a title Save is refused with "Give the to-do a title" (Q-F4), and
closing asks "Save changes?" as above (Discard drops the new to-do). Board and list one-click
actions (card stars, done, drag, quick add) still act at once. Keys: Alt+S / Ctrl+S save,
Alt+J discard, Esc close (with the prompt), Alt+N / Alt+P next / previous.

## How the rest is checked

- Opening, pager, ribbon, menu entries: on the web screen side by side with Odoo.
- Writes: `tests/scenarios/form.yaml` (below), then in the Odoo tab: a to-do saved in nodo-4
  shows the same single combined history line as Odoo's own save.
- Only assignees can save: `access_test_run` (extend `tests/access/board_actions.yaml` with
  `save_todo` and `create_todo` for Marc on Mitchell's to-do: refused).

## Scenario

`tests/scenarios/form.yaml`: `save-fields` (title + deadline in one save; one message),
`state-and-priority` (posted with subtype 35 and a parent), `create-from-form`; what-ifs
`empty-title`, `not-mine`, `nothing-changed`.

# "Add a To-Do" from anywhere (wizard mail.activity.todo.create)

Studied 2026-11-28 16:36-16:37 as Mitchell Admin on the board: ⌘K → "Add a To-Do", Summary
"Analyst4: wizard to-do", Due Date Dec 2, Note "First line of details & more" → to-do 205 with
activity 97. Screenshots `shots/05`-`07`.

## What Vantage already does

- The to-do, its assignee row, follower, "Task Created" and the activity in one transaction:
  `kind: script`, `atomic: true`.
- A to-do's rows on create: `lib/board.rhai:new_todo_row`, `first_stage`,
  `lib/odoo_mail.rhai:default_stages`, `created` (exist, used by `create_todo` and `quick_add`).
- The description's sanitising: the `todo_text` hook (chunk 02).
- A global shortcut and a dialog: web code (shadcn `Dialog`), no framework piece.

## What the user sees

- On any Odoo screen, the command palette lists **Add a To-Do** with its shortcut (shown as
  CONTROL + SHIFT + T on a Mac; Alt+Shift+T elsewhere: Odoo maps "alt" to Control on macOS),
  under the "activity" category next to "Activity", "Show My Activities", "Show All
  Activities". The shortcut is global.
- Dialog **Add a To-Do** (medium): **Summary** (required, red label, placeholder "Reminder
  to...", focused on open), **Due Date** (date picker, default today), **Assigned to** (me, read
  only, with my avatar), a bordered note editor "Add details about your to-do...", buttons **Add
  To-Do** (primary) and **Discard**.
- Add To-Do closes the dialog and shows a green toast "Your to-do has been successfully added to
  your pipeline." The board behind it does **not** refresh in Odoo (the new card appears only
  after a reload).
- The new to-do lands in my first column (Inbox) with the deadline "In 4 days" and the To-Do
  activity icon; its chatter shows Planned Activities "Due in 4 days: Analyst4: wizard to-do for
  Mitchell Admin" with no note (the note went into the description).

## What the original's code does

- `project_todo/static/src/core/web/activity_menu_patch.js`: `useCommand("Add a To-Do", …,
  {category: "activity", hotkey: "alt+shift+t", global: true})` → creates the transient record
  with `user_id` = me and opens it in a `FormViewDialog` titled "Add a To-Do".
- `project_todo/wizard/mail_activity_todo_create.py`: fields `summary` (Char, required in the
  view), `date_deadline` (Date, required, default `context_today`), `user_id` (required, read
  only, default me), `note` (Html). `create_todo_activity`:
  1. `project.task.create({name: summary, description: note, date_deadline: date, user_ids: [me]})`:
     a normal to-do create (assignee row in my first column, me as follower, "Task Created",
     `date_assign`); the date becomes midnight UTC on the task's datetime field;
  2. `mail.activity.create({res_model_id, res_id, summary, user_id: me, date_deadline,
     activity_type_id: _default_activity_type_for_model('project.task')})` (the first active type
     by sequence for any model or project.task: To-Do, 4); no note;
  3. returns the success notification.
- The name rule in `project_todo/models/project_task.py:create` (first line of the description,
  else "Untitled to-do") never fires here: `name` is always the summary, which the view
  requires.
- The wizard row itself (`mail_activity_todo_create`) is transient: Odoo writes and vacuums it;
  we write none.

## What the database shows

| table | row |
|---|---|
| project_task 205 | `name 'Analyst4: wizard to-do'`, `description <div data-oe-version="2.0">First line of details &amp; more</div>`, `date_deadline 2026-12-02 00:00:00`, `state 01_in_progress`, `priority 0`, `sequence 10`, `date_assign 16:37:18` (seconds), `company_id`/`project_id` NULL, `create_uid 2`, every default as `create_todo` writes it |
| project_task_user_rel 193 | task 205, user 2, stage 5 (my Inbox) |
| mail_followers 656 | partner 3, subtype 1 |
| mail_message 5214 | "Task Created": `notification`, subtype 29, `<div><p>This new task is not part of any project.</p></div>` |
| mail_activity 97 | `res_model_id 2146`, `res_id 205`, `activity_type_id 4`, `user_id 2`, `user_tz 'Europe/London'`, `summary 'Analyst4: wizard to-do'`, `date_deadline 2026-12-02`, `note` NULL, `automated` **NULL** (the wizard creates it directly, not through the dialog), `technical_usage 'none'`, `res_name` the title, `active true`, `create_uid`/`write_uid 2`, `create_date` = the task's |

No tracking message, no notification (I'm the only assignee and the activity is mine).

## Anti-patterns

- **A to-do tool that needs two entry points** (the board's quick add, and this wizard behind a
  shortcut nobody discovers). Ours: the same dialog behind a visible "Add a To-Do" button in the
  header menu (systray, `systray-group.md`) and the shortcut on every screen of nodo-4.
- **The board doesn't refresh** after Add To-Do. Ours: live updates show the card at once.
- **The assignee field is shown but can't be changed.** Ours: show "Assigned to me" as plain
  text, not a disabled picker (Q-A7: the assignee stays me).
- Not anti-patterns, kept: the words, the required summary, today as the default date, the
  toast.

## The title rule (left by chunk 02)

`lib/board.rhai:title_from_description(html)` exists and is tested (`form.yaml`). The wizard
doesn't need it: Summary stays required, as in Odoo (Q-A7, answered 2026-11-28). The rule stays
where chunk 02 built it; nothing new here.

## Our design

Action `create_todo_from_anywhere` (`kind: script`, no `table:`, `atomic: true`, label "Add a
To-Do"; a top-level API action):

| args | writes / refuses |
|---|---|
| `summary` (text, required), `date_deadline` (date text, default today in my time zone), `note_text` (plain text, the same simple box as activity notes, Q-A5) | refuses an empty summary: "Write what to do" (Q-A7). The description is `note_html(note_text)`, which for one line is exactly what Odoo's wizard stored on 205. Writes, like `create_todo` with me as the only assignee: the `todo` row (`new_todo_row(summary, "0", now)`, `date_assign` now, `date_deadline` = the date at 00:00:00 UTC), the description through `todo_text` when the note has text, my `todo_user` row in my first column (my default columns first when I have none), my `follower` (subtype 1), `created(...)`; then the `activity`: `res_model_id 2146`, `res_id`, `activity_type_id` = `default_type`, `summary`, `user_id` me, `user_tz` my `partner.tz`, `date_deadline`, `res_name` = the summary, `note` (), `automated` () (as Odoo leaves it), `technical_usage 'none'`. Returns `#{ id, activity_id, message: "Your to-do has been successfully added to your pipeline." }` |

It repeats `create_todo`'s me-only path instead of calling it, because an action can't call
another inside `atomic` and the to-do must not exist without its activity.

Web (wireframe `mockups/add-todo-dialog.html`): `AddTodoDialog`: Summary (focused), Due date
(today), "Assigned to me", the note (plain multi-line box), **Add To-Do** (Enter in Summary or Ctrl/Cmd+Enter) and
**Discard**; closing with text typed asks "Save / Discard / Keep editing" (binding rule). Opened
by the header menu's "Add a To-Do" and a global shortcut Alt+Shift+T (Ctrl+Shift+T on a Mac, as
Odoo), on the board, list, calendar, activity view and an open to-do. The success toast uses
Odoo's words, with "Open" to jump to the new to-do (ours).

## How the rest is checked

- Rows: `tests/scenarios/activities.yaml` scenario `add-a-todo`.
- In Odoo: add one from nodo-4, open it in the Odoo tab: the card in Inbox with the To-Do icon,
  the description, the deadline "Dec 2, 12:00 AM", the planned activity and "Task Created".

## Scenario

`tests/scenarios/activities.yaml`: scenario `add-a-todo` (step "Mitchell adds a to-do from
anywhere"); what-ifs `empty-summary`, `default-due-date`, `first-to-do-ever` (no columns yet:
the seven defaults are created first, the to-do goes in Inbox: `project_task.py:create` →
`_populate_missing_personal_stages`). All written.

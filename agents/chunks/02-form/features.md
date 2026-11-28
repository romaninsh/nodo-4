# 02 form: features

Odoo screen: http://localhost:8070/odoo/to-do/<id> (view
`project_todo/views/project_task_views.xml:project_task_view_todo_form`, `js_class="todo_form"`,
`static/src/views/todo_form/*`). New: http://localhost:8070/odoo/to-do/new. Studied 2026-11-28 on
to-dos 176 and 177 (see `notes/`).

## What the form shows (top to bottom)

- **Control panel**: "New" button; breadcrumb "To-dos / <title>"; ⋮ actions menu (Duplicate,
  Archive or Unarchive, Delete, Version History, Convert to Task); while dirty a "Save manually"
  (cloud) and "Discard all changes" (×) pair; right side: chatter toggle (forum icon, hotkey
  Alt+D, remembered in localStorage `isChatterOpened`; always on for phones), pager "3 / 15".
- **Status bar** (top right of the sheet): my personal stages, unfolded ones as steps (Inbox,
  Today, This Week, This Month, Later), folded ones (Done, Cancelled) under "..." (More...).
  The current one is highlighted; none when I am not an assignee.
- **Archived ribbon** "Archived" (red) when `active = false`.
- **Title** (h1, single line, placeholder "Task Title...", required: saving without one turns it
  red and toasts "Missing required fields").
- **Priority** 3 stars and the **done check** right of the title (left-aligned under it when
  archived).
- **Assignees** (`many2many_avatar_user`, required): avatar + name chips with ×; typing offers
  internal users, "Invite "<text>"" (user invitation, around the request), "Search more...".
- **Tags** (`many2many_tags`, colour chips, click a chip = colour picker (chunk 06), typing
  offers matches, `Create "<text>"`, "Search more..."; no "Create and edit").
- **Deadline** (date + time picker with week numbers, time box, eraser, Apply; red when past).
- **Description**: HTML editor, placeholder "Type Here...", takes focus on open, no resize,
  collaborative and whiteboard on in Odoo.
- **Chatter** panel (right, or below on narrow screens): chunk 03.

## Inventory

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Open a to-do's form from a card, a list row ("View") or a link | /odoo/to-do/<id> | todo_form_view.js | project_task | partly | (display) | gap: an open panel doesn't update live when someone else changes that to-do (Vantage, FEEDBACK.md); notes/open-and-save.md; side panel on a computer, full screen on a phone (Q-F5); mockups/form-panel.html, form-phone.html |
| Pager: previous / next through the to-dos the board or list loaded | pager "3 / 15" | web pager | | built | (display) | notes/open-and-save.md; leaving saves first |
| Edit the title (required) | h1 field | project_task.py:name tracking=1 | name, mail_message | built | form.yaml#save-fields | reuses `rename`'s rule (lib/board.rhai:apply_name) |
| Priority stars on the form | priority_switch | priority tracking=2 | priority, mail_message | built | form.yaml#save-fields | reuses lib/board.rhai:apply_priority; on the form it is saved with the rest, not at once |
| Done check on the form | todo_done_checkmark | state tracking=5 | state, date_last_stage_update, mail_message | built | form.yaml#save-fields | reuses toggle_done's rule (Q4); saved with the rest |
| Deadline (set, change, clear) | date-time picker | date_deadline tracking=7 | date_deadline, mail_message | built | form.yaml#save-fields | reuses lib/board.rhai:apply_deadline; cleared = "None" |
| One save = one tracking message with every changed tracked field | save | mail_track_mixin, mail_thread.py:_message_compute_body_with_trackings | mail_message | built | form.yaml#save-fields | notes/open-and-save.md: order Title, Priority, Assignees, State, Deadline; posted with the state subtype when the state changed, else a note |
| Save: Odoo manual (cloud) or on leaving; ours explicit Save, Discard, "Save changes?" on leaving | control panel | form controller | | built | (web) | notes/open-and-save.md; nothing is written on a field change, not even stars, done or stage; ours saves only on Save (Alt+S / Ctrl+S); closing, paging or New with changes asks Save / Discard / Keep editing (Q-F1 changed 2026-11-28). Built 2026-11-28: Save primary when there are changes, disabled when none; "Unsaved changes"; Esc, ×, the board, Alt+N/P, New, Duplicate ask; reload/close tab gets the browser's prompt; Remove me is a pending change sent by Save (no undo toast); a new to-do is created on Save, title required. Gap: the browser's Back button leaves without asking (changes dropped, never saved) |
| New to-do from the form ("New", or /odoo/to-do/new) | form | project_task.py:create, project_todo create | project_task + rel, followers, messages | built | form.yaml#create-from-form | notes/open-and-save.md; date_assign set, assignees notified |
| "Edit" in the board's quick add opens the form | quick create | quick create Edit | as quick add | built | (board.yaml#quick-add) | notes/open-and-save.md: it is quick_add (keywords parsed) then the form opens |
| Add an assignee | avatar field | project_task.py:write, _populate_missing_personal_stages, _message_auto_subscribe_followers, _task_message_auto_subscribe_notify | project_task_user_rel, mail_followers, mail_message, mail_notification | built | form.yaml#save-fields, #new-assignee-without-columns, #assign-portal-user | notes/assignees-and-tags.md; Q1/Q2 |
| Remove an assignee (also myself) | chip × | write | project_task_user_rel | built | form.yaml#save-fields, #remove-myself | notes/assignees-and-tags.md; follower stays; removing myself after an inline confirmation (Q-F2) |
| Assignees required (at least one) | required="1" | form view | | built | form.yaml#no-assignee | |
| Add / remove tags | tags field | m2m write | project_tags_project_task_rel | built | form.yaml#save-fields | not tracked: no message, but the to-do row is written |
| Create a tag from the field | `Create "<text>"` | project_tags name_create | project_tags | built | form.yaml#save-fields, #new-tag-exists | Odoo creates it at once (orphan if discarded); ours on save (Q-F3) |
| Tag colour on click | chip | on_tag_click edit_color | project_tags.color | not yet | | chunk 06 |
| Description: HTML editor, sanitised on save | editor | fields.Html sanitize (tools/mail.py:html_sanitize) | description | partly | form.yaml#description, description_guard.yaml | notes/description.md; html::sanitize; keeps all Odoo HTML (round-trip check, read-only fallback, server guard); gap: Odoo's font-size classes are kept but shown at normal size |
| Description versions kept on each change | (none) | html_editor/models/html_field_history_mixin.py:write | project_task.html_field_history (jsonb) | built | form.yaml#description | notes/description.md; reverse patches, max 300 |
| Version History dialog: list, view, compare, restore | ⋮ Version History | todo_form_controller.js:openHistoryDialog, HistoryDialog | html_field_history | built | form.yaml#restore-version | notes/description.md; "The To-do description lacks any past content..." when none |
| Title from the description's first line / "Untitled to-do" | (no form path: the title is required) | project_todo/models/project_task.py:create | name | built | form.yaml#title-from-description | notes/description.md; helper for chunk 04's "Add a To-Do" wizard; the form keeps the title required (Q-F4) |
| Personal stage bar: click a stage, "..." for folded ones | statusbar | personal_stage_type_id (related, not tracked) | project_task_user_rel.stage_id | built | form.yaml#stage-bar | notes/stage-bar.md; no resequence, no message |
| Archived ribbon; stars and check move left when archived | sheet | web_ribbon | active | built | (display) | notes/open-and-save.md |
| Archive / Unarchive from ⋮ | actions menu | action_archive | active | built (reuse) | board.yaml#archive-duplicate-delete | chunk 01 `archive`, `unarchive`: add to the form menu |
| Duplicate from ⋮ (opens the copy) | actions menu | copy | copies | built (reuse) | board.yaml#archive-duplicate-delete | chunk 01 `duplicate`; the form then opens the copy |
| Delete from ⋮ (then back to the board) | actions menu | unlink | cascades | built (reuse) | board.yaml#archive-duplicate-delete | chunk 01 `delete_todo`, Q10 wording |
| Convert to Task from ⋮ (project users only) | actions menu | todo_form_controller.js:actionMenuItems | | not yet | | chunk 09 |
| No Share, Print or other apps' actions in ⋮ | actions menu | todo_form_cog_menu.js (empties registry items) | | built | (display) | notes/open-and-save.md |
| Chatter toggle (remembered; always shown on phones) | forum button | todo_form_control_panel.js | | not yet | | toggle with chunk 03 (chatter itself is chunk 03) |
| Rename, set_deadline, toggle_done, set_priority as single-field actions | board/list | | | built (reuse) | board.yaml | chunk 01; their per-field rules move into lib/board.rhai and are shared with save_todo |
| Phone: one-column form, chatter below, big targets | form | (ours) | | built | (web) | ours, accepted in chunk 01; notes/open-and-save.md |
| Keyboard: Alt+S save, Alt+J discard, Esc back, Alt+N / Alt+P pager | form | Odoo hotkeys | | built | (web) | ours keeps Odoo's keys; notes/open-and-save.md |

Status counts: 31 rows: 28 built (24 in round 1 of chunk 02, 2026-11-28; 4 reused from chunk
01, now also in the form's ⋮ menu), 3 not yet (tag colour, chunk 06; convert to task, chunk 09;
chatter toggle, with chunk 03).

Built 2026-11-28 (implementer): backend `table/todo_detail.yaml`, `action/save_todo.yaml`,
`create_todo.yaml`, `description_version.yaml`, `lib/html_history.rhai`, shared rules in
`lib/board.rhai` / `lib/odoo_mail.rhai`; web `web/todo/src/components/TodoPanel.tsx` and
`components/form/*`, gallery at `/gallery`. Differences to know: the description editor
(Tiptap) writes `<p>` paragraphs, so the first edit of an Odoo description turns its `<div>`
lines into paragraphs (one larger version, still restorable in Odoo); "New" in the control
panel still opens the quick add (chunk 01), `/todo/new` opens the empty form; a description
changed elsewhere shows after reopening the form (FEEDBACK.md, "A record opened by id").

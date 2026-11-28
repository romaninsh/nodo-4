# Chunk 04: activities, features

Activities as Odoo 20 To-do uses them: `mail.activity` rows on to-dos (`res_model 'project.task'`,
`res_id` = the to-do), typed by `mail.activity.type`, scheduled from the chatter, the card and the
activity view, and the "Add a To-Do" wizard that creates a to-do **and** an activity in one go
(`project_todo/wizard/mail_activity_todo_create.py:create_todo_activity`). Studied 2026-11-28 as
Mitchell Admin on to-do 205 "Analyst4: wizard to-do" (created by the wizard), screenshots in
`shots/01` to `shots/20`.

Facts that shape every row below:
- Odoo 20 keeps a done activity: `active = false`, `date_done` = today, `feedback` stored
  (`mail_activity.py:_action_done` → `action_archive`). Cancel (Edit → Delete) deletes the row.
- There are no reminder emails or crons for activities in Odoo 20 (no `ir.cron` on
  `mail.activity`; only the autovacuum `_gc_delete_old_overdue_activities`, 3 years). The only
  message an activity sends is the "assigned to you" notice to another assignee
  (`mail_activity.py:action_notify`); by the binding rule it goes to Odoo's inbox, never email.
- No recurring activities. Chaining = `suggested_next_type_id` on the type (none set in this
  database) plus `delay_from 'previous_activity'`: "Done & Schedule Next" opens the dialog with
  the suggested type and a deadline counted from the done activity's deadline. There is no
  "Done & launch next" (no `chaining_type`/`triggered_next_type_id` in Odoo 20: the column
  doesn't exist).
- Activity plans exist only for `hr.employee`: no plan selector on to-dos.
- Types offered on a to-do: active, `res_model` NULL or `project.task`, by `sequence, id`:
  To-Do (4, icon `check`, 5 days), Email (1, `mail`, 0), Call (2, `phone`, 2 days, adds a Phone
  field), Meeting (3, `calendar_today`, opens a calendar-event picker), Document (5, `upload`,
  5 days, upload button). Exception (6) is archived.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Chatter "Activity" button opens the schedule dialog (Shift+A hotkey) | /odoo/to-do/205, chatter top bar | mail/static/src/core/web/activity_model_patch.js; wizard mail.activity.schedule | (none until saved) | built | | notes/schedule-edit-cancel.md; our button exists disabled (chunk 03) |
| Schedule dialog: type chips, Summary, Due date, Assigned to, Note; Save / Mark Done / Discard | dialog "Schedule Activity" | mail/wizard/mail_activity_schedule.py:_action_schedule_activities, mail_activity_schedule_views.xml | mail_activity | built | activities.yaml#activities | notes/schedule-edit-cancel.md; chips To-Do, Email, Call, Document; assignee = the to-do's assignees only (Q-A1); plain note box (Q-A5); mockups/schedule-activity-dialog.html |
| Type defaults: summary = type summary, due = today + delay, assignee = me (or type default user), note = type default note | dialog, change of type chip | mail_activity_schedule.py:_compute_summary/_compute_date_deadline/_compute_activity_user_id/_compute_note; mail_activity_type.py:_get_date_deadline | mail_activity_type | built | activities.yaml#activities | notes/schedule-edit-cancel.md |
| Call type: Phone number field | dialog, Call chip | mail_activity_schedule.py:_compute_phone (empty for to-dos: no phone on project.task) | mail_activity.phone | won't | | the user, Q-A3 (2026-11-28): Call is a plain activity; to-dos have no phone |
| Meeting type: "Pick a date and time" → calendar event | dialog, Meeting chip | calendar module (activity category meeting) | calendar_event | won't | activities.yaml#meeting-type | the user, Q-A2: no Meeting chip; the Calendar app is around the request |
| Document type: upload a file from the activity marks it done | chatter list, Document activity | activity.xml FileUploader, `_action_done(attachment_ids)` | ir_attachment, activity_attachment_rel | postponed | | files are postponed for now (the user's standing rule, agents/README.md); Document stays a plain activity (Q-A3) |
| Email type: "Send" (compose an email from a template) | chatter list / card popover envelope | activity_mail_template.js, activity_send_mail | mail_mail | won't | | the user, Q-A3: Email is a plain activity; inbox-only rule, no composer |
| Role field (assign to a role instead of a person) | dialog, Role | mail_activity.role_id, res.role | res_role (1 row) | won't | | the user, Q-A4: no Role field |
| Assignment notice to another assignee (inbox only) | (Odoo inbox of the assignee) | mail_activity.py:create/write → action_notify, template mail.message_activity_assigned | mail_message (user_notification), mail_message_res_partner_rel, mail_notification | built | activities.yaml#activities | notes/schedule-edit-cancel.md; Q1 of chunk 01: inbox, never mail_mail |
| Assignee becomes a follower of the to-do | | mail_activity.py:create → message_subscribe | mail_followers (+ subtype 1) | built | activities.yaml#activities | notes/schedule-edit-cancel.md; assignees only (Q-A1), so usually already a follower |
| Planned Activities list in the chatter: due label and colour, summary, "for <assignee>", info tooltip, note | chatter, "Planned Activities" | mail/static/src/core/web/activity.xml, activity.js | mail_activity | built | (display) | notes/schedule-edit-cancel.md; Done, Edit, Cancel per row; mockups/activity-list.html |
| Edit an activity (same dialog, plus Delete) | chatter Edit / popover pencil | mail_activity_views.xml:mail_activity_view_form_popup; mail_activity.py:write | mail_activity | built | activities.yaml#activities | notes/schedule-edit-cancel.md |
| Cancel (Delete) an activity, with Undo (ours) | Edit dialog "Delete" | ORM unlink | mail_activity row deleted | built | activities.yaml#activities | notes/schedule-edit-cancel.md; Q-A6: Cancel button on each activity, immediate, "Activity cancelled · Undo" (restore_activity) |
| Mark as done with feedback (popover: Write Feedback, Done, Done & Schedule Next, Discard) | chatter Done / popover check | mail_activity.py:action_feedback → _action_done | mail_activity (active false, date_done, feedback), mail_message (subtype 3) | built | activities.yaml#activities | notes/mark-done.md; new popover |
| The "done" message: type icon, summary, "(originally assigned to …)", note in italics, feedback lines | chatter message | mail/data/mail_templates_chatter.xml:message_activity_done | mail_message.body, mail_activity_type_id | built | activities.yaml#activities | notes/mark-done.md; our chatter must draw the `oi` icon span |
| Done & Schedule Next: suggested type, deadline from the previous deadline | popover button → dialog | mail_activity.py:action_feedback_schedule_next; mail_activity_type.py:_get_date_deadline | mail_activity_type.suggested_next_type_id, delay_from | built | activities.yaml#activities | notes/mark-done.md |
| "Mark Done" straight from the schedule dialog (create and done at once) | dialog Mark Done | mail_activity_schedule.py:action_schedule_activities_done | mail_activity (created archived), mail_message | built | activities.yaml#done-at-once | notes/mark-done.md |
| Card activity icon: type icon and state colour, tooltip | kanban card | activity_button.js | todo_activity (query table) | built (chunk 01) | (display) | chunk 01 card-details.md |
| Card activity popover: Overdue / Today / Planned sections with counts, items with mail, done (inline feedback), edit; "Schedule an activity" | click the card's icon | activity_list_popover.xml, activity_list_popover_item.xml | mail_activity | built | (display) | notes/schedule-edit-cancel.md; done / edit / cancel, no envelope (Q-A3); mockups/activity-popover.html |
| Column progress bar by activity state, click to filter | kanban column header | progress_bar_hook.js | todo_activity | built (chunk 01) | (display) | chunk 01 card-details.md |
| List view: optional "Activities" column | list, optional columns | widget list_activity | mail_activity | built | (display) | notes/activity-view.md |
| Activity view (4th view): to-do rows × type columns, coloured cells, per-type progress bar and filter, column chooser, empty cell → schedule with that type, "Schedule activity" footer with a to-do picker | /odoo/to-do?view_type=activity | mail/static/src/views/web/activity/*; mail_activity.py:get_activity_data | mail_activity, mail_activity_type | built | (display) | notes/activity-view.md; no Meeting column (Q-A2); mockups/activity-view.html |
| "Add a To-Do" wizard from anywhere: command palette and Alt+Shift+T (Ctrl+Shift+T on a Mac) | any page, ⌘K → "Add a To-Do" | project_todo/static/src/core/web/activity_menu_patch.js | | built | | notes/add-a-todo-wizard.md; ours: header button and the shortcut on every screen |
| The wizard creates a to-do AND a To-Do activity on it (Summary, Due Date, Assigned to = me, Note → description) | dialog "Add a To-Do" | mail_activity_todo_create.py:create_todo_activity | project_task, project_task_user_rel, mail_followers, mail_message, mail_activity | built | activities.yaml#add-a-todo | notes/add-a-todo-wizard.md; unchanged from Odoo (Q-A7); mockups/add-todo-dialog.html |
| Toast "Your to-do has been successfully added to your pipeline." | after Add To-Do | create_todo_activity return value | | built | activities.yaml#add-a-todo | notes/add-a-todo-wizard.md |
| Title from the description's first line / "Untitled to-do" | (no UI path: the wizard's Summary is required) | project_todo/models/project_task.py:create | project_task.name | built | form.yaml#title-from-description (chunk 02) | notes/add-a-todo-wizard.md; Summary stays required (Q-A7): nothing new to build |
| Activities menu in the header: To-Do group with "N Late / N Today / N Future", counter, links | systray clock | project_todo/models/res_users.py:_get_activity_groups; mail/models/res_users.py:_format_activity_group; activity_menu.xml | mail_activity | built | (display) | notes/systray-group.md; header badge (my late + today) and menu (Q-A8); mockups/activities-menu.html |
| Click the group / a count → list of my to-dos filtered "My Activities" + Late, Today or Future | systray | activity_menu.js:openActivityGroup; search filters activities_overdue/today/upcoming_all | | built | (display) | notes/systray-group.md |
| Live counts (activity created, done, rescheduled) | systray, card, bar | bus `mail.activity/updated` | | built | | notes/systray-group.md; ours: NOTIFY on mail_activity (already listened by todo_activity) |
| Deleting a to-do deletes its activities | | mail.thread unlink | mail_activity | built (chunk 01 delete_todo) | board.yaml | |
| Reminders / overdue emails for activities | | none in Odoo 20 | | won't apply | | nothing to build: Odoo sends none; the assignment notice is inbox-only |
| Recurring activities, "Done & launch next" | | none in Odoo 20 | | won't apply | | nothing to build (see facts above) |

32 rows: 22 `built` (2026-11-28, layers 1-5: tables, access, actions, the /gallery components and
the wiring; 108 scenario steps and 100 access cases green), 4 `won't` (the
user: phone box, Meeting, email composer, Role), 1 `postponed` (Document upload: files rule), 3
built in chunk 01, 2 that Odoo 20 doesn't have (listed so nothing is silently dropped; "won't apply" is not a user decision, it records that there is nothing to copy).

Around the request (not in this chunk; added to `chunks.md`): the command palette's "Activity"
(Ctrl+Shift+A, a personal activity with no record), "View all activities" and the other apps'
groups in the Activities menu, activity plans, activity types administration
(Settings → Activity Types).

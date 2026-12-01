# Chunks: nodo-4 (Odoo 20 To-do, complement on the same database)

Scope: the To-do app only (`addons/project_todo`) and the parts of `project` and `mail` it uses.
Sizes count what is left after Vantage's own pieces (session sign-in, binder admin pages, row
rules). Lines are estimates: backend = table/action/hook/api YAML and Rhai; frontend = the web
app (`web/<api>/`, React + shadcn/ui). Because this is a complement, every chunk that writes
rows also writes Odoo's side effects (followers, chatter messages, personal-stage rows), see
`agents/survey-notes.md`.

| # | chunk | status | features | depends on | size (screens / tables / lines) | PR |
|---|---|---|---|---|---|---|
| 01 | board: my to-dos by personal stage, list view, quick add, mark done (with sign-in and my default columns) | done | 32: all built or partly (gaps in features.md); side by side in shots/side-by-side-*.png | | 2 / 12 / 1,500 backend + 2,300 frontend | |
| 02 | to-do form: title, stage bar, priority, done, assignees, tags, deadline, description editor, archive/duplicate/delete, version history | done | 31: 26 built, 2 partly, 3 in later chunks (06, 09, 03); side by side in shots/ | 01 | 1 / 1 new (html history in project_task) / 600 + 1,400 | |
| 03 | chatter on a to-do: messages, notes, followers, attachments, tracked changes, toggle panel | done | 47: 33 built, 2 partly (link cards won't; Activity = 04), 4 postponed (upload, open/download/preview, zip, cover: files rule 2026-11-28), 8 won't; side by side in shots/ | 02 | 1 panel / 6 + 4 new (subtype, reaction, bookmark, message_attachment) / 1,000 + 1,500 | |
| 04 | activities: schedule/mark done on a to-do, card activity badge and column progress bar, activity view, "Add a To-Do" from anywhere (wizard + Alt+Shift+T), systray To-Do group | done | 32: 25 built (22 + 3 from 01), 4 won't, 1 postponed (files), 2 not in Odoo 20; 6 wireframes approved; UX review (6 better, 7 same, 1 worse → fixed); side by side in shots/ | 01, 03 | 4 (dialog, view, menu, add dialog) + 2 popovers / 1 new (activity_type) + 3 query tables (activity_cell, my_todo_activity, todo_activity exists) / 900 + 1,600 | |
| 05 | sharing with colleagues: assignees, @user in quick add, each assignee's own stage, assignment notice, follower visibility | done | 28: 25 built, 2 partly (avatar photos wait on files), 1 not yet (avatar card: around the request); Q-S1/Q-S2 answered; UX review (3 better, 3 same, 1 bug fixed) | 01, 03 | 0 (fields on 01/02) / 0 new / 500 + 400 | |
| 06 | tags: picker with recently-used first, #tag create in quick add, tag colours (click to recolour), own-tag edit rule | done | 31: built except 2 in chunks 08/09; Q-T1..T10 answered; My tags approved; 149 scenarios + 132 access green, also on server 1.16.6; UX review not run (the reviewer was stopped) | 01 | 1 dialog (My tags) / 0 new (expr columns on person and tag; session.lang) / 450 + 800 | #4 |
| 07 | my columns: add, rename, fold, reorder, delete (Odoo To-do has no move-or-archive wizard for personal columns: delete moves the cards to the previous column, Q-C4) | done | 23: 21 built, 2 won't (wizard, archive: Q-C4); wireframe approved; all tests green incl. 1.16.6; UX review not run | 01 | 2 dialogs / 0 new (name_local on personal_stage) / 300 + 500 | #5 |
| 08 | calendar: to-dos by deadline, day/week/month/year, quick create on a date, popover | reviewing | 29: 24 built (2 gaps in features.md), 3 reuse built actions, 1 won't (resize, Q-K6), 1 won't apply; Q-K1..K7 answered; 3 wireframes approved; 172 scenarios + 142 access green, also on 1.16.6; UX review not run | 01 | 1 (+ dialog, popover, phone day list) / 1 query table (unusual_day) / 60 + 1,300 (FullCalendar) | #6 |
| 09 | convert to a project task: dialog (project, assignees, tags), company set from project; the email service; the first task screen | building (email service PR, then "Convert to task" PR) | 29: 24 built, 3 partly, 1 won't (create project, Q-V4), 1 won't apply; Q-V1..V8 answered; 2 wireframes approved; convert_to_task writes what Odoo wrote for 224-226 (compared row by row on 227-229), save_task, /task/:id; scenarios green incl. convert_nodo.yaml (18 steps), strict CI exit 0; access green. Left for a follow-up PR: the task chatter for readers who aren't assignees (7 chatter read rules), Follow / follower and message editing on tasks | 02 | 1 dialog + 1 page (task) / 8 new (project, task, task_user, task_tag, sale_line, mail_template, email_out, action_log; mailer datasource) / 1,300 + 1,100 | |
| 10 | card colour and cover image: colour picker in card menu, set cover from an attached image | built (branch part-10-colour) | 22: 19 built (2 of them by earlier chunks: duplicate and conversion keep the colour), 3 postponed (cover image: files rule, 2026-11-28). Q-L1..L3 answered (left-edge line; line + picker on list rows; calendar dot); wireframe approved. set_color writes only color/write_uid/write_date as Odoo (nothing when unchanged); colour.yaml green incl. set-colour and 3 what-ifs (206 scenarios / 357 steps green, strict 1.16.6 exit 0); 187 access cases green; web 128 unit tests + tsc green; checked end to end on to-do 230 (board, list, key C, phone sheet, calendar month/week/year/phone, live between tabs). Odoo's own ⋮ tick not looked at (the agent may not sign in to Odoo) | 01, 03 (attachments, cover only) | 0 new screens (card menu grid, list row menu, phone sheet, calendar dot) / 0 new tables / 25 + 450 | |

Order: 01 board first (what the user asked to see), then 02 form, 03 chatter (complement needs
the chatter side effects early), 04 activities, 05 sharing, 06 tags, 07 columns, 08 calendar,
09 conversion, 10 colour/cover. 05-08 are independent of each other after 01.

What 01 folds in at Vantage's minimum (no spec round of its own):
- sign-in: `session:` over `res_users` (login, `password` in passlib `$pbkdf2-sha512$600000$...`
  format), only active internal users (`share = false`, `active = true`); stock sign-in screen.
- who I am: `res_users.partner_id` -> `res_partner.name` (avatar initials).
- my columns: on first need, create the seven default personal stages for me (Inbox, Today, This
  Week, This Month, Later, Done (folded), Cancelled (folded)) exactly as Odoo does.
- row rule: I see a to-do only if I am in its `project_task_user_rel` (to-dos: `project_id IS
  NULL`, `parent_id IS NULL`, `is_template = false`).

## Around the request

Not in any chunk; ask the user once, recommendation "leave it out":

- Onboarding "Welcome <name>!" to-do generated for each new internal user from the
  `project_todo.todo_user_onboarding` template (the three existing ones stay as data).
- Digest email tip "Create to-dos from anywhere".
- Outgoing email: sending the assignment / follower notification emails (Odoo's mail queue and
  cron). We can write the chatter rows; actually sending mail is the platform's job.
- Discuss / Messages systray, the inbox of notifications, chat windows.
- The global Activities systray for other apps (we only rebuild the To-Do group, chunk 04).
- From chunk 04's study: the command palette's "Activity" (a personal activity on no record),
  "View all activities", activity plans (only HR has them here), the Activity Types settings
  screen, calendar events from the Meeting type (Q-A2).
- Odoo shell: app switcher, command palette (beyond the Alt+Shift+T shortcut), company switcher
  ("My Company (San Francisco)"), user menu, preferences, language, time zone settings,
  password change, two-factor sign-in, API keys.
- User administration: creating users, groups (`base.group_user_regular`, project roles).
- PWA share target "share to To-Do" from the phone's share sheet.
- Collaborative real-time editing and the whiteboard in the description editor.
- Export to spreadsheet from the list's action menu; "Save search" favourites; custom filter
  builder and custom group-by over any field.
- The Project app itself (projects, project tasks, portal/customer sharing, ratings, timesheets,
  sales order links): only reached through chunk 09.
- Odoo's portal notification button rule (`_notify_get_recipients_groups`: no portal access
  button on to-do mails) matters only if we send emails.

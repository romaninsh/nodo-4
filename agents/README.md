# nodo-4: rebuild of Odoo (To-do first, then Project, CRM and the rest)

## Resume point
- Chunk 01 board: DONE 2026-11-28. Git repo initialised on `main` (local, nothing pushed) with
  README.md, NOTICE and ignores checked (secrets, data, refs, identities.yaml, managed skills out).
  NOT committed: the user's command guard allows a commit only as the project's final step, so
  commit everything then (one commit, or one per chunk if the user asks then). No attribution
  lines in commits (user's hook).
- Chunk 02 form: DONE 2026-11-28 (side panel, rich description keeping Odoo HTML, version
  history; later reworked to explicit Save at the user's request; perf in NOTES.md).
- Chunk 03 chatter: DONE 2026-11-28 (78 scenarios, 82 access cases; 2 review rounds; file
  upload/open wait for Vantage, three gaps in FEEDBACK.md).
- Chunk 04 activities: DONE 2026-11-28 (112 scenario steps, 100 access cases; 6 wireframes
  approved; 1 review round + verified fixes; double window query is Vantage's, in FEEDBACK.md).
- Chunk 05 sharing: DONE 2026-11-28 (123 scenarios, 122 access cases; followers read-only +
  chatter; list assignee editing; "New · shared by"; colleagues only).
- Chunk 06 tags: merged (PR #4). Chunk 07 my columns: merged (PR #5). UX reviews not run.
- Chunk 08 calendar: PR #6 open (branch part-08-calendar, base main), checks green.
- Current chunk: 09 convert, branch part-09-convert (from part-08-calendar: #6 not merged).
  Q-V1..V5 answered 2026-11-29 (see Decisions: scope is now all of Odoo; email via HTTP API).
- Project P01 (branch project-01-boards): built 2026-12-02 by the implementer, final round done
  (repeating tasks, architecture fixes, screen text, To-do notices by preference); not committed.
- Project P03 (branch project-03-emails): built 2026-12-02 by the implementer (Send pending
  emails, stage templates, ratings); not committed; architecture and UX reviews not run.
- Project P04 (branch project-04-my-tasks): built 2026-12-02 by the implementer (My Tasks, All
  Tasks, the shared pieces); not committed; architecture and UX reviews not run.
- Project P06 (branch project-06-project-edit): built 2026-12-02 by the implementer (create,
  edit with Settings, archive/unarchive/delete, convert's "+ New project…"); not committed;
  architecture and UX reviews not run.
- Project P07 (branch project-07-columns): built 2026-12-02 by the implementer (columns on a
  project board: add, rename, Edit with email and rating, move, delete / archive with Undo;
  managers only, project users fold); not committed; architecture and UX reviews not run.
- Next areas after To-do: Project, then CRM (Decisions, "Scope: all of Odoo").
- Known tool glitch (2026-11-29): `run_data_script` answers "no project is open yet" since 03:04
  while ui_tree and test_run work; read the DB with psql instead.

## Setup answers (2026-11-28)
- **Source**: Odoo 20.0, in `refs/odoo-source/odoo` (moved from `odoo-source/`, from the user's IT person).
  To-do is `addons/project_todo`, built on `addons/project` and `addons/mail`.
- **Running original**: http://localhost:8070, a demo copy (containers `odoo3-web`, `odoo3-db`).
- **Changes allowed**: anything may change (demo). Only through its UI, never by writing the database.
- **Replace or complement**: complement. Both keep running on one database; every row nodo-4
  writes must open correctly in Odoo, with its side effects (chatter, followers, activities) rebuilt.
- **Database**: the same database as Odoo: Postgres `odoo` on localhost:5435, `datasource/odoo.yaml`,
  URL in `SECRET_ODOO_URL`. Structure stays unchanged.
- **NOTIFY triggers for live updates**: allowed (statement-level NOTIFY triggers on the tables we show; no structure).
- **Odoo sign-in (2026-11-29)**: when the browser restarts, the user lets agents sign in to the
  local Odoo demo themselves as Mitchell Admin with Odoo's demo default login (never written in
  the repo). Tab 0 = Odoo, tab 1 = nodo-4 at the `nodo` API's URL from `api_status` (start `nodo`'s web dev
  container first if `web_dev_status` says stopped).
- **Browser tabs rule (learned 2026-11-28)**: never close a tab a sub-agent may still be using;
  closing one shifts the tab indices and the next navigation can land in the user's Odoo tab.
  Close extra tabs only when no sub-agent that uses the browser is running.
- **Browser**: Playwright MCP (visible Chrome). The Odoo tab (tab 0) is signed in by the user;
  never navigate it away from Odoo, never close it. Other pages open in new tabs.
- **UI library**: shadcn/ui (Tailwind + Radix), in `web/nodo/` (folder `web/todo/` until the 2026-12-02 rename).
- **Screens**: familiar, improved where it helps: Odoo's columns, cards, words and order, but
  fewer clicks to add and a real phone layout (2026-11-28).
- **Look**: close to Odoo's colours: its purple accent, its tag colour palette, star yellow;
  clean modern components (2026-11-28).
- **Checking rows in Odoo**: the user's Odoo tab is signed in as Mitchell Admin (uid 2). To-dos
  are private, so a to-do of another person gives Odoo's Access Error there; check our writes on
  admin's own to-dos, or with a second browser window signed in by the user as that person.
  Running Odoo's shell to read records was refused by the permission system; don't retry it.

## User docs
None. The team's complaints (2026-11-28):
- adding a to-do in Odoo takes too many clicks;
- it is slow on the phone.

## Test records
Records added or changed in the Odoo demo while studying features (and by our prototype):
- project.task 135 "Prototype quick add test" (demo, done), by the nodo-4 prototype
- project.task 136 "Call the plumber (nodo quick add)" (demo, This Week, priority 2), by the nodo-4 prototype
  (135 and 136 lack followers and the "Task Created" message; backfill once quick_add writes them, or archive)
- project.task 137 "Analyst: plain quick add" (admin; done/undone, priority, dragged, reordered, now in Done column, In Progress)
- project.task 138 "Analyst: keywords" (admin + Marc, Inbox, tags office + AnalystNewTag, priority !!)
- project.task 139 "Analyst: grammar check @Nobody" (admin + Joel Willis, a portal user)
- project.tags 18 "AnalystNewTag"
- project.task.type 34-40: Joel Willis's 7 default personal stages, created by Odoo
- sequences of project.task 68, 73, 139 changed by reorders
- project.task 140 "Order printer toner" (demo + admin, Office) by nodo-4 round 1 quick add; priority
  raised to High in Odoo's board by me to test live updates (works: nodo-4 showed it without reload)
- 135/136 backfilled by nodo-4's backfill_created: followers 561-562, messages 5026-5027
- Odoo DB: statement-level NOTIFY triggers `app_notify` + function `app_notify_change()` (tests/notify.sql),
  with the user's consent; no tables or columns
- round 2 analyst: 138 priority 2→1, 139 3→1 (multi-edit); 137 0→1 (drag while grouped by priority);
  sequences 139=10, 138=11, 137=12; 141 "Analyst: keywords (copy)" duplicated, archived, unarchived,
  activity 96, then deleted (both gone); 142 "Analyst: list add line renamed" (admin, Today, deadline
  Dec 5 09:00); messages 5032-5038, follower 567
- project.task 143 "Order printer toner (copy)": nodo-4 round 2 duplicate of 140 (demo); its deadline was set and
  cleared and its priority raised from the list and keys, so it has 3 tracking messages. Checked in Odoo: looks native
- UX review 2026-11-28: "UX: …" to-dos created in both apps (Odoo incl. id 149), all deleted again ✓
- INCIDENT 2026-11-28 09:52-10:10: a move_card bug (row rules lifted, column read took project
  tasks too) rewrote sequence/write_uid/write_date of 13 Odoo PROJECT tasks (12, 23, 31, 34, 46,
  47, 97, 99, 101, 111, 120, 122, 126); no messages written. Fixed in move_card/set_priority. With
  the user's approval, restored by one direct SQL update (agents/restore-2026-11-28.sql) to the
  values in the identical :8069 demo DB; read back and verified ✓. The only direct DB write we did.
- to-do 143 left in Marc's Today column by the implementer's profiling (was Inbox)
- chunk 02 analyst round 1 (2026-11-28): project.task 176 "Analyst2: form test renamed" (admin + Marc,
  created from the form; renamed, Marc and tags added, deadline set then cleared, High priority,
  done, stage Today, admin removed and re-added (now Inbox), description edited and version 1
  restored: html_field_history revisions 1-2); project.task 177 "Analyst2: edit from quick add"
  (admin, Inbox, Office, priority 1, via quick add "Edit"); project.tags 19 "Analyst2Tag" (created
  from the tags field, now on no to-do); rel rows 150 (deleted), 151, 152 (176) and 153 (177); followers 604, 605;
  messages 5111-5118 (5117 is 177's Task Created); mail_notification 277 and mail_mail 266 (Odoo's
  failed email to Marc)
- chunk 02 layers 1-3 (2026-11-28): to-do 140 renamed "Order printer toner (2 boxes)", tag Finance
  added, deadline Dec 4 10:00 UTC, by one save_todo (message 5119) — checked in Odoo ✓. To-do 176:
  description line added by nodo-4 (revision 3) — Odoo's Version History shows it and rebuilds the
  older versions correctly ✓
- chunk 02 UX review (2026-11-28): to-do 92 "Welcome Mitchell Admin!" lost its description
  formatting through our editor (bug), then was restored with Odoo's Version History. Now 2
  checklists and 46 styles, same as the pristine :8069 demo ✓. It also got two title messages
  from an accidental rename that was set back. UX3 to-dos 181-186 and tags UX3tag/UX3tagours
  deleted. Tag 20 "ImplTag" (from the implementer) remains.
- chunk 02 review round 2: UX4 to-dos 189-191 created and deleted (190/191 deleted in Odoo); 92 untouched ✓
- chunk 03 analyst round 1 (2026-11-28), all on project.task 195 "Analyst3: chatter test" (admin,
  Inbox, created from the form; open in tab 0): followers 632 (me, removed by Unfollow), 633
  (Marc, added with notify, subtypes 1/2/35, then removed), 634 (me, followed again); messages
  5175 Task Created, 5176 follower invite to Marc, 5177 message to followers with @Monica
  (deleted: body now only the edited span), 5178 note with @Monica (edited, pinned, bookmarked,
  👍 reaction 3), 5179 note with a file; mail_notification 286-291 (emails failed), mail_mail
  268-273, mail_link_preview 1 (its message link removed by the delete), mail_followers_edit 1;
  ir_attachment 1454 analyst3-shot.png (removed; its file cd/cd8d0af7… stays in the filestore
  until Odoo's GC) and 1455 analyst3-notes.txt (on note 5179). Test files in
  agents/chunks/03-chatter/shots/files/ (git-ignored)
- chunk 03 layers 1-3: on to-do 140 message 5183 (mentions Marc; inbox notification 292, no
  mail_mail) and log note 5184, by nodo-4; checked in Odoo ✓. tests/notify.sql re-run: triggers
  on 13 tables now (7 chatter tables added), still no tables or columns
- chunk 03 implementer (2026-11-28), all on to-do 140, written by nodo-4: message 5183 (Send message
  mentioning Marc, notification 292) and note 5184 over the API; from the web chatter message 5187
  (mentions Marc, pinned, 🙏 reaction 4 by Mitchell) and note 5188 "Perf check note from nodo-4";
  note 5206 and message 5207 posted and deleted by nodo-4 to test delete (Odoo shows "This message
  has been removed"; 5207 left inbox notification 300 to Marc)
- chunk 03 mark-as-read study (2026-11-28 13:12-13:16): res_users 2 notification preference
  email → inbox → email (back as it was); mail_notification 272 (message 5029 on to-do 140) read
  by opening it, now `is_read true` (was unread; can't be set back in the UI as Mitchell);
  message 5194 "Analyst3: self-mention @Mitchell Admin" (note on to-do 195, no notification)
- chunk 03 UX review: to-do 202 "UX5: chatter" (Odoo) and copy 203 (ours) created and deleted ✓
- chunk 03 inbox-notification check (2026-11-28 13:47-13:49): res_users 5 (Marc) preference
  email → inbox → email (back); Marc follower 650 on to-do 195 added and removed; message 5208
  "Analyst3: inbox check for Marc" (Send message on 195) with notifications 301 (Marc, inbox)
  and 302 (Monica, email, failed) and mail_mail 277. NOTE: the browser's tab 1 (nodo-4) was
  navigated to an Odoo page by mistake (users/5) and could not be set back (permission refused);
  the coordinator should reopen nodo-4 there
- chunk 04 analyst round 1 (2026-11-28 16:35-16:43), all through Odoo's UI as Mitchell:
  project.task 205 "Analyst4: wizard to-do" (Add a To-Do wizard; admin, Inbox, deadline Dec 2
  00:00; user_rel 193, follower 656 me, message 5214 Task Created); mail_activity 97 (wizard's
  To-Do, deleted via Edit → Delete), 98 (Call "Analyst4: call the plumber" for Marc, edited to me
  / Nov 27, done with feedback), 99 ("Analyst4: next step", done), 100 ("Analyst4: email Marc
  done at once", done at once, mine), 101 ("Analyst4: Marc's to-do done by me", Marc's, done at
  once); 98-101 stay archived (active false). Marc follows 205 (follower 657, subtype 1).
  Messages 5215 (assigned-to-you notice to Marc), 5216-5219 (done messages); mail_notification
  306 and mail_mail 280 (Odoo's failed email to Marc). No settings changed. Multi-line note
  check 17:13: mail_activity 105 "Analyst4: three-line note" (mine, To-Do, done), message 5222. Screenshots in
  agents/chunks/04-activities/shots/ (git-ignored)
- chunk 04 layers 1-3: on to-do 140, activity 102 (Call for Marc, due 2026-11-29; notice message
  5220, inbox notification 307) and activity 103 (done with feedback; message 5221) by nodo-4;
  throwaway activity 104 created and deleted. Checked in Odoo ✓
- chunk 04 web: to-do 206 "nodo-4: Add a To-Do check" via Add a To-Do (activity 106, message 5223,
  follower 658); analyst's activity 105 + message 5222 (multi-line note check)
- chunk 04 UX review: to-do 207 "UX7: activities", "UX7: odoo wizard" (Odoo) and "UX7: ours wizard"
  (ours) created and deleted with their activities ✓
- chunk 05 analyst round 1 (2026-11-28 18:05-18:11), through Odoo's UI as Mitchell:
  project.task 210 "Analyst5: shared from This Week" (quick add in This Week with @Marc; then
  Mitchell removed himself on the form, still follows; then as follower set priority 1): rel
  (210, 5, 12), followers 663 (Marc) and 664 (me), messages 5238/5240 (two assign notices),
  5239 Task Created, 5241 Assignees tracking, 5242 priority tracking; mail_notification for
  5238/5240 (Marc, email). project.task 211 "Analyst5: multi-edit one" and 212 "Analyst5:
  multi-edit two" (quick add, Inbox; then list multi-edit added Marc to both): rel rows in
  Mitchell 5 and Marc 12, followers 665-668, messages 5243-5248, mail_notification 314/315
  (plus Odoo's failed mail_mail rows). res_users 2 notification preference email → inbox → email
  (back, checked). The list's Assignees optional column was switched on in Odoo (a browser
  setting, left on). tests/fixtures/chatter.json: to-do 196, todo_user 703, follower 651 added
  for sharing.yaml (chatter.yaml and chatter_inbox.yaml still green)
- chunk 05 implementer (2026-11-28), by nodo-4: to-do 213 "nodo-4 access: Marc follows only"
  (create_todo as Mitchell with Marc, then multi_edit removed Marc; KEEP: tests/access use it):
  followers 669 (Marc) and 670, messages 5249 Task Created, 5250 notice to Marc, 5251 tracking,
  5252 note by Marc as a follower (web). To-do 214 "nodo-4 sharing: new for Marc" (Mitchell +
  Marc; Marc's notice 5254 read by opening it; Marc removed Mitchell from the list cell, 5255,
  then added him back, notice 5256 / notification 318, unread: Mitchell's board shows "New ·
  shared by Marc Demo" on it). Fixtures: board.json and form.json got is_regular per person;
  chatter.json got todo_detail rows 195, 95, 196
- chunk 05: to-dos 213 (Marc follows only; used by access tests, keep) and 214 (shared by Marc,
  opened by the reviewer) by nodo-4; UX8 to-dos created and deleted in both apps ✓. Odoo's list
  view has its optional Assignees column switched on (by the analyst)
- chunk 06 analyst (earlier, stopped attempt, 2026-11-28 19:02): project.task 219 "Analyst6: tag
  colours" (admin, Inbox, created from the form; Task Created message) and project.tags 23
  "Analyst6Tag" (on 219, set to colour 0 with Hide in Kanban; left so the hidden-tag case stays
  visible); tags 21-22 were created and are gone
- chunk 06 analyst round 1 (2026-11-29 01:35-01:41), through Odoo's UI as Mitchell: tag 18
  AnalystNewTag colour 8 → 10 → 8 from to-do 138's form (now 8, write_date 2026-11-29; the form's
  Discard used after each); list multi-edit on to-dos 138 + 211: Home (14) added to both, then
  removed from both (links back as before; both to-dos' write_uid 2 / write_date changed; no
  messages). The list's optional Tags column switched on and off again (as it was)
- chunk 07 analyst round 1 (2026-11-29 02:40-02:45), through Odoo's UI as Mitchell: Inbox (5)
  folded from the menu (view only, nothing written); project.task.type 41 "Analyst7: Waiting"
  added, renamed "Analyst7: Waiting on others" with Fold by Default, dragged before Later,
  then deleted (gone ✓); the add and the drag renumbered Mitchell's stages 5-11 (1..7 → 0..6),
  put back to 1..7 with the Edit dialog's Sequence in debug mode ✓ (5-11 now write_uid 2,
  write_date 2026-11-29; was OdooBot 2026-11-28). project.task 220 "Analyst7: card in a column
  to delete" (quick add in 41; rel 221 moved 41 → 8 by the delete; message 5282 Task Created),
  then deleted in Odoo (task, message and follower gone ✓). Tab 0 back on /odoo/to-do without debug
- chunk 07 implementer (2026-11-29 ~03:11), by nodo-4 in its own browser tab as Mitchell: a
  project.task.type "Impl7 Waiting" added (last), renamed "Impl7 On hold", Move left then Move
  right (Cancelled 11 rewritten with its own sequence back, write_date now), then deleted (empty,
  gone). Inbox folded and unfolded in the browser only (nothing written)
- chunk 08 analyst round 1 (2026-11-29 03:19-03:26), through Odoo's calendar as Mitchell:
  project.task 221 "Analyst8: month quick create #AnalystNewTag" (month quick create on Dec 1 →
  19:00; user_rel 222 Inbox, follower 683, message 5283; dragged twice in month: 5286, 5287;
  popover star priority 0 → 1: 5288) and 222 "Analyst8: week slot" (week slot 16:15, user_rel
  223, message 5284; dragged to 11:00: 5285). Both deleted from the popover's Delete: task,
  rel, follower and message rows all gone ✓. The browser viewport went 390×844 and back to
  1294×901; tab 0 left on /odoo/to-do (kanban). Calendar scale left on Month
- chunk 08 implementer (2026-11-29 ~03:58-03:59), by nodo-4 in its own isolated browser tab as
  Mitchell: project.task 223 "Impl8: calendar check #Home !" (calendar quick create on Dec 8 →
  19:00, tag Home 14, priority 1, Inbox; message 5290), month-dragged to Dec 9 19:00 (5291),
  edited with OK (title, High, done: 5292), week-dragged to Dec 9 10:45, then deleted from the
  edit form: task, messages and follower gone ✓
- side rows: mail_message 5015-5025, mail_followers 556-560, mail_notification 268-271, mail_mail 259-262 (failed sends, no SMTP)
- chunk 09 analyst (2026-11-29 04:13-04:18), through Odoo's UI as Mitchell, left as project tasks for
  the user to look at while answering Q-V1..V5: 224 "Analyst9: convert to Office Design" (rel 225-226,
  tag rel 224/9, followers 686-688, messages 5294-5297, notifications 326-327, mail_mail 292-293);
  225 "Analyst9: convert done to Internal" → AGR - S00035 (sale_line 71, order 35; rel 227, followers
  689-691, messages 5298-5301, notification 328, mail_mail 294); 226 "Analyst9: convert to R&D, no
  customer" (rel 228-229, followers 692-693, messages 5302-5305, notification 329, mail_mail 295)
- chunk 09 implementer, email service (2026-11-29 05:15-05:24), by nodo-4's Send again in its own
  isolated tab as Mitchell, all on the analyst's test to-do 195 "Analyst3: chatter test" (no
  fresh email row could be made: nodo-4 writes no email notifications before the conversion, and
  run_data_script had its "no project is open yet" glitch). Odoo's own failed emails taken over
  and sent to Mailpit: message 5208 → Monica (notification 302 now `sent`, mail_mail 277
  removed); 5179 → Marc (291: first failed with Mailpit stopped, "gave up after 180s", then
  `sent`; mail_mail 273 removed); 5178 → Marc and Monica (289, 290 `sent`; mail_mail 271, 272
  removed). Odoo now shows green envelopes on those three. Audit rows in data/sessions.db
  `action_log`. Mailpit (container `nodo-mailpit`) holds the caught emails in memory only.
  Secrets SECRET_MAILER_URL / SECRET_MAILER_TOKEN set in `.env` (local) by the user's secure card
- PR pictures for the email service (2026-11-29 05:29-05:31): on to-do 195, message 5306 "Please
  order the screws @Marc Demo" posted through Odoo's UI as Mitchell; Odoo's send failed
  (notifications 330 Marc, 331 Monica, `exception`, mail_mail 296-297); then nodo-4's Send again
  sent both to Mailpit (330, 331 now `sent`, mail_mail removed)
- chunk 09 task chatter follow-up (2026-11-29), as Marc on task 227 (he follows, isn't assigned):
  follower 697 removed by nodo-4's Unfollow; 702 written by nodo-4's Follow, removed by Odoo's
  Unfollow; 703 written by Odoo's Follow (stays); message 5321 "Impl9b: note by Marc, a follower
  (edited)" posted, edited, pinned and unpinned from nodo-4. Odoo's Discuss welcome 5322 on
  channel 14 appeared when Marc signed in to Odoo
- chunk 09 implementer, conversion (2026-11-29 06:01-06:05), by nodo-4 as Mitchell (to-dos
  created with create_todo, then converted in nodo-4's web dialog in an isolated tab; now project
  tasks, kept as nodo-4's reference conversions beside the analyst's 224-226):
  227 "Impl9: convert to Office Design" (tag Design; rel 230; followers 694, 697 Marc, 698 Joel;
  messages 5307 Task Created, 5310 tracking, 5311 Reception (email sent to Mailpit, notification
  332), 5319 a log note posted from the task screen); 228 "Impl9: convert to AGR billable (edited
  on task screen)" (marked done and saved first, then AGR - S00035: sale line 71, order 35; then
  title and priority (Urgent) changed on the task screen; rel 231; followers 695, 699 Joel (no
  subtypes), 700 Acme; messages 5308, 5312 done, 5313 tracking, 5314 Reception (sent,
  notification 333), 5315 the task screen's tracking note); 229 "Impl9: convert to R&D, no
  customer" (Marc added in the dialog: rel 233 in his Inbox 12, follower 701, notice 5316 with inbox
  notification 334; rel 232; follower 696; messages 5309, 5317 tracking, 5318 "Dear customer").
  No mail_mail rows. Mailpit holds the two Reception emails (memory only). Opened in Odoo
  (isolated context, admin): 227 shows as 224 does

- chunk 10 analyst (2026-11-29 15:09-15:12), through Odoo's UI as Mitchell in an isolated tab:
  project.task 230 "Analyst10: card colour" (quick add in Inbox; Task Created message 5323 and
  user_rel 234 in Inbox (5), follower 704); colour Teal (7) → No color (0) → No color again → Raspberry (9);
  only `color`, write_uid, write_date changed, no messages. Kept (Raspberry) for Q-L1..L3.
  Viewport went 390×844 and back to 1294×901 in that tab only
- chunk 10 implementer (2026-12-01), by nodo-4's set_color as Mitchell on 230: Teal → Raspberry →
  Raspberry (nothing written) → Green → Raspberry → Violet → Raspberry; ends Raspberry (9),
  write_date 2026-12-01 23:03. Deadline Dec 4 2026 09:00 UTC set from the list for the calendar dot
  (tracking message 5327)
- architecture batch C check (2026-12-02): to-do 231 "ArchC: quick add check" (Mitchell + Marc,
  Inbox) by nodo-4's quick add after the writer refactor; rows match the earlier pattern (rel rows
  2:5 and 5:12, followers 3 and 6, Task Created + Marc's assigned notice, one inbox notification)
- P01 analyst (2026-12-02 01:12-01:18), through Odoo's UI as Mitchell in an isolated tab
  (closed after): project.task 232 "AnalystP01: stage moves" (Office Design, quick add in New,
  no assignee; followers 709-711; dragged New → In Progress → Done → Cancelled, then form New →
  Changes Requested on the card → form In Progress; messages 5332-5341; rating_rating 9 (Joel,
  unanswered); mail_notification 341-343 and mail_mail 303-305, Odoo's failed emails to Joel);
  233 "AnalystP01: quick add for Marc" (quick add in In Progress with Marc; rel 237 in his
  Inbox 12; followers 712-713; messages 5342-5344; notification 344, mail_mail 306; then form
  → Cancelled). The drop resequenced In Progress (tasks 30, 31, 32, 33, 34, 38, 39 got new
  `sequence` and write stamps, 01:13:11) and Done (26, 27, 28, 29, 44, 01:13:26). Project 15
  ACME starred and unstarred (rel row added and removed; its write_uid now 2, write_date
  2026-12-02 01:18:01, was OdooBot 2026-11-28). Both tasks left in place for the user to look
  at with Q-B1..B8. Screenshots in agents/chunks/P01-boards/shots/ (git-ignored)
- P01 implementer (2026-12-02 02:23-02:24), by nodo's web in its own isolated tab as Mitchell:
  project.task 234 "ImplP01: stage moves" (quick add in Office Design's New: follower 714 me
  without subtypes, 715 Marc Messages, Task Created 5345; then dragged New → In Progress → Done
  → Cancelled → New (messages 5346-5349), state Changes Requested from the card (5350), then
  the side panel's stage bar In Progress + Save (5351, state reset as Odoo's 5341)). Left in
  Office Design's In Progress. The first drag resequenced In Progress (30, 32, 232, 34, 33, 31,
  39, 38, 234 → 0..8, write stamps 02:23:22-23); the drops on Done and New rewrote those columns'
  sequences too. nodo's own SQLite `outbox` rows 1-3 (stage_template on create, rating_request
  on Done, stage_template on New), all `pending`. No email sent, no mail_mail.
- P01 analyst, recurrence and dependencies (2026-12-02 02:32-02:38), through Odoo's form as
  Mitchell in an isolated tab (closed after), all in Office Design: project.task 235
  "AnalystP01R: weekly report" (High, Mitchell + Marc, tag Design, deadline Dec 10 09:00, repeat
  every 2 weeks until Dec 31 = project_task_recurrence 3, description, sub-task 236
  "AnalystP01R: sub-step"; moved to In Progress, then Done) → Odoo created 238 (Dec 24, Done
  later) with sub-task 239 and spare recurrence row 4; 237 "AnalystP01R: waits on report"
  (blocked by 235, then also 238; now In Progress); 240 "AnalystP01D: blocker one" (Done, then
  back to In Progress), 241 "AnalystP01D: blocker two" (open), 242 "AnalystP01D: waits on one"
  (Waiting), 243 "AnalystP01D: waits on both" (Waiting), 244 "AnalystP01D: done, waited on one"
  (forced Done); 245 "AnalystP01R: repeats, blocked" (every week forever = recurrence 5, blocked
  by 241, forced Done) → 246 (Waiting) and spare recurrence 6. Dependency rows (237,235),
  (237,238), (242,240), (243,240), (243,241), (244,240), (245,241), (246,241); user_rel
  238-245; followers 716-751; messages 5352-5389; mail_notification 345-360 and mail_mail
  307-322 (Odoo's failed emails to Marc and Joel, no SMTP). All left in place for the user to
  look at with Q-R1/Q-R2
- P01 implementer: tests/notify.sql re-run on odoo3-db (consent of 2026-11-28): NOTIFY triggers
  added on project_task_type_rel, project_project, project_favorite_user_rel, project_update,
  project_milestone (20 tables now); still no tables or columns

- P01 implementer, final round (2026-12-02 03:02-03:05): project.task 247 "ImplP01R: weekly
  report" (nodo quick add in Office Design's In Progress with #Design @Marc !!: Marc's rel in
  Inbox 12, followers 752-753, Task Created, Marc's email notice 5391 + event 4); made repeating
  in Odoo's form in an isolated tab signed in as Mitchell (deadline Dec 10 09:00, every 2 weeks
  until Dec 31: Odoo's recurrence row 7, tracking 5392); then closed Done from nodo's card (5393)
  → next occurrence 248 (New, deadline Dec 24, Marc in Inbox 12, tag Design, followers 754-755,
  Task Created 5394, Marc's notice 5395; events 5-6). No spare recurrence row written by nodo.
  To-do 249 "ImplP01: shared with Marc" (nodo quick add as Mitchell with @Marc: followers 756-757, message
  5397, Marc's email notification 363 `ready`, event 7); opened by Marc in nodo → notice_seen row 1 (nodo's
  SQLite). 248 and 249 left open.
- P02 analyst (2026-12-02 03:42-03:46), through Odoo's form as Mitchell in an isolated tab
  (closed after): project.task 250 "AnalystP02: new from form" (form New in Office Design;
  followers 758 me, 759 Marc, 760 Joel; messages 5398 Task Created, 5399 Reception to Joel with
  notification 364 / mail_mail 323 failed); moved Office Design → R&D (5400) → Home Construction
  (5401: Acme, line 86) → In Progress + Approved (5402) → Marc assigned (5403 notice, 5404,
  rel row in his Inbox 12, mail_mail 324) → Internal 9 (5405, company 1, stage 19) → Office
  Design (5406, Reception 5407 to Joel, mail_mail 325) → customer Ready Mat (5408, line 78);
  tag Design, deadline Dec 18 10:00, allocated 5h, description line (5409, html_field_history).
  Mitchell's follower 758 gained Discussions from following R&D. Left in Office Design's New.
  Its copy 251 (Duplicate: followers 761-763, messages 5410-5411, notification 367, mail_mail
  326) archived, unarchived and deleted in Odoo: all its rows gone. Screenshots in
  agents/chunks/P02-task-form/shots/
- P02 implementer (2026-12-02 04:27-04:31), by nodo's web in its own isolated tab as Mitchell
  (closed after): project.task 252 "ImplP02: throwaway form task" created from the blank page in
  Office Design (Task Created 5412, outbox stage_template event), moved to R&D (5413), to AGR
  (5414: Acme, line 71), customer Ready Mat (5415: line 78 / order 36); its copy 253 (Duplicate,
  "Task Created" note) archived, Undo, deleted from the page; a card-menu copy 255 deleted from
  the panel; then 252 deleted. Rows of 252-255 (task, messages, followers, assignee rows) all
  gone ✓. To-do 254 "ImplP02 panel check" created, renamed (Ctrl+S / Alt+S, message 5418) and
  deleted from the to-do panel (to-do panel behaviour check), gone ✓. nodo's SQLite outbox got
  the stage_template events of 252's create (pending, nothing sent)
- P03 implementer (2026-12-02 10:29-10:35), by nodo's desktop "Send pending emails" (two
  presses on the Pending events page) on the 10 events left waiting by P01/P02: Odoo rows
  written for them: messages 5421 and 5423 (Receptions on 234, Joel follower 772, access token
  set), 5424 (Reception on 248, follower 773), 5422 (rating request on 234 + rating_rating 10,
  held), notifications 369-372; Marc's notices 5391/5395/5397 (notifications 361-363) and the
  Receptions 369/371/372 emailed to the Mailtrap sandbox (6 emails, notifications now `sent`;
  370 stays `ready`, held); events 8-10 skipped (tasks 252/253/255 gone). The first press failed
  every send ("load_vista failed": email_out's body didn't compile), fixed, the second sent.
  Then in nodo's web in an isolated tab as Mitchell (closed after): project.task 256 "ImplP03:
  rating check" (quick add in Office Design's In Progress, then dragged to Done; messages
  5425-5426, event 11) → Send pending emails: rating_rating 11 (row 9's shape) and request 5427
  (held). 256 left in Done. nodo's SQLite: outbox rebuilt by ingress.sh (states retry/held,
  sent_count), action_log gained event_id. tests/notify.sql re-run: `rating_rating` trigger added
  (21 tables), still no tables or columns
- P04 analyst (2026-12-02 11:25-11:27), through Odoo's My Tasks as Mitchell in an isolated tab
  (closed after): to-do 257 "AnalystP04: private quick add" (Inbox quick add, no project: rel 253
  in Inbox 5, follower 777, Task Created 5430); project.task 258 "AnalystP04: quick add into Office
  Design" (Inbox quick add with project Office Design: stage New, rel 254 in Inbox 5, followers
  778-780, messages 5431 Task Created and 5432 Reception to Joel, notification 375 and mail_mail
  327-328, Odoo's failed email); 259 "AnalystP04: quick add in Today into R&D" (Today quick add
  with project R&D: stage New, rel 255, follower, messages 5433-5434), then dragged Today → top of
  This Week: rel 255 stage 6 → 7, and Odoo's resequence of This Week rewrote `sequence` and
  write stamps of 259=0, to-do 139=1, task 53 (R&D)=2, task 103 (AGR)=3, to-do 68=4 (11:26:51;
  were 10, 10, 10, 13). All left in place. Screenshots in agents/chunks/P04-my-tasks/shots/
- P04 implementer (2026-12-02 12:09-12:14), by nodo's web My Tasks in its own isolated tab as
  Mitchell (closed after): to-do 260 "ImplP04: my private quick add" (Today quick add: rel in
  Today 6, follower, Task Created; date_assign NULL — before the fix, see 262), then dragged to
  This Week below 139 (rel stage 7; to-dos of This Week renumbered: 260=4, 68 4→5; no project
  task touched), star Medium (priority 1, tracking message); project.task 261 "ImplP04: quick add in Today into
  R&D" (Today quick add with project R&D: stage New 1, rel in Today 6, follower me, Task
  Created, outbox stage_template event (Reception waits for Send pending emails, as P03)),
  dragged to This Week (rel 6 → 7, task write stamps only; stage, sequence 10, state kept; no
  message), star Medium (tracking message); to-do 262 "ImplP04: second private quick add"
  (Inbox, date_assign set as Odoo's 257). Task 103 dragged within This Week: snapped back,
  nothing written. All three left open
- P05 analyst (2026-12-02 12:58-13:06), through Odoo's UI as Mitchell in an isolated tab
  (closed after; its viewport was set to 1440×900): R&D (project 2) my preferences Messages →
  + Task Created + Task Stage Changed → back to Messages: follower 63 and Mitchell's task
  followers 195-219, 692, 696, 781, 783 got subtypes replaced twice (now {1} as before; write
  stamps 13:01-13:03; archived 61's 221 untouched); task 263 "AnalystP05: new task in followed
  R&D" (quick add in R&D's first column: follower 785, now {1}; messages 5440 Task Created,
  5441 auto acknowledgement "Dear customer"); on project 2: note 5442, message 5443, activity
  121 "AnalystP05: project activity" (To-Do, Mitchell, Dec 7). Renovations (project 3):
  Unfollow removed follower 64 and Mitchell's task followers 223, 226, 228, 230 (tasks 62-65;
  archived 66's 232 kept); then Follow again on the project (786) and on tasks 62-65 (787-790),
  all {1} as before. Left in place: 263, 5442, 5443, 121. Screenshots in
  agents/chunks/P05-project-chatter/shots/
- P05 implementer (2026-12-02 13:44-13:48), by nodo's web in its own isolated tab (closed after):
  as Mitchell on R&D (project 2) note 5444 and message 5445 (rows as Odoo's 5442/5443: no
  subject, parent the newest, company 1; no notification, he is the only follower); on
  Renovations (project 3) my preferences Messages → + Task Created + Task Stage Changed (786
  {1,40,41}, task followers 787-790 {1,29,30}; archived 66's 232 untouched) → back to Messages;
  then Unfollow (asked "You'll also stop following its 4 tasks"): 786-790 removed, 232 and
  Marc's/OdooBot's kept, no message; then Follow on the project (791 {1}) and on tasks 62-65
  from their task pages (792-795 {1}) — the same state as before with new follower ids.
  Task 256 "ImplP03: rating check" star Medium and back from Office Design's board (work_card
  row action): tracking messages 5446, 5447, priority back to 0. As Marc: Renovations' page
  (posting greyed out), R&D's page refused. Screenshots in shots/nodo-*.png (git-ignored)
- P06 analyst (2026-12-02 14:26-14:40), through Odoo's UI as Mitchell in an isolated tab
  (closed after; viewport 1440×900): project 16 "AnalystP06: quick create" (New Project dialog,
  customer Acme, alias name "AnalystP06 Quick": account 35, alias 45, collaborator 7, messages
  5448-5449, followers 796-797); edited (renamed "AnalystP06: edited", manager Marc, tag
  Internal, description, Team members only: messages 5450-5452, follower 798, member rel
  (16, 5), notification 376 / mail_mail 329, collaborator 7 removed; res_partner 10's write
  stamps bumped by the form at 14:29:47); Milestones / Dependencies / Recurring on; Billable off
  (customer cleared, 5453); Timesheets off; a column "AnalystP06 Col" (project_task_type 43) and
  task 264 (5454, followers 799-800); archived and unarchived (project and 264); duplicated as
  17 (alias 46, task 265, 5455-5456, followers 801-804) and 17 deleted, then 16 deleted: all
  their rows gone (account 35, aliases, messages, followers, tasks, notification, mail row)
  EXCEPT stage 43, left with no project. KEPT for the questions: project 18 "AnalystP06: new
  project, no columns" (New Project dialog, no customer: account 36, alias 47, messages
  5457-5458, followers 805-806; then Billable on, customer Ready Mat, Dec 7 → Dec 31: message
  5459, collaborator 8; res_partner 12's write stamps bumped at 14:39:54). Screenshots in
  agents/chunks/P06-project-edit/shots/ (git-ignored)
- P06 implementer (2026-12-02 15:15-15:21), by nodo's web in its own isolated tabs (closed
  after): project 19 "ImplP06: throwaway project" (New project dialog, customer Ready Mat, Dec 7
  → Dec 31: account 37, alias 48, collaborator 9, messages 5460-5461, followers 807-808, stages
  44-47 New/In Progress/Done/Cancelled with their column links); edited on its page (renamed
  "ImplP06: throwaway edited", manager Marc, Team members only, Milestones on, tasks named
  "Jobs", company My US Company: notice 5462 with email notification 377 `ready`, tracking 5463,
  account tracking 5464, follower 809, team member (19, 5), collaborator 9 removed); opened in
  Odoo (isolated context, admin): form and board (four columns) normal; archived and unarchived
  twice; deleted from its ⋮: project, account, alias, messages, followers, notification, team
  row all gone; stages 44-47 left without a project, as Odoo leaves 43. nodo's SQLite outbox
  keeps the notice's event (its message is gone; the sender skips it). As Marc: no New project,
  no Archived chip, Renovations' page read-only. tests/notify.sql re-run (consent of
  2026-11-28): triggers on project_collaborator, project_allowed_internal_users_rel,
  project_project_project_tags_rel (24 tables), still no tables or columns
- P07 analyst (2026-12-02 15:52-15:56), through Odoo's UI as Mitchell in an isolated tab
  (closed after; viewport 1440×900): project 20 "AnalystP07: columns" (New Project dialog:
  account 38, alias 49, messages 5465-5466, followers 810-811); "See examples" → Software Development
  → stages 48-52 Backlog, Specifications, Development, Tests, Delivered (folded) with their
  link rows; stage 53 "AP7 Waiting" added (all six renumbered 0-5), dragged before
  Specifications (all six rewritten), then deleted (gone with its link row); stage 50 renamed
  "AP7 Development" + Fold by Default; tasks 266 "AP7 task one" and 267 "AP7 task two" (quick
  add in Tests: messages 5467-5468, followers 812-813), then Tests archived with "Archive Stages"
  (stage 51 and both tasks `active f`) and unarchived from Configuration › Task Stages with
  "unarchive the tasks too" (all active again). Office Design's "Done" Edit dialog opened and
  discarded (nothing written). All left in place for Q-P7-1..4. Screenshots in
  agents/chunks/P07-columns/shots/ (git-ignored)
- P06 implementer, PR #25 review checks (2026-12-02 ~16:10-16:14), through Odoo's UI as Mitchell
  in an isolated tab (closed after): project 21 "ImplP06: customer company check" (New Project
  dialog, customer Hungry Dog 44 of San Francisco: project and account 39 got company 1, alias
  50 domain NULL; messages 5469-5470); its visibility set to All internal users (tracking 5471,
  collaborator removed, project access_token written '' not NULL); then deleted from ⋮: project,
  account, alias, messages gone
- P07 implementer (2026-12-02 17:43-17:48), by nodo's web in isolated tabs as Mitchell and Marc
  (closed after; 1440×900), on the analyst's project 20: added stages 54 "ImplP07 Waiting"
  (sequence 6) and 55 "ImplP07 Review" (7) with their link rows; 55 renamed "ImplP07 Approved"
  and moved left (only 54 and 55 renumbered: 7 and 6); 54 Fold by default on; "Tests" (51)
  archived with tasks 266 and 267 (all `active f`, link kept), then restored through Odoo's UI
  (isolated tab, admin: Configuration › Task Stages › Tests › Unarchive with its tasks), archived
  again in nodo and brought back with Undo (stage and both tasks active); 55 deleted (gone with
  its link row). LEFT: stage 54 "ImplP07 Waiting" (folded by default) on project 20. Office
  Design's "Done" Edit dialog opened and discarded (nothing written). Marc folded Office Design's
  "In Progress" in his own isolated browser (nothing written)
- P07 implementer, architecture-review fixes (2026-12-02 18:02-18:04), same way on project 20:
  "Tests" (51) archived with 266 and 267 and Undo pressed (failed: the token was lost, fixed),
  restored through Odoo's UI again (Configuration › Task Stages › Tests › Unarchive with its
  tasks), archived again and brought back with Undo: stage 51 and tasks 266, 267 active, link
  row kept. nodo's SQLite: two `undo` rows (kind stage), the second used


## Decisions
- **Never rely on a lifted read as an access check (the user, 2026-12-02, PR #25 review):** an
  action whose rules are lifted (the shared exception list) reads rows the person couldn't read
  (another company's partner, a project they can't open). Every id an action takes from its
  args is checked explicitly in the body against Odoo's rule (e.g. `mv::customer_allowed` for a
  customer, `pj::readable` for a project); "the get returned a row" proves nothing.
- **Access checks never rely on lifted reads (the user, 2026-12-02, review of PR #25):** an
  action body must not treat a read of a table whose rule the shared exception list lifts as an
  access check (e.g. `table("partner").get(pid)` returns any company's contact inside a listed
  action). Check explicitly (company, readability) with lib helpers such as `customer_allowed`.
  Stored HTML is always rendered through `safeBody`, wherever it came from.
- **Child-table exceptions (the user, 2026-12-02, P06 review #3):** tables outside the root set
  list only the actions that actually write them (tighter protection); the shared
  body_checked_actions list stays for the root tables only.
- **Step C spike failed (2026-12-02):** the task rule as relations gave the same ids but refused
  every task insert, failed live writes on untyped parameters, and couldn't express "company NULL
  or one of mine" from the session. Reverted; Step B's single shared exception list is the end
  state until Vantage supports `in` in relation wheres / on expr columns, checks inserts after the
  atomic block and types write-check parameters (FEEDBACK.md).
- **Rating tokens in chatter (security review of P03, 2026-12-02):** the rating request message
  stores the customer's /rate/<token> link in its body, exactly as Odoo writes it and shows to the
  same internal readers; kept as is for complement fidelity. The API never serves the token from
  the rating table. To do with the Customer portal: redact /rate/<token> links in nodo's chatter
  display (no change to stored rows).
- **No scheduled jobs (the user, 2026-12-02, P03 Q-E1):** nothing runs on a schedule (Vantage on
  Cloud Run can't run jobs yet; no hidden background sending). The mailout is an explicit desktop
  admin action, "Send pending emails" on the Pending events page: delivers what is waiting, shows
  sent/failed counts, logs each attempt. The same rule for every other scheduled action (reminders,
  repeats, digests, clean-ups): a button an admin presses, never a timer or loop. Events stay in
  SQLite. The sender acts as Mitchell Admin, named in one setting (Q-E3); messages still show the
  person whose change caused them; revisit with a dedicated user before production. Rating request
  emails are held until the Customer portal's rating page exists (Q-E2); the rating row and the
  chatter message are written now.
- **Rule exceptions (the user, 2026-12-02, P02 review #1):** keep the write-only table rules
  (no Step A). The raw-SQL root rules (task, todo, todo_detail, todo_text, project, activity,
  mail_mail, partner, datasource/odoo.yaml) share one list,
  `lib/access/body_checked_actions.yaml`, via `exceptions: !include`: a new body-checked action
  is one line there (the loader accepts the file under `lib/`).
- **Write-only rules stay (the user, 2026-12-02, P02 architecture review):** keep the "written by
  nodo's actions only" table rules as defence in depth (not Step A). Stop the exception growth with
  ONE shared list of body-checked actions included where needed (Step B). The task-rule redesign as
  relations (Step C) is a spike in its own PR before P04.
- **Autonomous run (the user, 2026-12-02 night, after merging P01 #20):** carry on with P02 and the
  rest of Project, then CRM, one part and one PR at a time, as planned; questions still get
  answered. Reuse rule stays; architect at the vantage-rebuild 7b milestones. If commit signing
  fails because 1Password is locked: commit unsigned (`git -c commit.gpgsign=false commit`), push,
  open the PR and move on; the user re-signs later.
- **Local email provider (the user, 2026-12-02): Mailtrap Email Testing (sandbox)** replaces
  Mailpit for local work. SECRET_MAILER_TOKEN (set by the user through the secure card) and
  MAILTRAP_INBOX_ID (config) are in the local profile. Wiring the provider (URL
  https://sandbox.api.mailtrap.io/api/send/<inbox id>, Mailtrap's JSON body, Bearer token) is
  P03's sender work; until then nothing is sent (P01 only writes events). The user shared the
  token in chat once: suggest rotating it.
- **Screen text (the user, 2026-12-02):** never mention Odoo in nodo's UI, and never expose
  plumbing ("queued", "email event"): say what happens for the user. Sweep existing texts (e.g.
  "Close it in Odoo", "Odoo's Project app", "(queued)", `email: "queued"` toasts). To-do notices
  now follow each person's notification preference like project notices; the "New · shared by"
  mark must keep working for people who get notices by email.
- **Project area answers (the user, 2026-12-02; detail in agents/project-questions.md):** all
  optional parts in; around-the-request items become later chunks after P17; one shared board;
  My Tasks shows to-dos and project tasks together; tasks open in a side panel from boards and as
  a full page from links; projects look like an overview, not cards. **Emails are event-driven:**
  actions emit events, a separate processor renders templates and sends; email is never in the
  critical path of a save (Convert to Task moves onto this path in P03).
- **Notifications (the user, 2026-12-02, P01 Q-B1/B2):** every notice writes Odoo's Postgres rows
  exactly as Odoo would (nothing sent) and ALWAYS an event row in nodo's SQLite (losses on crash or
  deploy accepted; a real event system comes later). A separate processor delivers (email, push
  later; retries, bounces, preferences). Made consistent in P01 for To-do and Convert to Task too.
  P01 ships as one PR (over 50 files allowed).
- **Architecture review (the user, 2026-12-02):** an architect (vantage-rebuild 7b) reviews every
  part before its PR, and the whole app once before each new area. Before Project: the whole
  To-do app (agents/architecture-review.md); its fixes go in their own PR(s) (branch
  `arch-01-shared`), so Project builds on shared pieces rather than copies. Known: the Odoo colour
  palette in three places, ColorGrid vs TagColorPopover, the 0-11 range checked by hand three
  times, the assignee check copied into ~20 actions.
  Answers to the review's questions (2026-12-02): group membership is read once at sign-in into
  the session (a change applies at the next sign-in); one staff app named **nodo** (`api/nodo.yaml`,
  `web/nodo/`) with To-do, Project and CRM as sections, renamed in a rename-only PR; **"No colour"**
  (British spelling) everywhere on screen. PRs A-E as in architecture-review.md, plus the rename.
  Security review of PR #15 (2026-12-02): lost groups/companies keep their old reach until the
  next sign-in. Offered ending the session on the 30-second recheck; the user declined: "next
  sign-in is fine". Accepted trade-off, don't re-raise.
- **Scope: all of Odoo (the user, 2026-11-29, on chunk 09 Q-V1).** nodo-4 is no longer only the
  To-do app: the goal is to migrate all of Odoo into Vantage, one app at a time. The rule
  "nodo-4 never writes project tasks" is retired, not given an exception. nodo-4 may read and
  write project tasks, projects and other apps' data, as long as **every write matches what Odoo
  itself writes** (same rows, stamps, followers, chatter, side effects) and is covered by
  scenario and access tests. Order: finish To-do (09 convert, 10 colour), then **Project**
  (projects, tasks, stages, the task form), then CRM, then a **Customer portal** (customers sign in
  with their Odoo portal login and see only their own tasks; Q-V8), then the rest. To-do's privacy stays: a
  person sees only their own to-dos.
- **Email (the user, 2026-11-29, Q-V2):** nodo-4 sends email itself, through an HTTP email API,
  never SMTP or Odoo's mail queue. Dev and demo: a mail catcher with an HTTP API (Mailpit in a
  container); the provider is swappable so production can use a third-party email API; any API
  key goes in through the secure card (request_from_user), never in files. Write the same
  chatter message and mail rows Odoo writes, then send from an audited action. A failed send
  never undoes the action: it is logged and shown. Every later email uses this same path; the
  earlier "no email / inbox only" decisions stay until revisited one at a time.
- **Billing (Q-V3):** a conversion links the sales order line by Odoo's own rule (as computed for
  task 225), billable projects offered too; empty when the rule finds none. Logic in lib/ for
  reuse by Project and Sales. Scenarios for a billable and a non-billable project; check in Odoo.
- **After creating something, always navigate to the newly created entity** (the user, Q-V5).
  For a conversion that is the new task, so part 09 brings the first task screen.
- Conversion (Q-V1): one atomic action writing exactly what Odoo's conversion wrote for task 224.
  Q-V4 not asked yet: only existing projects for now (creating projects belongs to the Project area).
- 2026-11-29, the user (chunk 07 Q-C2): one narrow exception to "never write project tasks":
  `delete_column` may move **my own** `project_task_user_rel.stage_id` rows of my Project tasks
  out of the deleted column, as Odoo does. Never the project_task row, never anyone else's rows.
- **Standing workflow (the user, 2026-11-29)**: every part on its own branch (`part-NN-<name>`),
  committed as we go; a pull request when the part is done, or earlier near 50 changed files.
  Every PR shows the feature side by side, Odoo on the left and nodo-4 on the right, as the
  nodo-vg PRs did (skill `feature-prs`: 1440×900, same person and records, images committed
  under `docs/screenshots/` and linked by commit). **Never merge; the user merges.** If the
  previous part's PR isn't merged yet, branch the next part from the previous part's branch and
  end the PR with "Builds on #N.". When To-do matches Odoo, move on to CRM the same way (study,
  split into parts, build, review), then the rest of Odoo one app at a time. Ask the user
  whenever something is theirs to decide.
- The live demo (nodo.demo.vantage-ui.com) runs nodo-4; its nightly load is the user's PR #3
  (seed.yaml, seed/reset.sql): **leave those files alone.**
- 2026-11-28, the user: the project lives in the public repo github.com/romaninsh/nodo-4. One
  initial commit (parts 1–5, CI, tools adapted from nodo-vg), then **every change by pull request**
  (README "Changes come in as pull requests"): one per chunk or fix, written for users (nodo-vg's
  style), `summary` the one required check. The ruleset comes from vantage-terraform (module
  `nodo_4`), applied by the user. This replaces the earlier "commit only at the end" note below.
- Binding (2026-11-28, the user): **leave anything to do with files out of nodo-4 for now**:
  adding, opening or downloading files, Document-activity uploads, and cover images from
  attachments (chunk 10's cover part). Mark those features `postponed` in every chunk's
  features.md and carry on. The chatter's existing files list and Remove (chunk 03) stay.
- Binding for every chunk (2026-11-28, the user): **forms save explicitly**, never autosave.
  A Save button (Alt+S / Ctrl+S) and Discard. Closing with unsaved changes asks "Save / Discard /
  Keep editing". One-click actions on the board and list stay immediate. Applies to the to-do
  panel (chunk 02, reworked) and every later form or dialog (followers, activities, columns, tags).
- Binding for every chunk (2026-11-28): nodo-4 never loses HTML Odoo wrote. The editor keeps all
  elements and attributes, and a description that doesn't round-trip unchanged opens read-only.
  save_todo refuses a change that drops all checklist/style markup. The server guard stays at
  that minimum by choice; the client round-trip check is the main protection.
- Binding for every chunk (2026-11-28): any action that changes a to-do's tags or assignees
  also writes the to-do row (`write_uid`, `write_date`), as Odoo does. `todo` listens only to
  `project_task` and `project_tags` for live updates, so a change that skips the row won't show live.
- RETIRED 2026-11-29 (see "Scope: all of Odoo" below): "nodo-4 never writes Odoo project tasks".
  The To-do actions still touch to-dos only: hooks on todo, todo_user and todo_tag refuse a
  to-do action on a project task, tests/scenarios/project_tasks.yaml proves it, and every action
  that reads "the column" or "the cards" filters to to-dos (`project_id IS NULL`). Project tasks
  are written by Project actions (and the conversion), never by To-do's.
- Standing rule (2026-11-28, the user): **anything to do with files is postponed for now**:
  adding (upload), opening, downloading, previews, zip, Document uploads on activities, and
  cover images from attachments. Those features are `postponed` with this reason (chunks 03,
  04, 10). Already-built file lists and Remove stay.
- 2026-11-28: chunk order 01 to 10 as in `chunks.md`; all 10 in scope ("every detail").
- 2026-11-28: everything on the "Around the request" list stays out.
- 2026-11-28: our improvements, accepted (features marked "ours" in the chunks they touch):
  live updates (NOTIFY, no reload); phone layout (one column at a time, swipe, big targets);
  keyboard-first (N new, arrows, Enter open, D done, / search). Declined for now: accessible
  colour rework. The complaints above point at the quick add (fewest clicks) and phone speed.

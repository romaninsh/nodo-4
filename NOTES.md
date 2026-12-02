# Notes

## Performance

Measured 2026-11-28, 10:08 to 10:16, desktop app on the `odoo` Postgres sample data. Each page
was opened with `ui_navigate`, left for about 10 s, and its queries were read from the
`queries` log feed and `query_stats`. The web board (API `todo`, two sessions, users 2 and 5) was in
use by another client during the run. It wrote rows (todo, todo_user, follower, message inserts) and
sent its own reads, so only the desktop page's own queries are counted below.

Budgets: one query per list, tile or dropdown and none per row; no repeated query within one
open; slowest under 100 ms; 0 queries/s idle; `stalls.max_ms` under 400.

| Page | Queries on open | Slowest query ms | Repeats | Verdict |
|---|---|---|---|---|
| assignees (todo_user binder) | 2 windows (0..100, 100..115); a quiet re-open sent 3 (one more for a shrunk count) | 5.4 | Yes, while rows are being written: each todo_user insert re-pulled both windows, and one insert re-pulled them 4 times in 60 ms. `perf_stats`: 15 fetches, 11 repeats, worst range 0..115 x7 | Over: repeated windows on a live change |
| follower_subtypes | 3 windows (0..100, 100..200, 200..227) | 5.3 | none | Within budget |
| followers | 2 windows | 4.7 | none | Within budget |
| message_partners | 2 windows | 4.9 | none | Within budget |
| messages | 2 windows | 8.2 | none | Within budget |
| notifications | 2 windows | 5.7 | none | Within budget |
| odoo_users | 1 window | 4.6 | none | Within budget |
| partners | 2 windows | 4.3 | none | Within budget |
| people | 1 window | 3.2 | none | Within budget |
| personal_stages | 1 window | 4.1 | none | Within budget |
| sessions | 1 window | 0.4 | none | Within budget |
| tag_links | 1 window | 4.5 | none | Within budget |
| tags | 1 window | 2.7 | none | Within budget |
| todo_activities (grid) | 1 window | 4.6 | none | Within budget |
| todos (todo binder) | 2 windows (0..100, 100..127) | 19.3 | Yes: every todo watch event re-pulls window 0..100 (15 ms each). `perf_stats` desktop todos pipeline: 100 fetches, 97 repeats, worst range 0..100 x92 since launch | Over: whole first window re-fetched on every live change |
| web board (API `todo`, admin, warm) | 1 window each on todo, todo_user, todo_activity, personal_stage; person and tag were 3 each (2 identical) → fixed to 1 each by sharing one sorted collection; plus Vantage's session + odoo_user `get` | 10.9 (todo window) | person/tag repeated → fixed | Within budget after the fix. Settled (every card drawn) in 123–128 ms over 3 opens; sign-in run 131 ms. Quick add: server 170–210 ms; input ready again 4–5 ms after Enter (was ~180 ms), pending card at once. move_card 417 → 274 ms (one `in` read instead of a get per card; the rest is Odoo's per-card resequence writes) |

Form panel (chunk 02, 2026-11-28): open from a card 1 query (1.8 ms); paging 1 query per
to-do (1.3–3.0 ms); autosave of a title 6 queries, slowest the update (30 ms); version history 3
queries, slowest 13 ms (was 5 with one repeat, fixed). Board rows no longer carry the description
and its history (moved to `todo_text`): 42 → 40 columns, about 18 K characters less per board load.

Chatter (chunk 03, 2026-11-28): opening a to-do's chatter ~11 queries (one per list: messages,
followers, follower subtypes, files, reactions, bookmarks, notices, subtypes…), all under 6 ms,
none per message; a post runs 7 queries in the action, then one refresh per open list; older
messages one window query per 30. Unexplained: on a post Vantage also ran one unfiltered window
over all chatter messages (100 rows, 11 ms); in FEEDBACK.md if it persists.

Live re-pulls: a re-pull of the open window after a live change is the expected cost of live
updates (one per change). The overs above were bursts of several re-pulls for one change.
Fixed in our files: `todo` now listens to `project_task` and `project_tags` only, and
`todo_activity` to `mail_activity` only. For one quick add with the desktop assignees binder and
the web board open, that went from 9 watch events and 10 re-pulls to 4 watch events and 7
re-pulls. The rest is Vantage's: one change still gives 2 watch events per table and an identical
window re-pulled twice within ~20 ms. That's in FEEDBACK.md with the numbers.

Idle on the web: Vantage's session re-check (`recheck_seconds`, default 30 s) gets `session`
and `odoo_user` once per open connection every 30 s and after each action run, about 2 queries a
minute per open tab, ~2 ms each. Left at the default, by choice.

None of the pages sent a query per row: every open was `window` queries only, one pipeline per
page. The todos window is the most expensive query shape in the app: 36 columns plus `board_rank`
and three correlated sub-selects per row (`tag_names`, `tag_ids`, `assignee_ids`).

Notes on method:
- The query log switched itself off once during the run (between partners and people), so
  `query_log {on: true}` was called again and people was measured a second time.
- The first assignees open was taken while the web board was writing. A quiet re-open at
  10:14 showed no repeats, so assignees only goes over budget while rows are being written.

### Idle rate

- Desktop: 0 queries/s. With the assignees page open and no clicks for 62 s (10:14:24 to
  10:15:26), the desktop sent no queries.
- Whole app in the same minute: 65 queries (about 1.0/s), all from the web board's two API
  sessions. They came in two bursts at 10:14:56 and 10:15:02, each with a `session` get, an
  `odoo_user` get and windows on todo, todo_user, todo_activity, person, tag and personal_stage.
- `query_stats` `last_minute.per_second` read 2.5 right after that minute. By then the other
  client had started writing again (inserts and updates on todo, todo_user, message, follower), so
  this number is not an idle rate. At the start of the run it read 0.8/s.

### Stalls

- `stalls`: count 2, max_ms 3694 (2846 ms for the other), the same at the start and at the end of
  the run. Both happened about 2 h before this run, near launch. None happened during these
  page opens. Max is over the 400 ms budget. The sample is in
  `/tmp/vantage-stall-8454-1795853258.txt`.

### Activities (chunk 04)

Measured on 2026-11-28 with `query_log` on, signed in as Mitchell, on the web app.

| screen | queries on open | slowest | settled | notes |
|---|---|---|---|---|
| `/activity` (activity view) | activity_cell 2, my_todo_activity 2, activity_type 2, todo 1, person 1, personal_stage 1, subtype 1 | todo 14 ms (cells 6 ms) | table drawn about 40 ms after navigation, warm | the doubles are Vantage's, see below; the view's code loads only when opened (lazy chunk, 2 KB + 8 KB) |
| header badge (every screen) | my_todo_activity: one collection, shared with the board's "My activities" filter | 2.5 ms | live; the badge went from 1 to 2 without a reload after Add a To-Do | the server runs the window twice, as below |
| chatter Planned Activities (`/todo/140`) | todo_activities 1 (1 row) | 3.2 ms | rows shown about 100 ms after the panel opened | the card popover reads the same collection only when opened |

Checking the doubles: a raw WebSocket script with no client and no React sent one
`open_table` for `activity_cells` and the server logged two identical window queries, 13 ms
apart. One `open_table` each for `tags`, `activity_types` and `my_activities` gave six windows.
On plain tables the first query has no `ORDER BY` and the second adds `default_sort`; on query
tables both are the same. So the page opens one collection each and the repeat comes from
the server. It is in FEEDBACK.md ("One `open_table` runs its window query twice on the
server"). Nothing to change in our code; each query is under 8 ms.

### Sharing (chunk 05)

Measured on 2026-11-28 with `query_log` on, signed in as Marc in an isolated browser tab, the
board opened fresh after 20 s of idle (0.16 queries/s across the app while idle).

| screen | queries on open | slowest | notes |
|---|---|---|---|
| web board (`/`, Marc) | 17 in all: one window each on todo, todo_user, todo_activity, person, personal_stage, tag, activity_type, subtype, **shared_notice (new)**; my_todo_activity 2 (the server's double, above); the rest are Vantage's session and odoo_user `get`s | todo window 10 ms; shared_notice 3.6 ms (0 rows) | "New · shared by" costs one window per open, shared with the panel (same query, one collection). mark_read changes only mail_notification (no NOTIFY trigger), so the board hides the mark itself (lib/seen.ts) |
| read-only panel (`/todo/213`, a follower) | todo_detail by id, chatter, followers, subtypes, reactions, bookmarks, notices, files, activities: one each, as for an assignee | under 9 ms | the follower's `todos.ref` comes back missing, the panel reads the detail record instead |
| list Assignees cell | no query on open (people and names come from the board's collections); one save_todo or multi_edit run on Save | | |

### Calendar (chunk 08)

Measured on 2026-11-29 with `query_log` on, signed in as Mitchell in an isolated browser tab,
`/calendar?open=1&scale=week&date=2026-11-29` opened fresh (the user's own nodo-4 tab was open
too; its queries are left out).

| screen | queries on open | slowest | notes |
|---|---|---|---|
| `/calendar` (week, warm) | the calendar's own 6: one window each on todo (the shown range, 3 rows), todo_user (my columns: the colours), personal_stage, unusual_day (the shown year's holidays, 2 rows), tag, person; plus the shell's (my_todo_activity and activity_type twice: the server's double above, subtype once) and Vantage's session + odoo_user `get` | todo window 13.2 ms (unusual_day 4.7 ms) | FullCalendar (82 kB gzipped) loads only on `/calendar`; the board's bundle didn't grow |
| next / previous week (or month) | 1: the todo window for the new range (9.8 ms, 0 rows); nothing else (columns, tags, people and the year's holidays stay) | 9.8 ms | a new year reads unusual_day once more; hover, the edit form and the quick-create dialog read nothing |
| phone day list (390 px) | the same set, the range a Sunday-to-Sunday week | | one todo window per week swipe |

### Email service (chunk 09, first PR)

Measured on 2026-11-29 signed in as Mitchell in an isolated tab, `/todo/195`, Mailpit local.

| screen / action | queries | slowest | notes |
|---|---|---|---|
| chatter open (`/todo/195`) | +1 window on notification (the shown messages' email notifications, 6 rows, recipient name by subquery); a first one with the empty id list `(-1)` while the messages load, as the inbox notices already do | 2.6 ms | the envelope and Send again read nothing else |
| `send_email` through Send again, one recipient | per recipient: notification and partner reads, one POST to the provider, a mail_mail delete when Odoo had queued it, one notification patch; message, person, company once | run 128 ms (2 recipients: 240 ms) | within budget. With the provider unreachable a send holds for 180 s before failing (FEEDBACK.md) |

### Convert to task and the task screen (chunk 09, second PR)

Measured on 2026-11-29 signed in as Mitchell in an isolated tab, query log on.

| screen / action | queries | slowest | notes |
|---|---|---|---|
| task screen open (`/task/228`) | one `get` on task (stage bar, sales item label, project and customer names as expr columns), the chatter's own (chatter window, pinned, files, followers, subtypes, reactions, bookmarks, notices ×2), people and tags shared with the board; each once, none per row | 13.1 ms (the chatter window) | settled 0.5 s after navigation; no repeated query |
| Convert to Task dialog | one `window` on project (Odoo's list and order by the row rule), one preview run per project picked (project, partner, sale lines, template reads; no writes) | preview run under 100 ms | the consequence line appears as the project is picked |
| `convert_to_task` (Office Design, one recipient) | one atomic block: to-do, assignee and tag links, task patch, followers, 2 messages, partner rel, notification; then send_email (one POST to Mailpit) | not timed exactly: the task screen was showing within about 1 s of the click, email included | the browser lands on `/task/:id` when the run ends. Opening `/todo/:id` cold took up to ~10 s once in the test tab (the board and panel loading together on a fresh connection); not seen again, not caused by this chunk |

### Card colour (chunk 10)

Measured on 2026-12-01 signed in as Mitchell in an isolated tab, query log on.

| screen / action | queries | slowest | notes |
|---|---|---|---|
| board open (`/`, warm) | unchanged: `color` is one more column of the existing todo window (27 rows, 20.3 ms); the line, the menu grid, the list picker and the calendar dot read nothing more | 30.1 ms (the subtype window, not this chunk) | no repeated todo query |
| `set_color` (one pick) | one assignee count and one UPDATE of project_task (color, write_uid, write_date); nothing when the colour is unchanged | the line changes at once (optimistic) | another open board or list follows through the existing NOTIFY without reload (checked between two tabs) |

### Access rules through relations (architecture batch D)

Measured on 2026-12-02. Database side: `EXPLAIN ANALYZE` in odoo3-db, best of 5, the old rule
(HEAD) against the new one, same rows (count and md5 of the ids) for Mitchell (uid 2) and Marc
(uid 5). App side: query log on, an isolated tab signed in as Marc, then Mitchell; another
session was writing at the same time, so the app's numbers are loose.

| query | before | after | notes |
|---|---|---|---|
| chatter window, `/task/227` as Marc (chatter_message, 5 rows, with the files subquery) | 0.28–0.34 ms | 0.19 ms | `EXISTS (SELECT 1 FROM project_task WHERE <todo_detail's rule> AND id = res_id)`; the files column nests message's rule one level deeper and still costs nothing measurable |
| chatter window, `/todo/69` as Marc (1 row) | 0.28–0.30 ms | 0.17 ms | |
| message rule alone (all of Marc's 386 / Mitchell's 459) | 0.55 / 0.46 ms | 0.56 / 0.52 ms | the spike's form (group CTE still inside); same rows for all 3 internal users |
| todo_detail rule (Marc 130 rows / Mitchell 154) | 0.34 / 0.27 ms | 0.16 / 0.12 ms | no group CTE (session flag), followers by session.partner_id without the res_users join |
| task rule (109 / 117) | 0.25 / 0.11 ms | 0.13 / 0.05 ms | Mitchell, a manager, gets only the company condition |
| project rule (6 / 8) | 0.12 / 0.09 ms | 0.04 / 0.05 ms | |
| board open (`/`, Marc, then Mitchell; app) | todo window 10–20 ms (rows above) | todo window 44 ms, under load; todo_user 14 ms | the board's queries didn't change (todo, todo_user, personal_stage rules untouched); the difference is the concurrent writer |
| task screen and chatter (app) | chatter window 13.1 ms (chunk 09 row) | chatter_message 21.7 ms/query, todo_detail 28 ms, task window 61–66 ms (100 rows) | under the same load; no repeated query, no per-row query |

### Projects and a project's board (P01)

Measured on 2026-12-02 signed in as Mitchell in an isolated tab, query log on, on the demo data.

| screen / action | queries | slowest | notes |
|---|---|---|---|
| projects overview (`/project`) | one `projects` window (8 rows, every figure an `expr:` subquery of the same query), people, tags | under 10 ms each | no per-row query, nothing repeated; favourites first is the server's `overview_rank` |
| board open (`/project/1`, warm) | one `board_task` window (18 cards, 6.6 ms), one `project_column` window (4 rows, 3.6 ms), the project by id, people, tags, subtypes | 6.6 ms | no per-card query, nothing repeated; settled within a second |
| task page (`/project/task/250`, warm, P02) | the task by id (one get, 33 ms with P02's read-only columns: sub-task and blocker rows as JSON, counts, recurrence label, timesheet flag), the `projects` window for the Project picker (one, 22–33 ms), people, tags, the chatter windows; the customer search only while its picker is open, the picked project's columns only while a move is unsaved | 33 ms | title on screen 0.32 s after navigation; no per-row query, nothing repeated (`most_repeated` ≤ 4, all session/people reads of the e2e run). Sub-tasks and Blocked by are JSON columns of the task row, not lists per tab |
| `move_task` (one drag New → In Progress) | one transaction: the task by id, the target column's cards (one list), the stages, the tracking message, 9 sequence UPDATEs (Odoo's resequence of the column), one outbox INSERT in SQLite when the stage writes to the customer | the move lands in well under a second; the board follows through NOTIFY | the web reads the task by id first (row actions are on `tasks`, the board lists `board_tasks`): one extra get per click |

### Customer emails and ratings (P03)

Measured on 2026-12-02 on the desktop (Pending events page) and in an isolated tab as Mitchell.

| screen / action | queries | slowest | notes |
|---|---|---|---|
| Pending events page | one `outbox` window (SQLite, 11 rows) | under 5 ms | binder over nodo's own SQLite file; nothing per row |
| Send pending emails, writing Odoo's rows | per stage / rating event: the event, the task, its project and company, the stage, the template, the author, the open rating (one list); then ONE atomic block (message, partner rel, follower and its subtype, notification, access token or rating row, the event's message id) | the 10 old events' rows written in 0.4 s (4 messages, 1 rating) | no per-row query beyond one event's reads |
| Send pending emails, delivering | one POST per recipient to the Mailtrap sandbox, then one notification patch | the first send 0.8 s; every further send 16 s apart (6 emails in 81 s) | the sandbox throttles (free plan) and Vantage's api-client retries the 429 itself before answering; acceptable for a button an admin presses, noted in FEEDBACK.md. A run holds the button until it ends |
| task page with ratings (`/project/task/28`) | the task by id (three more `expr:` subqueries: average, count, open requests); the `ratings` window only when the chip is opened | under 10 ms | chip on screen with the page; no list until clicked |
| board card smiley | two more `expr:` columns on the one `board_task` window | no measurable change | no per-card query |

### Task rule as relations (arch-07 spike, not kept)

Measured on 2026-12-02 with psql `EXPLAIN ANALYZE` on odoo3-db (138 project tasks, 4 internal
users), the rule's condition alone over every task. Pages weren't profiled: the spike failed on
writes first (agents/chunks/P02-task-form/architecture-review.md, "Step C outcome").

| screen / action | queries | slowest | notes |
|---|---|---|---|
| task rule today (raw SQL OR of four `IN` subqueries), Marc | one condition on the `task` query | 0.16 ms | the rule kept |
| spike: one `EXISTS` over `task_reader` (task × internal user join), Marc | one condition on the `task` query | 0.40 ms | Postgres pushes `task_id =` and `user_id =` into the join; same 128 ids (md5 equal) |
| spike: `task_company_reader` (project manager), Mitchell | one condition on the `task` query | 0.27 ms | same 136 ids |

### My Tasks and All Tasks (P04)

Measured on 2026-12-02 signed in as Mitchell in an isolated tab, query log on, on the demo data
(Mitchell: 70 open cards, 31 to-dos and 39 project tasks).

| screen / action | queries | slowest | notes |
|---|---|---|---|
| My Tasks (`/project/my-tasks`, cold tab) | one `work_card` window (70 rows, every card line an `expr:` subquery of the same query), `personal_stage` (shared with the column tools), and the card lookups shared with the To-do board: tags, people, todo_activity, shared_notice, email_notice; the shell's subtype and activity_type | work_card 25 ms | first card drawn 0.19–0.22 s after navigation (see the before/after row below; the earlier "5.2 s" was `performance.now()` read after two MCP tool round trips, not the page); no per-card query |
| My Tasks cold open, before / after the P04 performance pass (scripted in one Playwright call: `goto`, then wait for the first `[data-card-id]`; WebSocket spy on `open_table` / `rows`) | before: 12 `open_table` on connect (stages, activity_types twice each: `load: instant` plus the sorted collection; subtypes instant, 15 KB, unused on boards) and the projects-overview chunks (ProjectsPage, ProjectRow, useFavorite: ~12 KB) loaded only for the `ProjectOnly` guard. After: 8 `open_table`, one per table, all sent in the same millisecond after `welcome` (no waterfall); `ProjectOnly` its own module | work_card rows (70 cards, 60 KB) arrive 130–150 ms after navigation, last of the 8 | first card drawn: before 197–230 ms, after 191–219 ms (6 cold reloads, one right after an API reload: 212–219 ms); a brand-new browser context, sign-in then My Tasks: sign-in 166 ms, My Tasks 300 ms. The same harness: To-do board 188–208 ms, Office Design board 186–212 ms, All Tasks 191–222 ms. Within the 1 s budget; the gain is mostly fewer queries per connection (also on To-do and project boards) |
| All Tasks list (`/project/tasks`) | one `work_card` window of 80 (Load more grows the same window by 80), the same lookups | under 30 ms | the board view reads the same single window (up to 500 cards, Odoo's order): never two collections at once |
| `move_my_card`, project task (drag 261 Today → This Week) | my assignee row by (task, user), the task-rule check (task, follower, assignee reads), ONE patch of my row, ONE patch of the task's stamps | well under a second; the card moves through NOTIFY | no message, no event, no sequence written (Q-M1) |
| `move_my_card`, to-do (drag 260 Today → This Week, below 139) | my row, the column's to-dos in one `in` read, my row patch, the stamps, the to-dos renumbered from the drop down (2 UPDATEs here) | well under a second | project tasks in the column untouched (53, 103, 259 kept their numbers) |
| card clicks on My Tasks / All Tasks (stars, state, done, colour) | one `get` of the kind's own row (todos / board_tasks) at a card's first click, then the action | | the record stays in the client afterwards; FEEDBACK.md "A row action can only run on its action's own table". Since P05 a project task card's clicks are `work_cards` row actions (no extra get); a to-do card's still get `todos` once |

### Project chatter and the project page (P05)

Measured on 2026-12-02 (psql `EXPLAIN ANALYZE` on odoo3-db; the page in an isolated tab as
Mitchell and Marc, not profiled further).

| screen / action | queries | slowest | notes |
|---|---|---|---|
| chatter window on a project (Marc, Renovations), with the new "task OR project" rule | one `chatter` window of 30 | 0.10 ms | the rule is one raw-SQL condition (lib/access/chatter_rule.rhai; `message`'s copy); `chatter_message` reaches it through its `row` relation |
| project page `/project/:id/about` | one `project_records` get, the chatter's collections (chatter, pinned, files, followers, follower subtypes, reactions, bookmarks, notices, activities), people, tags | under the 1 s budget by eye (first draw well under a second) | the same collections as a task's chatter, now each filtered on (model, res_id) |
| the project board after the work_card merge | one `work_cards` window per board (was `board_tasks`) | as before | work_card's rule (todo_detail through `detail`, P04) narrows the same task ids for a project board |
| `set_follower_subtypes` / `unfollow` on a project | the person's task followers read once, filtered by the project's active task ids (no per-task read) | well under a second | Renovations: 4 task followers rewritten in one action |

Groundwork #2 (P04 review #9, `task`'s rule through `todo_detail`): not done in P05. The Step C
spike already showed relation rules refusing task inserts and untyped write-check parameters
(FEEDBACK.md); `task` keeps its own raw-SQL copy until Vantage can do that.

### Create and edit projects (P06)

Measured on 2026-12-02 (psql `EXPLAIN ANALYZE` on odoo3-db; the pages in an isolated tab as
Mitchell and Marc).

| screen / action | queries | slowest | notes |
|---|---|---|---|
| project page `/project/:id/about` as a manager | as P05, plus the `projects` ref (the star) and `companies` (3 rows) | project_record's new verdict and count columns together 0.17 ms on Office Design | `can_*`, `delete_blocker` and the counts are subqueries on the one row read by id |
| New project (`create_project`) | one atomic action: account, its note and follower, alias, project, collaborator, note, follower, 4 stages, 4 column links | dialog to board within about 1 s | lands on the new board (Q-P6-1) |
| Save (`save_project`) | one atomic action; a visibility change rewrites every task's access token (Odoo does too) | well under a second | the confirms are asked before the action runs |

- Scenario tests: `nested_path` columns (`label` of project, stage, account) are patched after
  the insert, as `lib/tags.rhai` does, so the in-memory store sees the name.
- Odoo differences left on purpose: nodo never writes `res_partner` (Odoo's form re-saves the
  customer's phone and email, bumping its write stamps); no company-wide feature switch (Q-P6-2).
- The project page re-reads its record after Archive / Unarchive: opened from the Archived list,
  the live copy lagged behind a row that had just left that list (FEEDBACK.md).
- Task half of P05 review #7 (can_* columns on the task entity) stays for P07: the project
  chatter reads the server's verdicts (`projectPerms`), tasks still use `chatterPerms(role)`.

### Columns on a project board (P07)

Measured on 2026-12-02 (psql `EXPLAIN ANALYZE` on odoo3-db; project 20 and Office Design in an
isolated tab as Mitchell and Marc, 1440×900).

| screen / action | queries | slowest | notes |
|---|---|---|---|
| project board, column read (`project_columns`, active only) | one, as P01 | 0.38 ms on Office Design with the new counts, shared-column names and billable check | correlated subqueries on 4-8 rows |
| Edit dialog | `task_emails` (2 rows), only when the dialog opens | under 1 ms | the stage's settings come with the column row |
| add / rename / move / delete / archive / Undo | one action each (atomic where it writes more than one row) | each under a second, board updated live | move writes only the stages whose number changes |

- The Delete… dialog's task counts are their own table (`project_column_counts`, listening to
  `project_task`), read only while the dialog is open; the board's column list listens to the
  stage and link tables only (architecture review #2). One extra query when the dialog opens.
- A board shows active stages only (`active` filter on `project_columns`, also the task page
  and its stage picker); the table itself keeps the archived stage's link row visible, as
  `unarchive_stage` needs it.
- Not done in P07 (groundwork.md, "these are not columns features"): the task entity's can_*
  verdicts and `Chatter` taking `verdicts`, and the form-value helpers (`lib/formValues.ts`).
  Left for their own small PR, as groundwork.md allows.

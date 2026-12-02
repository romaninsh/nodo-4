# P01 architecture review (2026-12-02)

Scope: P01's uncommitted work on `project-01-boards` (`git diff HEAD` plus untracked files: 6
new actions, 4 new lib files, 7 new tables, 4 new pages, ~15 new web files), read against the
whole app and against what batches A-E made shared (agents/architecture-review.md). Every
place below was found with `grep`; line numbers are where each copy starts.

Next parts that lean on this: P02 full task form, P03 event processor, P04 My Tasks (to-dos
and tasks together), P05 project chatter.

What P01 already reuses well, nothing to do: the shared `components/board/Board.tsx` (both
boards, keys, folds, phone pills), `CardShell`, `PriorityStars`, `ColorGrid` (menu and sheet),
`lib/people.ts`, `isClosed`, `lib/routes.ts`; `TaskForm` is one form for the panel and the full
page; `fl::subscribe`, `asg::add_assignee`, `tg::create`, `sl::task_sale_line`; `fd::priority_click`
shared by set_priority and set_task_priority; `st::duration` / `keeps_state` moved out of
lib/convert.rhai rather than copied.

## Summary

| # | finding | when |
|---|---|---|
| 1 | The stage/state writer is assembled by hand in 3 actions (stage check ×3, events loop ×3, dependants ×2, repeat refusal ×2, handle map ×3) | fix before the PR |
| 2 | convert_to_task hand-writes notices and events: its event has no `channels`, its inbox/email rule differs from `nt::channel`, access token and project fields copied | fix before the PR (bug) |
| 3 | 16 `nt::notify`/`nt::followers` calls pass 4-5 handles plus `nt::context(...)`; `st::post_tracking` takes a second handle map | fix before the PR |
| 4 | `board_task`: the card actions could live on it (no extra get, no cast); 8 computed columns copied from `task` | fix before the PR (actions); spike (columns) |
| 5 | `project_stage` and `project_column` are two keys over one table; the name will collide with Odoo's project stages | fix before the PR |
| 6 | save_task's access check is a copy of `acc::require_task_write`, with a different refusal text | fix before the PR |
| 7 | The two quick adds repeat colleagues, @word resolution and the tag block | fix before the PR (2 actions); rest P02 |
| 8 | TaskCard repeats TodoCard's menu/sheet machinery, overrides, tag/assignee mapping and avatar stack; shared helpers live inside TodoCard | move helpers before the PR; card hooks before P04 |
| 9 | Small web copies: closed states, task-state constants in lib/project.ts, priority groups, area memory, two optimistic stars | fix before the PR |
| 10 | Fixtures: stages set inline 21 times; people, partners, subtypes copied into a fifth fixture | fix before the PR |
| 11 | P01 added 36 rule-exception lines in 11 files; review #2 step 2 is still pending | later (before P02) |
| 12 | Event payloads are built as raw maps in 5 places with 4 shapes | later (P03); the convert gap is in #2 |
| 13 | Template rendering lives in lib/convert.rhai; `cv::pickable` is the project-access rule | later (P03 / P05) |
| 14 | lib/task/stage.rhai mixes three topics; two board-order sorts | later (P04 / P10) |
| 15 | Shell and ProjectShell headers duplicated | later (P04) |
| 16 | project.yaml repeats the "open tasks of this project" subquery 6 times | later (P16 / performance) |
| 17 | Trivia: set_task_color isn't atomic; set_priority's redundant range check; 3 tables without an admin page | fix before the PR |

---

## Fix before the PR

### 1. The stage/state writer is put together by hand in three actions

**Places.**
- "Is this stage one of the project's" (project_stage count, task_stage get, two fails):
  `action/move_task.yaml:39-43`, `action/save_task.yaml:87-91`, `action/quick_add_task.yaml:47-51`.
- Emit the stage's events (loop over `st::stage_events`, `ob::emit`, push kind):
  `move_task.yaml:67-70`, `save_task.yaml:251-254`, `quick_add_task.yaml:139-143`.
- Dependants after a close/reopen (loop, patch, post a State line):
  `set_task_state.yaml:44,51-54`, `save_task.yaml:258-261`.
- The repeating-task refusal, the same long sentence: `set_task_state.yaml:41-43`,
  `save_task.yaml:103-105`.
- The handle map `#{ messages, notifications, followers, follower_subtypes, people, ctx }`:
  `move_task.yaml:63`, `set_task_state.yaml:46`, `save_task.yaml:244`.
- save_task merges a stage change and a state change in ~45 lines of action body
  (`save_task.yaml:80-123`, then 237-263) that no other action can reuse; P02's full form
  only adds to this.

**Fix.** In `lib/task/stage.rhai`:
- `project_stage(columns, stages, project_id, stage_id)`: returns the stage row or fails with
  "That stage isn't one of this project's".
- `refuse_repeating_close(t, next_state)`: the one sentence.
- `combine(stage_change, state_change, state_before)`: the merged `#{ patch, lines, state,
  posted }` that save_task builds by hand now.
- `write(h, t, change, old_stage, new_stage, author, action, at)`: patches, posts the ONE
  tracking message (`post_tracking`), emits the stage events, applies `dependants_after`;
  returns `#{ message_id, events, dependants }`.

move_task, set_task_state and save_task each then call `write` once; quick_add_task calls
the events part only. Scenarios assert rows, and the rows don't change, so they stay green
unchanged.

### 2. convert_to_task writes its notices and events by hand (and the event is incomplete)

**Places.**
- `action/convert_to_task.yaml:197-212` writes the "converted" notice's message_partner and
  notification rows itself. Its rule (active internal user → inbox, else email) is not
  `nt::channel`'s (`lib/mail/notify.rhai:497-505`: the user's `notification_type`). Two rules
  for one Odoo behaviour.
- `convert_to_task.yaml:242-245` emits that notice's event **without `payload.channels`**,
  while `nt::tell` (`notify.rhai:537-540`) always sets it, and `lib/outbox.rhai:9-10` says the
  processor reads `channels` to know who gets an email. P03 would not email the partners
  who should get one. This is a bug, not only a copy.
- `convert_to_task.yaml:235-237` plus `:247-252`: the Reception's email notification and its
  event, also by hand.
- Access token: `convert_to_task.yaml:181-183` duplicates `lib/task/create.rhai:8`
  `access_token()` (whose comment says "as convert_to_task writes it").
- Project fields on the task (project, company, customer, phone, sales order item):
  `convert_to_task.yaml:164-171` and `lib/task/create.rhai:21-29`.

**Fix.** Use `nt::notify(mail, cv::converted_notice(...), recipients, author, at)` with
`how: "preference"` for the notice. If Odoo really used the active/internal rule on task 224,
put that rule into `nt::channel` as a third `how` (`"internal"`) instead of a copy in the action. Add
`nt::notify_email(mail, msg_id, partner, author, at)` for the Reception (forced email
channel). Call `cr::access_token()`. Add `cr::project_fields(project, customer, line)` and use it
from both `new_task_row` and the conversion. Check: `convert_nodo.yaml` and `email.yaml`
still green; the outbox row for the notice now carries `channels`.

### 3. The notify call carries five arguments of plumbing, 16 times

**Places.** `nt::notify(table("message"), table("message_partner"), table("notification"),
nt::context(table("outbox"), table("person"), "<action>", "<how>"), msg, users, author, at)`,
which is one 200-character line: add_followers.yaml:60, convert_to_task.yaml:160,
create_todo.yaml:114, edit_activity.yaml:99, mark_activity_done.yaml:44, multi_edit.yaml:140,
post_message.yaml:74, quick_add.yaml:99, quick_add_task.yaml:126, save_task.yaml:235/246,
save_todo.yaml:214, schedule_activity.yaml:96/108, move_task.yaml:65, set_task_state.yaml:48.
`st::post_tracking` takes a second, different bundle (#1). `nt::user_of`
(`notify.rhai:491`) is the same function as `fl::user_of` (`lib/mail/followers.rhai:38`).

**Fix.** One map per action, built once:
`let mail = nt::handles(table("message"), table("message_partner"), table("notification"),
table("follower"), table("follower_subtype"), table("person"), table("outbox"), "save_task",
"preference");`. Then `nt::notify(mail, msg, users, author, at)`, `nt::followers(mail, mid, msg,
partner_ids, author, at)`, `st::post_tracking(mail, ...)`, `st::write(mail, ...)`. CRM
(`crm.lead`) and P05 (`project.project`) then use the same map. Delete `nt::user_of` and call
`fl::user_of`. 16 call sites, 2 libs, mechanical.

### 4. `board_task`: put the card actions on it; share its columns

**Places.**
- `table/board_task.yaml` is a second key over project_task (FEEDBACK.md:226). The four card
  actions are `table: task`, so the board must `await db.tasks.ref(id).load()` before every
  click and cast `$run` (`web/nodo/src/pages/ProjectBoard.tsx:116-133`); NOTES.md:179 counts
  the extra get on every click.
- Computed columns written twice, same SQL: `milestone_name`, `subtask_count`,
  `closed_subtask_count`, `is_blocked`, `partner_name`, `assignee_ids`, `can_edit`
  (`table/task.yaml:62-81, 104-108, 120-130` and `table/board_task.yaml:33-40, 60-71, 76-79,
  89-92`). `tag_ids` is written two different ways: `task.yaml:117` orders by tag name
  through `tag_links`, and `board_task.yaml:72` uses SQL ordered by id.
- Odoo's project card order is defined twice: the SQL `board_rank` (`board_task.yaml:95-98`)
  and the Rhai `st::task_cmp` (`lib/task/stage.rhai:193-209`) that the resequence uses.

**Fix.**
- Actions (before the PR): give move_task, set_task_state, set_task_priority and
  set_task_color `table: board_task`. Bodies already re-read `table("task").get(tid)`, and the
  exceptions are by action name, so nothing else changes. List them as `board_tasks`
  `row_actions` in `api/nodo.yaml`; `act()` in ProjectBoard calls `card.$run.<action>` directly.
  `tasks` keeps `save_task` (the panel and full page). The desktop row actions move from
  `page/tasks.yaml:32` to a new `page/board_tasks.yaml` (board_task has no admin page
  anyway). Rewrite FEEDBACK.md:226 to cover only the column copies. First check that
  `allow: { actions: [] }` on board_task doesn't refuse script row actions.
- Columns (spike, 1 table): `postgres: { base: task, inherit: { columns: [milestone_name,
  subtask_count, closed_subtask_count, is_blocked, partner_name, assignee_ids, can_edit,
  tag_ids, ...] } }` (`vantage-queries/references/query-tables.md`, "Form 2"). Check with
  `preview_query` as Marc that the `row` rule still narrows and that NOTIFY still updates the
  board. If it doesn't hold, keep the copies, add a "keep in step with table/task.yaml"
  comment on both sides, and make `tag_ids` read the same in both.
- Order: add a comment on both sides pointing at the other definition. `reorder-in-column`
  covers the Rhai one; `board_rank` can't run in scenario tests.

### 5. `project_stage` duplicates `project_column`, and its name is taken

**Places.** `table/project_stage.yaml` and `table/project_column.yaml` both read
project_task_type_rel with the same `project_id:type_id` id. project_stage exists only for the
"is it this project's stage" count (#1's three copies) and the scenario `set`s. Odoo has a
real `project.project.stage` model (features.md:36, "Group projects by stage",
`project_project_stage`), whose natural key is `project_stage`. P06 or the stage-grouping work
would have to rename it then.

**Fix.** Delete `table/project_stage.yaml`. `st::project_stage` (#1) counts on
`project_column`, and the scenario `set("project_stage", ...)` lines become
`set("project_column", ...)` (or move into the fixture, #10). Drop the exceptions and the
access cases that name it. If P07 needs a writable key over the rel table, name it
`project_task_type_link`.

### 6. save_task keeps its own copy of the task-write guard

**Places.** `action/save_task.yaml:46-54` (task, assignee list, inline follower query,
`acc::task_level`, two fails) duplicates `lib/task_access.rhai:146-155`
(`require_task_write`). The texts differ: "Only **P**roject users can change tasks" in
save_task, "Only **p**roject users …" in the lib, so the panel and the card refuse the same
person in two spellings. Both write the follower check inline
(`save_task.yaml:51`, `task_access.rhai:151`) instead of `fl::is_following`.

**Fix.** save_task calls `acc::require_task_write(table("task_user"), table("follower"), t,
author)` and keeps its `old_ids` read for the assignee diff. The lib uses
`fl::is_following(followers, "project.task", tid, partner)`. Pick one spelling. Update the
scenario that asserts the old text (`grep -rn "Only Project users" tests`).

### 7. The two quick adds repeat their keyword handling

**Places.**
- Colleague list and @word resolution with de-duplication: `action/quick_add.yaml:50-65`
  and `action/quick_add_task.yaml:60-74`. `q::match_user` was shared, but the loop around it
  was not.
- "Tag words → find or create → link row": `quick_add.yaml:83-88`,
  `quick_add_task.yaml:114-119`. Five more actions start from `tg::clean_names` with the same
  shape: create_todo.yaml:76, multi_edit.yaml:54, save_todo.yaml:140, save_task.yaml:179,
  convert_to_task.yaml:135.

**Fix.** `q::resolve_users(people_rows, words, skip_uid)` → `#{ users, resolved }` (the
caller passes the colleague rows). `tg::link_words(tags, links, task_id, words, lang)` for the
two quick adds now. The save_* tag diff goes into `lib/task/write.rhai` with P02 (review #10).

### 8. TaskCard is a second TodoCard underneath

**Places.**
- Menu/sheet machinery (phone, menuOpen, focusColours, sheet, long press, the
  `COLOUR_EVENT` listener, pickColour, the ⋮ trigger with the same 120-character class):
  `components/TodoCard.tsx:170-189, 298-313, 394` and `components/task/TaskCard.tsx:78-101,
  121-126, 177-206, 239-246`.
- "A picked value shows at once until the server agrees": TodoCard:141-144 and `useColorPick`
  :63-77; TaskCard:84-91 (twice, state and colour).
- Tag and assignee lists for a card: TodoCard:160-165, TaskCard:108-113.
- The avatar stack: TodoCard:~230-245, TaskCard:152-168. The initials circle is drawn in 9
  places (AssigneeCell.tsx:146, TodoCard:239, form/ChipFields.tsx:152, chatter/bits.tsx:16,
  activities/bits.tsx:26,62, activities/ActivityPopover.tsx:73, project/ProjectRow.tsx:58,
  TaskCard:160).
- Shared helpers still live in the to-do card: `openCardColours`/`COLOUR_EVENT`
  (TodoCard:57-60), `CardTagChips` (:85), the `ColorLine` re-export (:80). TaskCard and
  `ProjectBoard.tsx:18` import them from `TodoCard`.

**Fix.** Before the PR, move `openCardColours`, `COLOUR_EVENT` and `CardTagChips` into
`components/board/` and drop the `ColorLine` re-export. Before P04 (My Tasks draws both card
kinds side by side), add `components/board/CardMenu.tsx` (`useCardMenu(id)` + `<CardMenu>`
rendering the dropdown or the sheet around its children), `lib/useOptimistic.ts`,
`cardTags`/`cardPeople` in `lib/board`, and `components/Avatar.tsx` with an `AvatarStack`.

### 9. Small web copies P01 added

- Closed states again: `web/nodo/src/lib/project.ts:95` → `CLOSED_STATES` (`lib/task.ts:15`).
- Task-state constants in the project lib: `TaskState`, `MENU_STATES`, `STATE_STYLE`,
  `stateWord`, `BAR_STATES` (`lib/project.ts:8-20`) sit next to the overview helpers, while
  `STATE_LABEL`/`stateLabel` are in `lib/task.ts:6-18` (and `stateWord` ≈ `stateLabel`). P02's
  form and P04 need them: move them into `lib/task.ts` and keep one of `stateWord`/`stateLabel`.
  The server's `st::menu_states` (`lib/task/stage.rhai:12`) is the other end.
- Priority groups: `pages/ProjectBoard.tsx:34-39` and `lib/useBoardData.ts:25-30` (plus
  `PRIORITY_LABELS`, `lib/format.ts:58`). Export one list.
- Area memory (`lastArea`, `rememberArea`, `lib/project.ts:67-83`) belongs in
  `lib/routes.ts` with the area paths: App.tsx imports routes from one and areas from the other.
- The optimistic favourite star twice: `pages/ProjectsPage.tsx:64-90` (a `starred` map) and
  `pages/ProjectBoard.tsx:243-251` (`starOverride`). Use one `useFavorite(project)` hook.

### 10. Fixtures: stages inline, people a fifth time

**Places.** `tests/scenarios/project_board.yaml` sets `task_stage` / `project_stage` rows in
step `before:` blocks 21 times (lines 37-41, 108-109, 166-169, 202-203, 319-322, 422-425), with
small differences between copies (some carry `rating_*`, some don't). `tests/fixtures/
project_board.json` again carries person (5), partner (6), company (3), subtype (24) and
personal_stage (14), as convert.json, task_chatter.json, board.json and others do. Review #12
said to add the base fixture "when the first Project scenario needs people and tasks", and
this is that scenario.

**Fix.** Put the four stages and the project↔stage rows into `project_board.json` once, with
every field; a step that needs a different stage sets only that field. Create
`tests/fixtures/base.json` (people, partners, companies, subtypes, everyone's personal
columns) and use `fixtures: [base, project_board]`. Move the other fixtures over when each is
next edited.

### 17. Trivia (same PR)

- `action/set_task_color.yaml` has no `atomic: true` (set_color.yaml:9 has); harmless today
  (one write), but keep the pair alike.
- `action/set_priority.yaml:21` still checks 0-3 itself; `fd::priority_click` refuses it now.
- No admin page for `task_dependency` and `board_task` (the rebuild rule: a plain page over
  every table); `project_stage` goes with #5.

### Done before the PR (implementer, 2026-12-02)

- **#1 done.** `st::project_stage` (on `project_column`) and `st::combine` in
  `lib/task/stage.rhai`; the writer is `lib/task/write.rhai` `wr::write` (patch, ONE tracking
  message via `st::post_tracking`, the stage's events, a repeating task's next occurrence, then
  `dependants_after`), in its own file to avoid an import cycle with `lib/task/recurrence.rhai`.
  move_task, set_task_state and save_task each call it once; the repeat refusal is gone (the next
  occurrence is built, recurrence-next.md).
- **#2 done.** convert_to_task notifies through `nt::notify` (preference, with `channels`) and
  `nt::notify_email` for the Reception; `cr::access_token()` and `cr::project_fields(...)` are
  shared with `new_task_row`.
- **#3 done.** `nt::handles(...)` built once per action (`mail`); `nt::notify(mail, …)`,
  `nt::followers(mail, …)`, `st::post_tracking(mail, …)`; `nt::user_of` deleted (`fl::user_of`).
  `wr::handles(mail, …)` adds the task tables for the writer and `cr::create_task`.
- **#4 done (actions); spike tried.** The four card actions are `table: board_task`, listed as
  `board_tasks` row actions; the board calls `card.$run.<action>` (no extra get, no cast);
  desktop page `board_tasks`. Columns spike: `postgres: { base: task, inherit: { columns } }`
  read the same rows under the rule as Marc (8 = 8 on project 2), but board_task needs columns
  `task` lacks and the actions run on it, so the copies stay with "keep in step" comments on
  both sides, `tag_ids` now ordered by tag name in both, and the two order definitions point at
  each other. FEEDBACK.md updated.
- **#5 done.** `table/project_stage.yaml` deleted; `project_column` serves the checks and the
  scenarios.
- **#6 done.** save_task calls `acc::require_task_write`; the lib uses `fl::is_following`; one
  spelling everywhere: "Only project users can …" (scenarios updated).
- **#7 done.** `q::resolve_users(people, words, skip_uid)`, `tg::ids_for_words` and
  `tg::link_words` in both quick adds; quick_add_task creates through `cr::create_task`.
- **#8 done (helpers).** `openCardColours`, `COLOUR_EVENT`, `CardTagChips` in
  `components/board/cardParts.tsx`; TodoCard's `ColorLine` re-export dropped. Card hooks wait for
  P04 as planned.
- **#9 done.** Task-state constants and `PRIORITY_GROUPS` in `lib/task.ts` (`stateLabel` only);
  `lib/project.ts` uses `CLOSED_STATES`; area memory in `lib/routes.ts`; `lib/useFavorite.ts` for
  both stars.
- **#10 done for P01.** `tests/fixtures/base.json` (people, partners, companies, subtypes,
  personal columns); `project_board.json` carries the four stages, Office Design's columns and
  the cards under `board_task`; the inline stage sets are gone (`fixtures: [base,
  project_board]`). Other fixtures move when next edited.
- **#17 done.** set_task_color is atomic; set_priority's own range check removed
  (`fd::priority_click` refuses); admin pages `board_tasks` and `task_dependencies` (with
  repeats).

---

## Later

### 11. The rule exceptions keep growing (before P02)

P01 added 36 `{ type: action, ... }` lines in 11 files (`grep -c` on the diff):
quick_add_task is listed in 11 files, save_task in 11, move_task and set_task_state in 8,
set_task_priority in 4, set_task_color in 3 (task, task_user, follower, follower_subtype,
message, message_partner, notification, tag, task_tag, project, datasource/odoo.yaml:94-99).
This is review #2 step 2 (relation-based rules, writes refused by the API's `deny:` and not by
rule throws), which was due in "the first PR of Project, if the spike passes". It wasn't
attempted. P02 adds Duplicate, the full form's fields and more writers. Run the `set_color`
spike before P02 starts; until then, every new Project action is a ~10-file change.

### 12. Event payloads have no single shape (P03)

Events are built as raw maps in `lib/mail/notify.rhai:537` (channels, subject),
`action/convert_to_task.yaml:243` and `:250` (record_name; channels on one only),
`action/send_again.yaml` (dedupe, again, channels) and `st::stage_events`
(`lib/task/stage.rhai:106-119`, the `base` payload). P03's processor will parse all of them.
Fix: builders in `lib/outbox.rhai` (`notify_event`, `template_event`, `rating_event`) with the
payload described once in `notes/events.md`. Call sites stop writing maps. The convert gap is
fixed in #2 already.

### 13. Mail templates and project access live in the conversion lib (P03, P05)

- `lib/convert.rhai:66` `render` and `:114` `template_message` are Odoo mail-template
  rendering. P03 renders stage templates and rating requests with them: move them to
  `lib/mail/templates.rhai` then.
- `lib/convert.rhai:11` `pickable` is now "may I use this project", called by
  `quick_add_task.yaml:44` and `toggle_favorite.yaml:21`. Move it to `lib/project.rhai`
  (as `readable` / `usable`) when P05 adds project chatter access or P06 adds project writes.
  It is cheap enough to do in this PR.

### 14. lib/task/stage.rhai mixes three topics; two board orders (P04 / P10)

`lib/task/stage.rhai` (254 lines) holds the stage/state writer (:1-146), dependencies
(:148-187) and the card order plus resequence (:189-254). The order functions pair with
`lib/board.rhai:291-379` (`cmp`, `odoo_order`, `resequence`): two insertion sorts that
differ only in the comparator. When P10 edits dependencies, split out
`lib/task/dependencies.rhai`. When P04 sorts both kinds of card, add `lib/board/order.rhai`
with one sort that takes the comparator, plus both comparators.

### 15. Two app headers (P04)

`pages/Shell.tsx:125-129, 137-179` and `components/project/ProjectShell.tsx:43-64` each hold
the header row, the area switcher, a search box and sign-out (`db.run.sign_out` then
`onSignedOut`). P04 (My Tasks spans both areas) and CRM add a third. Fix: `components/
AppHeader.tsx` (switcher, an area-tools slot, help, sign-out) used by both shells. Also
`App.tsx` repeats `<Suspense fallback=…><ProjectOnly>` three times: one `projectRoute(el)`
helper.

### 16. Project overview counts (P16 or the performance pass)

`table/project.yaml:113-135, 186` repeats "active tasks of this project, not under a template
[, open]" in `task_count`, `open_task_count`, `closed_task_count`, `late_task_count`,
`my_open_task_count` and `is_late`; `is_late` also repeats `milestone_late` (:142). That is 9
correlated subqueries per row. The overview is within budget today (NOTES.md). When reporting
(P16) needs the same figures, use one per-project query table with `count(*) FILTER (...)`,
referenced from `project`.

### Also for the next parts (no P01 change)

- P02: `TaskForm.tsx` (463 lines) and `TodoPanel.tsx` (645) still each hold the form state,
  flush, `beforeunload` and blocker (`TaskForm.tsx:56-192`, `TodoPanel.tsx:346-416`): review
  #10's `useRecordForm` belongs in P02's first commit, before the full form adds fields.
  save_task (265 lines) gets `lib/task/write.rhai` at the same time.
- P05: chatter is still on `todo_detail` with `"project.task"` written in the actions (review
  #8). `nt::followers` already takes `#{ model, res_id }`, so with #3's `mail` map project
  chatter only needs the record table and the actions.

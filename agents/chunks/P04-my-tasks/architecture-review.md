# P04 My Tasks and All Tasks: architecture review

Reviewed 2026-12-02 by the architect, on branch `project-04-my-tasks`: `git diff HEAD` (40 files)
and the untracked files (22 new files, ~3,000 lines), compared with the whole app. Read beside
`agents/architecture-review.md`, the P01/P02/P03 reviews and `agents/README.md` Decisions.

Next parts that rely on this: P05 (project settings and sharing: more task-card columns), P08
(lists and sub-tasks), and CRM. CRM's pipeline board reuses `Board`, the card menu, `AppHeader` and
the area switcher, and adds its own nav (Pipeline, Leads, Activities…).

What P04 did well, so nobody undoes it: `useCardLookups` taken out of `useBoardData`;
`useMyColumns` taken out of TodoBoard (−184 lines) and shared with My Tasks; `useCardMenu` /
`CardMenu` and `useOptimistic` shared by TodoCard and TaskCard (P01 #8); one `Avatar` with the
chatter, chip and project-row versions on top of it; one board order lib `lib/board/order.rhai`
(P01 #14); `rec::delete_links` (P02 #14); one `AppHeader` (P01 #15, half done, see #5).

## Summary

| # | Finding | When |
|---|---|---|
| 1 | `work_card`'s rule is a third raw-SQL copy of the task rule. It can reach `todo_detail`'s rule through a relation, as `board_task` reaches `task`'s, so there is no copy | fix before the PR (30-minute check; keep the copy if it fails) |
| 2 | move_my_card repeats move_card's body; the "column is mine" check is written 6 times, and move_card's copy has no `active` test | fix before the PR |
| 3 | MyTasks and AllTasks repeat each other and ProjectBoard: panels, keys, state segments (5 copies), quick_add_task submit (3), the to-do done check (3) | fix before the PR |
| 4 | CardMenu draws the menu entries a second time beside ActionMenu, and there are two phone-sheet implementations | fix before the PR (small) |
| 5 | The nav is Project only (`ProjectNav` hard-coded in AppHeader); `Area` and `lastArea()` know two areas; two frames (Shell, ProjectShell) each with their own alert bar | nav into `AREAS` before the PR; one `AreaShell` before CRM |
| 6 | `delete_links` (task link rows) lives in `lib/mail/records.rhai` | fix before the PR (move) |
| 7 | `work_cards` sends `tag_names` on every row; no screen reads it | fix before the PR (one word) |
| 8 | `board_task` and `work_card` are two card keys over project_task. work_card has every board_task column but 3, and the computed columns are copied 3 times | later (start of P05) |
| 9 | `task`'s rule could also reach `todo_detail` through a relation, leaving one copy of the SQL | later (P05 spike) |
| 10 | "Kept" and "fresh" cards are coded 3 ways (useBoardData, MyTasks, AllTasks/ProjectBoard) | later (P08) |
| 11 | Two quick adds (QuickAdd, TaskQuickAdd); TaskQuickAdd now adds to-dos too | later (P08) |
| 12 | Optional-columns menu twice (TodoList keeps the choice, WorkList forgets it) | later (P08) |
| 13 | `lib/board.rhai` (To-do card edits) sits next to the folder `lib/board/` (shared board code) | later (before CRM) |
| 14 | Still open from earlier reviews: P03 #9 (`res_model_id: 2146` in 3 actions); TodoList.tsx 734 and TaskForm.tsx 735 lines | later, as planned |

---

## Fix before the PR

### 1. work_card's rule: a third copy of the task rule, and a way to avoid it

**Places.**
- `table/work_card.yaml:158-183`: "my to-do OR a project task Odoo lets me read", as raw SQL.
- `table/todo_detail.yaml:65-99`: "a to-do I am an assignee **or follower** of OR a project task
  Odoo lets me read", as raw SQL.
- `table/task.yaml:239-267`: the project-task half alone, as raw SQL.
- All three carry "change them together" comments. FEEDBACK.md has a new entry, "The OR of two
  relation closures, again".

**What the Step C spike rules out, and what it leaves open.** The spike (P02 review #1, "Step C
outcome") failed because (a) the rule language can't say "this OR that" outside raw SQL, (b) a
relation-only rule checks an insert against rows the insert hasn't written yet, (c) write checks
compare untyped parameters, and (d) it hid sub-tasks from scenario bodies. None of (b)–(d)
applies to `work_card`: it is read-only (`allow: { actions: [] }`, throws on every write), and its
rule never runs in scenarios anyway (the fixture carries `work_card` rows). And (a) only bites
when the OR is written in this table's own rule. `todo_detail` already holds the whole OR as
one condition. `board_task` (`table/board_task.yaml:118-126`) shows that a second key over
project_task can take another key's rule through `t.ref("row").exists()` and copy no SQL.

`work_card` = `todo_detail` minus "a to-do I only follow" (a followed to-do is never on a board,
chunk 05) minus template descendants. The one OR left ("a task, or a to-do I am assigned to")
isn't a security matter, because a follower may read that to-do through `todo_detail` anyway.

**Fix.**
```yaml
references:
  # The same row under todo_detail, whose rule (my to-dos, or Odoo's task rules) decides.
  detail: { table: todo_detail, kind: has_many, keys: { id: id } }
columns:
  # A row My Tasks / All Tasks show: a project task, or a to-do I am an assignee of
  # (todo_detail also lets a follower read a to-do; it isn't a card of theirs).
  - name: on_board
    type: bool
    expr: >-
      sql::expr("project_task.project_id IS NOT NULL OR project_task.parent_id IS NOT NULL OR EXISTS (SELECT 1 FROM project_task_user_rel r WHERE r.task_id = project_task.id AND r.user_id = {})", [if session.uid == () { 0 } else { session.uid }])
invariants:
  id:
    script: |
      table.where(|t| t.ref("detail").exists());
      table.where("has_template_ancestor", "is_not", true);
      table.where("on_board", true);
      table.before_insert(|record| throw "Cards are changed through the board's actions only");
      table.before_update(|record| throw "Cards are changed through the board's actions only");
      table.before_delete(|id| throw "Cards are changed through the board's actions only");
    exceptions: !include ../lib/access/body_checked_actions.yaml
```
- The relation chain ends: `todo_detail`'s rule uses no relation (multi-tenant.md, "Reach its own
  table through a relation"), so there is no cycle.
- If the rule refuses `where("on_board", true)` on an `expr:` column (the spike saw `in`
  refused there; `eq` is untested), move `on_board: true` into `workWhere`
  (`web/nodo/src/lib/workCards.ts:52`) for both pages. As argued above, that loses no security.
- Check it the way the spike did: count and md5 of the ids, before and after, as Mitchell, Marc
  (uid 5) and Monica (uid 6) (`run_data_script` with `session`, plus psql). Then `perf_stats` on
  My Tasks: it is one more `EXISTS` with four `IN`s, which the spike measured at 0.16 ms for the
  whole list.
- Then drop the keep-in-step lines about the rule in `task.yaml:245-247` and
  `todo_detail.yaml:77-78`. Rewrite the FEEDBACK.md entry: work_card no longer copies the rule,
  and only `task` vs `todo_detail` is left (#9).
- Give it 30 minutes. If any of the three counts differs, keep the copy and write down why here.

### 2. move_my_card repeats move_card; the "my column" check is written 6 times

**Places.**
- The check "this column is one of mine": `action/move_card.yaml:19-20` (**no `active` test**: a
  card can be moved into an archived column), `action/move_my_card.yaml:34-35`,
  `action/quick_add_task.yaml:51-54` (P04), `action/quick_add.yaml:37`,
  `action/create_todo.yaml:45`, `action/save_todo.yaml:98`. Two of them `parse_int` the user id
  and four don't.
- Reading the column's to-dos before the drop: `move_card.yaml:26-33` and
  `move_my_card.yaml:53-61` are the same loop (an `in` read of my links, `b::todos_by_id`, the
  to-do and open filter). Only the sort differs (`"todo"` vs `"task"` order).
- The rest of the move (patch my link, stamp the task, resequence from `after_id`) is the same
  in both, except for move_my_card's "dropped below a project task" step
  (`move_my_card.yaml:71-85`).

**Fix.**
- `lib/task_access.rhai`: `fn require_my_column(personal_stages, id, me)` returns the column, or
  fails with "That column is not one of yours" when it is missing, someone else's or archived.
  Call it from the six actions. move_card gains the archived-column refusal: add one step to
  `tests/scenarios/board.yaml`.
- `lib/board.rhai` (or `lib/board/column.rhai`, see #13): `fn my_column_todos(links, todo, me,
  sid, with_closed, order)`, the loop plus `ord::sorted(cards, order)`. move_card passes
  `"todo"`, move_my_card passes `"task"`.
- Keep the two actions apart. They differ in `table:` (todo vs work_card), in the link key
  (todo_user vs task_user) and in the project-task rules, and merging them would bring back a
  kind switch in one body.

### 3. MyTasks and AllTasks repeat each other (and ProjectBoard)

**Places.**
- The two lazy panels with their fallbacks: `pages/MyTasks.tsx:35-36, 306-323` and
  `pages/AllTasks.tsx:29-30, 281-298`. The `DuplicatedContext` provider: `MyTasks.tsx:257`,
  `AllTasks.tsx:218`. `onTaskDone`: `MyTasks.tsx:141-144`, `AllTasks.tsx:109-112`.
- The board keys for both kinds: `MyTasks.tsx:226-231` and `AllTasks.tsx:190-195` are the same.
  "Mark done" clicks the DOM button by `aria-label^="Mark as"` in 4 places (also
  `TodoBoard.tsx:143` and `TodoList.tsx:295`).
- The state segments: `MyTasks.tsx:159-163`, `AllTasks.tsx:130-134`, `ProjectBoard.tsx:167-172`,
  `MyTasksGallery.tsx:125`, `ProjectGallery.tsx:103`.
- Submitting a quick_add_task run: `MyTasks.tsx:391-401`, `AllTasks.tsx:172-179`,
  `ProjectBoard.tsx:215-219`. Each one starts the run, waits, calls `plainError(…, "Could not
  add the task")` and reads `{ id, events }`.
- The to-do's round done check: `components/TodoCard.tsx:155-165`,
  `components/work/WorkList.tsx:53-65`, `pages/TodoList.tsx:546-556`.
- `MyTasks.tsx:136-140` builds its own `move_my_card` run and error, next to
  `cardActions.workTodoActions().move` (`lib/cardActions.ts:78`), which does the same without
  `after_id`.

**Fix.**
- `components/work/WorkPanels.tsx`: `<WorkPanels page panelKind panelId uid order projectName
  onOpenId onClose />` holds the two lazy panels, the fallback and the `DuplicatedContext`.
- `lib/workCards.ts` (or a `useWorkCardKeys` hook): `workKeys(actionsFor, setError)` returns `{
  done, priority, colour }`. Add `clickDone(id)` next to `openCardState` /
  `openCardColours`, so TodoBoard and TodoList use it too.
- `lib/task.ts`: `stateSegments(cards)` returns `{ all, of }` for all five places.
- `lib/cardActions.ts`: `addTask(db, args)` returns `Promise<{ ok, id, events, message }>` for
  the three quick-add submits. Give `TodoActions.move` an optional `afterId`, and have MyTasks'
  `move()` call `workTodoActions(db, card).move(...)` for both kinds, or a separate
  `moveMyCard(card, …)` next to it.
- `components/DoneCheck.tsx`: `<DoneCheck done size onToggle />` replaces the three buttons. The
  aria label it keeps is the one `clickDone` looks for.
- After this, MyTasks drops from 405 lines to about 300 and AllTasks from 302 to about 230.

### 4. CardMenu draws the entries again

**Places.** `components/board/CardMenu.tsx:51-110` (dropdown) and `:114-136` (sheet) loop over
`MenuEntry[]` the same way as `components/ActionMenu.tsx:50-62` (sheet) and `:79-83` (dropdown),
plus `MenuPreview` `:93-97`. That makes four loops for one entry type. The phone sheet itself has
two implementations: `chatter/bits` `Sheet` + `SheetItem` (CardMenu) and a bottom `Dialog`
(ActionMenu). P02 review #7 planned that the card menus "render through it in P04".

**Fix.** Export `MenuItems({ entries, onLastArrowDown? })` and `SheetItems({ entries, onPick })`
from `ActionMenu.tsx`, and make ActionMenu's phone sheet the `Sheet` from `chatter/bits`, or move
`Sheet` to `components/Sheet.tsx`. CardMenu keeps only what is its own: the controlled open
state, the colour grid footer and the ↓-into-colours key. CRM's lead cards use the same menu.

### 5. The nav is built for Project only

**Places.**
- `components/AppHeader.tsx:89-115`: `PROJECT_NAV` and `ProjectNav` sit in the shared header
  file. `AppHeader`'s `newPageLabel` defaults to "New task on its own page" (`:25`).
- `components/AreaSwitcher.tsx:10-13`: `AREAS` has `{ area, label, to }` and no nav. The
  `switcher` prop is one boolean, "Project users only" (`AppHeader.tsx:33`,
  `Shell.tsx:132`).
- `lib/routes.ts:37-44`: `Area = "todo" | "project"`, and `lastArea()` returns `"project"` or
  `"todo"`, so a third area falls back to To-do.
- Two frames: `pages/Shell.tsx:127-181` and `components/project/ProjectShell.tsx:39-67` each wrap
  `AppHeader` with their own alert bar (`Shell.tsx:174-181` and `ProjectShell.tsx:58-65` are the
  same markup).

**Fix (before the PR, small).** Move the nav into the area registry:
`AREAS: { area, label, home, nav?: { to, label, match }[], allowed: (me) => boolean }[]`.
Rename `ProjectNav` to `AreaNav({ area })`, which reads `AREAS`. `lastArea()` accepts any `Area`
in `AREAS`. AppHeader computes the switcher from `AREAS.filter(a => a.allowed(me)).length > 1`
instead of taking a boolean, and `newPageLabel` loses its default (ProjectShell passes it). CRM
is then one entry.
**Later (before CRM).** `components/AreaShell.tsx`: header plus alert bar plus children, with
`area`, `search`, `extras`, `onNew`. ProjectShell becomes a thin wrapper, and Shell uses it for
its frame.

### 6. `delete_links` is in the mail lib

**Place.** `lib/mail/records.rhai:23-30` deletes a task's tag links and assignee rows. These are
task rows, not mail rows.
**Fix.** Move it to `lib/task/links.rhai` (or `lib/task/fields.rhai`) and import it in
`delete_task.yaml:44` and `delete_todo.yaml:26`.

### 7. An unused column on every card

**Place.** `api/nodo.yaml:122` lists `tag_names` in `work_cards.columns`. No web code reads it on
a work card (`lib/filters.ts:122` is the To-do list's), and each row pays a `string_agg`
subquery for it. It is still needed in `filter:` (`:125`).
**Fix.** Remove it from `columns:` and keep it in `filter:`. Then regenerate `vantage.gen.ts`.

---

## Later

### 8. One card key for both boards (start of P05)

`table/board_task.yaml` (P01) and `table/work_card.yaml` (P04) are both read-only card keys over
project_task. work_card has every board_task column except `board_rank`, `is_blocked` and
`recurring_task`, and the task half of its rule is the same. The computed columns partner,
milestone ×3, subtask counts, tag_ids, assignee_ids, can_edit and rating ×2 are now copied three
times (`task.yaml`, `board_task.yaml:33-107`, `work_card.yaml:58-139`, with a keep-in-step note
at `work_card.yaml:58-59`). Every new card column in P05 or P08 would be written three times.

**Fix.** Add the 3 columns to work_card. Move the four task card actions (move_task,
set_task_state, set_task_priority, set_task_color) to `table: work_card`; their bodies already
re-read `task`. List them in `work_cards.row_actions`. ProjectBoard reads `work_cards` filtered by
`project_id`. Delete `board_task.yaml`, `page/board_tasks.yaml` and the `board_tasks` entity. Move
the `project_board.yaml` scenario and fixture records from `board_task` to `work_card`. This
also removes half of the new FEEDBACK entry "A row action runs only on its action's own table":
My Tasks' task clicks no longer need a `get`, and only the to-do clicks do. About 15 files.
Do it right after #1, before P05 adds columns. Not in this PR: it changes P01's board and its
scenarios.

### 9. task's rule through todo_detail (P05 spike)

After #1, the task-rule SQL exists twice: `task.yaml` and `todo_detail.yaml`. `task` could
become `t.ref("detail").exists()` plus `where("project_id", "is_not", ())`. Unlike work_card,
`task` is written. Every writer is on the shared exception list, so the Step C insert problem
(b) shouldn't arise, but the spike must show that no write path runs the rule: admin pages, MCP
views, `save_task`'s write checks. It must also show that `board_task` (→ task → todo_detail)
still narrows correctly. If both hold, one copy of the task rule is left. If not, record the
reason in NOTES.md and keep two copies.

### 10. Kept and fresh cards, three ways (P08)

`lib/useBoardData.ts:37-81,125-140` keeps a ticked card at its position and fresh cards per
column. `MyTasks.tsx:75-107` keeps a set and uses `top()`. `AllTasks.tsx:77,118` and
ProjectBoard keep fresh cards only. Fix: one `useKeptFresh(filterKey)` hook that returns `{ keep,
addFresh, arrange(column, cards) }`.

### 11. Two quick adds (P08)

`components/QuickAdd.tsx` (To-do, 153 lines) and `components/task/TaskQuickAdd.tsx` (189). Since
P04, TaskQuickAdd adds to-dos too (My Tasks with "To-do" picked), still with the placeholder
"Task title…" (`TaskQuickAdd.tsx:112`). Fix: one `QuickAdd` with `label`, `placeholder`,
`assignees` and `picker`, and the To-do board using it. Until then, pass the placeholder from
MyTasks.

### 12. Optional-columns menu twice (P08)

`pages/TodoList.tsx:40-59, 350-370` saves the choice under `nodo.list.columns`.
`components/work/WorkList.tsx:24-29, 261-289` forgets it on reload. Fix:
`useOptionalColumns(key, options)` plus `<OptionalColumnsMenu>`, shared by both lists and CRM's
lead list.

### 13. lib layout: `lib/board.rhai` next to `lib/board/` (before CRM)

`import "board"` is To-do's card edits, its order wrapper, `todos_by_id` and `resequence`.
`import "board/order"` is shared. CRM's pipeline needs `resequence` and the order, but not the
to-do edits. Fix: move `resequence`, `todos_by_id` and #2's `my_column_todos` to
`lib/board/column.rhai`. Rename the rest to `lib/todo/fields.rhai`, which has about 20 importers,
so it is a mechanical change. `lib/task/stage.rhai` still mixes stage moves, dependants and the
column read (P01 #14, rest).

### 14. Still open from earlier reviews

- P03 #9: `res_model_id: 2146` in `create_todo_from_anywhere.yaml:67`,
  `schedule_activity.yaml:74` and `restore_activity.yaml:32`, beside the `odoo_model` lookup. P04
  didn't touch activities, so this stays for the first chunk that edits them.
- P02 #13: `TaskForm.tsx` has 735 lines. `TodoList.tsx` has 734, and #3's `DoneCheck` and #12
  shrink it a little (P08).
- P01 #15: one header, but still two frames (#5, later part).
- P01 #8 and P02 #7 are done for the hooks, but the menu rendering is not (#4).

## Done

Applied 2026-12-02 by the implementer (same branch, not committed). Checks after: test_run green
(board.yaml 55 steps with the new refusal, my_tasks.yaml 8), access_test_run 245 green and
clean, strict `vantage-server:1.16.6 test --strict` exit 0, vitest 193 / tsc / build green; My
Tasks, All Tasks, /todo and /project/1 opened in an isolated tab (first card 207–218 ms each,
the Project nav marks the page, the switcher shows, the card menu lists Archive / Duplicate /
Delete).

- **#1 done, the copy is gone.** `table/work_card.yaml`: `references: detail → todo_detail`,
  rule `t.ref("detail").exists()` + `has_template_ancestor is_not true` + `on_board` (an `expr:`
  column; `where("on_board", true)` is accepted in the rule). Same ids before and after, by psql
  over the rendered conditions: Mitchell 176 (md5 f4c6629e…), Marc 146 (7e2e8917…), Monica 113
  (af8c23ad…), all equal. Marc's whole list 0.17 ms → 0.30 ms (EXPLAIN ANALYZE, best of 3); My
  Tasks still draws its first card in about 0.2 s. Keep-in-step lines dropped from task.yaml and
  todo_detail.yaml; FEEDBACK.md entry rewritten (only task vs todo_detail is left, #9).
- **#2 done.** `lib/task_access.rhai` `require_my_column` (missing, someone else's or archived),
  called by move_card, move_my_card, quick_add_task, quick_add, create_todo and save_todo;
  `lib/board.rhai` `my_column_todos(links, todo, todo_by_id, me, sid, with_closed, order)` used by
  move_card ("todo") and move_my_card ("task"). New step in `tests/scenarios/board.yaml`
  (other-users-column): a drop on one of my archived columns is refused. The actions stay apart.
- **#3 done.** `components/work/WorkPanels.tsx` (lazy panels, fallback, DuplicatedContext);
  `lib/task.ts` `stateSegments()` in ProjectBoard, MyTasks, AllTasks and both galleries;
  `lib/cardActions.ts` `addTask()` (3 submits), `moveMyCard()` and `TodoActions.move(…, afterId)`,
  `workKeys()` (D / 0-3 / C for mixed boards); `components/board/cardParts.tsx` `clickDone()`
  used by TodoBoard, TodoList and workKeys; `components/DoneCheck.tsx` in TodoCard, TodoList and
  WorkList. The repeating-task toast moved into WorkCard. MyTasks 405 → 355 lines (9.0 → 6.8 KB
  chunk), AllTasks 302 → 266 (6.8 → 4.9 KB).
- **#4 done.** `ActionMenu.tsx` exports `MenuItems` (with `onLastArrowDown`) and `SheetItems`;
  ActionMenu's phone sheet is now the one `components/Sheet.tsx` (moved out of chatter/bits,
  which re-exports it). CardMenu keeps only its open state, the colours and ↓-into-colours.
- **#5 done (nav part).** `AREAS` holds `{ area, label, home, nav, allowed(me) }`; `AreaNav` reads
  it (ProjectNav gone); the switcher shows when more than one area is allowed (no boolean prop);
  `lastArea()` accepts any key of `AREA_KEYS`; `/` goes to the area's home from AREAS;
  `newPageLabel` has no default (ProjectShell passes it). `AreaShell` waits for CRM as planned.
- **#6 done.** `delete_links` moved to `lib/task/links.rhai` (delete_todo, delete_task import it).
- **#7 done.** `tag_names` dropped from `work_cards.columns` (kept in `filter:`).

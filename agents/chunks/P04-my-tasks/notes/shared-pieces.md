# Shared pieces P04 needs (the "later (P04)" items of the P01-P03 reviews)

My Tasks is the first screen that draws to-dos and project tasks side by side, so the items the
reviews parked "for P04" are due now. Each is a move or a merge, not a redesign: To-do and the
project board look and behave as before (their web tests and scenarios stay green unchanged).

## What Vantage already does

Nothing here is Vantage's: these are our React components and Rhai libs.

## Items

| # | from | what | where it goes |
|---|---|---|---|
| 1 | P01 #15 | Two app headers (`pages/Shell.tsx`, `components/project/ProjectShell.tsx`) | `components/AppHeader.tsx`: area switcher, an area-nav slot (Project: Projects · My Tasks · All Tasks), New slot, search slot, person, Sign out. Both shells use it. `App.tsx`'s repeated `<Suspense><ProjectOnly>` becomes one `projectRoute(el)` helper |
| 2 | P01 #8 | Card menu / sheet machinery twice (TodoCard, TaskCard), optimistic values three times, the initials circle in 9 places | `components/board/CardMenu.tsx` (`useCardMenu(id)` + `<CardMenu>`, rendered through P02 #7's `ActionMenu`), `lib/useOptimistic.ts`, `cardTags` / `cardPeople` in `lib/board`, `components/Avatar.tsx` + `AvatarStack` |
| 3 | P01 #8 | the kind label line (new) | `components/board/KindLine.tsx`: lock + "To-do", or folder + project name, "↳ Parent" for a sub-task; used by both cards on My Tasks and All Tasks only (the To-do board and a project board don't show it) |
| 4 | P01 #14 | Two board orders and two insertion sorts | `lib/board/order.rhai` (move-in-my-columns.md); `lib/task/dependencies.rhai` waits for P10 |
| 5 | P02 #14 | Two keys per link table (`todo_user` / `task_user`, `todo_tag` / `task_tag`) | Keep both keys in P04 (each carries its kind's guard; `move_my_card` picks by kind). Share `rec::delete_links` between delete_todo and delete_task. Merge to one key only when the write-only rules go (review #2 Step A, declined for now) |
| 6 | P03 #9 | `res_model_id: 2146` hard-coded in 3 actions | Only if P04 touches activities. It doesn't (activities on cards are read-only), so it stays with P05 |
| 7 | (new) | `useBoardData`'s personal-columns part | `lib/useMyColumns.ts`, shared by `TodoBoard` and `MyTasksBoard` (columns, folds, ensure_my_columns, column tools) |

Card actions by kind, routing in one place: `lib/cardActions.ts` (`done`, `priority`, `colour`,
`move`) takes a `work_card` and calls the to-do or task action; My Tasks and All Tasks use it.

## How it is checked

The existing web tests (To-do board, project board, cards, menus) unchanged and green; the
gallery's board sections look the same; the architect's review of P04 confirms no copies.

# The column's ⋯ menu on a project board, Fold, who gets what, phone

## What Vantage already does
- Nothing to build: the menu is To-do's `ColumnMenu` (web, shadcn dropdown), Fold is a browser
  state the shared `Board` already remembers per `foldKey` ("project.<id>.<uid>", P01).

## What the user sees (Odoo)
Hovering a column header of a project board shows "⋮" next to "+": **Fold, Edit, Delete**
(shots/04-odoo-column-menu.png). A project user sees only Fold (Edit/Delete need the manager
group when grouped by stage). Fold is a view state (`group.js:toggle`, nothing written; the
stage's `fold` is the Edit dialog's "Fold by Default"). Folded columns are strips with the name
and count; a click unfolds. On a phone Fold is hidden.

## What the original's code does
- `project_task_group_config_menu.js`: `canEditGroup` / `canDeleteGroup` =
  `!isGroupedByStage || isProjectManager`; `deleteGroup` goes straight to the model's
  `_unlinkGroups`, which opens the delete wizard for `stage_id` (notes/delete-and-archive.md).
- `project_task_kanban_renderer.js:canCreateGroup`: the add-column tile only on a project's board
  (`default_project_id`) grouped by stage, and only for managers.

## What the database shows
Nothing (a menu; Fold writes nothing: same check as To-do's chunk 07).

## Anti-patterns
- Hover-only menu (invisible on touch and to the keyboard): ours always visible and focusable, as
  To-do's.

## Our design
- `ProjectBoard.tsx` passes `columnMenu` when grouped by Stage: To-do's `ColumnMenu` with
  `Fold` always; `Edit…`, `Move left`, `Move right`, `Delete…` only when `me.can_manage_columns`
  (groundwork.md). A project user's menu holds Fold only (a one-item menu is still the menu, so
  the header looks the same for everyone).
- `columnTitle`: To-do's `ColumnTitle` (double-click / Enter renames) for managers; plain title
  for others. The email / rating cue (`ColumnCue`, P01 Q-B6) stays beside it.
- `headerDrag`, `boardEnd` ("+ Add column"), `pillsEnd` ("+ Column" on a phone) only for
  managers.
- Fold remembered in this browser per project (P01 already keys folds by project); "Fold by
  default" in Edit is the saved one.
- Grouped by Priority / Deadline: no column tools (as To-do grouped by anything but columns).
- Phone: as To-do's `phone.md` (⋯ in the shown column's header with Edit / Move / Delete, sheets
  for the dialogs, no Fold).

## How it is checked
Web checks: Mitchell sees the four items, Marc sees Fold only; Fold Inbox-like column "New",
reload, still folded, `project_task_type` unchanged. No scenario (no rule).

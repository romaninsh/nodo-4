# The column's "…" menu

## What the user sees (Odoo)
Hovering a column header shows a round "⋮" button next to "+"; it opens: **Fold**, **Edit**,
**Delete** (red). Folded columns have no menu (only the unfold strip). No Archive, no
"Archive all / Unarchive all", no colour. Below the name: the activity progress bar and the
count (built).

## What the original's code does
- `kanban_header.js:configMenuProps`: "Fold" (hidden on a phone, `!utils.isSmall()`), then the
  `group_config_items` registry: Edit (`canEditGroup`) and Delete (`canDeleteGroup`).
- `project_task_group_config_menu.js`: both allowed to anyone when grouped by personal stage.

## What the database shows
Nothing (a menu).

## Anti-patterns
- The menu shows only on hover: invisible on touch and to keyboard users. Ours keeps it
  visible (a small "⋯" button), focusable, and on the phone in the column's header.

## What Vantage already does
- Nothing specific: a web dropdown (shadcn `dropdown-menu`, already in `components/ui`).

## Our design
In `Board.tsx:ColumnView` header, after the name, a "⋯" button (aria-label "Column
actions for <name>") with: **Fold** (desktop), **Edit…** (notes/edit-column.md), **Move
left** / **Move right** (ours, notes/reorder.md; disabled at the ends), a divider, **Delete…**
(red; on my only column it opens the "can't delete" notice; notes/delete-column.md).
Renaming is on the header itself (double-click / Enter), not in the menu. Wireframe:
mockups/columns.html section 1. Shown only when the
board is grouped by my columns (not by priority, deadline or tag). The "+" quick add, the
progress bar and the count stay as built.

## How it is checked
Web check (display): every item visible and reachable by keyboard; Delete disabled on a single
column.

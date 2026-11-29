# My columns on the phone

## What the user sees (Odoo)
On a small screen Odoo shows one column at a time, swiped sideways; the column menu has Edit
and Delete only (Fold is hidden, `kanban_header.js` `isVisible: () => !utils.isSmall()`); the
add-column tile shows the title "Add Personal Stage". Dragging columns by touch is awkward.
(Read from the code; the phone layout wasn't opened in the browser this round.)

## What the original's code does
Same actions as on the desktop (notes/add-column.md, edit-column.md, delete-column.md,
reorder.md); only Fold is removed.

## What the database shows
Same writes as on the desktop.

## Anti-patterns
- Reordering by long-press drag on a phone is fiddly. Ours: Move left / Move right.

## What Vantage already does
Nothing: the phone layout is ours (chunk 01, `keyboard-and-phone.md`: pill strip with counts,
swipe, one column at a time, 44 px targets).

## Our design
- The pill strip ends with a "+ Column" pill that opens the add input (full width, at the top
  of the board; Enter adds and selects the new column).
- The shown column's header has the "⋯" menu with Edit…, Move left, Move right, Delete… (no
  Fold: one column is shown anyway). A double-tap on the column name renames in place (Q-C3),
  with ✓ and × buttons big enough to tap. Wireframe: mockups/columns.html section 8. Edit and the delete confirmation open as bottom sheets
  (the existing dialog component in its phone form).
- The pill order follows `sequence`, so a move shows at once.

## How it is checked
Web check at 390×844: add, rename, move and delete a column; the pill strip follows.

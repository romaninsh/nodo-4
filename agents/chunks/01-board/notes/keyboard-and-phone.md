# Keyboard and phone (ours, accepted 2026-11-28)

Our improvement, checked against Odoo's own keys so people who use both apps don't get
surprises. Odoo's keys read from `web/static/src/views/kanban/kanban_renderer.js` (useHotkey),
the `data-hotkey` attributes in `web/static/src` and `project_todo/static/src`; the phone
behaviour from the same renderer and `kanban_record.js`. The user's Odoo window was not resized.

## What Vantage already does

- Nothing for keys or touch: this is all in the web client (`web/todo/`). The actions it calls
  exist (`quick_add`, `toggle_done`, `move_card`, `set_priority`).

## Odoo's keys today (To-do kanban and list)

| key | Odoo does |
|---|---|
| Alt (held) | shows the hotkey letters over buttons |
| Alt+C | New (opens the quick add in the first column) |
| Alt+S / Alt+J | Save / Discard while a list row or the quick add is being edited |
| Alt+B | back (breadcrumb) |
| Alt+H | home menu |
| Alt+Shift+T | "Add a To-Do" from anywhere (chunk 04) |
| Alt+D | in the to-do form: show/hide the chatter (chunk 02) |
| Ctrl+K | command palette |
| Arrow keys | move the focus between cards (up from the first card goes to the search box) |
| Enter | open the focused card |
| Space / Shift+Space | select the focused card / extend the selection |
| Esc | close the quick add, a dialog, a dropdown; discard a list row |
| typing right after the view opens | goes into the search box (it has the focus on load) |

Odoo uses no plain-letter shortcuts on the board: only Alt-combinations, arrows, Enter, Space,
Esc.

## Our keys (board and list)

Single keys work only when the focus is not in a text field.

| key | ours | clash check |
|---|---|---|
| N | quick add in the focused card's column (else the first column); focus in the title | Odoo: typing "n" goes to search. Accepted difference; "/" still reaches search |
| Alt+C | the same as N (Odoo's key, kept for people who use both) | same as Odoo |
| / | focus the search box | Odoo: none |
| Arrow keys | move between cards; Left/Right to the nearest card of the next column; Up from the top card goes to the search box | same as Odoo |
| Enter | open the focused card (the form, chunk 02; a drawer until then) | same as Odoo |
| D | toggle done on the focused card (`toggle_done`) | Odoo: none (Alt+D is the form's chatter; we don't take Alt+D) |
| 0 1 2 3 | set the focused card's priority (`set_priority` with `exact: true`) | Odoo: none. Ours (Q13, answered: yes) |
| Shift+Left / Shift+Right | move the focused card to the previous / next column (`move_card`, top of that column; folded columns are skipped) | Odoo: none. Ours (Q13, answered: yes) |
| Space | select the focused card (list and multi-edit) | same as Odoo |
| Esc | close the quick add, the drawer, a menu | same as Odoo |
| ? | show this list of keys | Odoo: none |

We take no Ctrl or Cmd shortcuts (the browser's), and no other Alt shortcuts.

## Phone

Odoo on a small screen (`uiService.isSmall`): cards can't be dragged (`canUseSortable` false),
a long press selects a card, folded columns still show as columns, the done button is larger
(`todo_done_checkmark.xml`, mobile variant).

Ours (accepted): one column at a time, full width; the column strip at the top (names and
counts, the current one highlighted; tap to jump); swipe left/right on the board to go to the
next/previous column (a horizontal swipe of more than 60 px that starts on the board, not on a
card's stars or check); cards keep the "Move to" menu instead of dragging; long press selects
(as Odoo); targets at least 44 px; the quick add pinned at the bottom of the screen ("+" in the
column's header). The prototype already has the strip and the "Move to" menu; swipe and the
pinned quick add are new.

## Anti-patterns

- None in Odoo here; this is ours. The one deliberate difference is the plain "N" (Odoo sends a
  typed "n" to the search box).

## Our design

- Web: one `useBoardKeys()` hook on the board and list pages (keydown on the page, ignored while
  the target is an input, textarea or contenteditable), the focus kept on the card element
  (`tabIndex=0`, visible focus ring), `?` opens a small "Keyboard shortcuts" dialog.
- `set_priority` gets `exact: true` (also used by group-by-priority drops and the list's
  multi-edit, see `search-filters-groupby.md`).
- Phone: `useSwipe()` on the board container; the column strip scrolls the current pill into
  view.

## How it is checked

On the web screen (vantage-web Playwright tests through `web_run`): each key on a focused
card, keys ignored inside the quick add field, swipe at 390×844. No scenario (no rule of its
own; the actions it calls have theirs).

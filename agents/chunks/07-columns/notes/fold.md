# Fold and unfold a column

## What the user sees (Odoo)
- Column "…" → **Fold**: the column becomes a narrow strip with its name written vertically
  and "(n)"; a click on the strip (two little arrows) unfolds it. Not offered on a phone.
- On page load, columns with `fold = true` (Done, Cancelled) start as strips; every other
  column starts open.
- A drop on a folded strip moves the card there (built, chunk 01).

## What the original's code does
- `kanban_header.js:configMenuProps` "toggle_group" → `group.js:toggle`, which only changes
  the view's config (`_updateConfig(..., { isFolded })`, `reload: false`). No server call.
- The initial state comes from the server's `__fold` = the stage's `fold`.
- `fold` itself is written only from the Edit dialog's "Fold by Default"
  (notes/edit-column.md).

## What the database shows
Folded Inbox (stage 5) from the menu: `fold` stayed NULL and `write_date` unchanged; after a
reload Inbox was open again.

## Anti-patterns
- Folding is forgotten on every reload, so a person who folds "Later" each morning does it
  again tomorrow. Ours remembers it in the browser (Q-C5).

## What Vantage already does
- Nothing to write: a web view state. (Remembering per browser would sit beside the list's
  optional columns, already kept in localStorage by `lib/settings.ts`.)

## Built today (chunk 01)
`Board.tsx`: `unfolded` set; a folded-by-default column opens on click and shows a "fold"
link to fold it again. An open column (Inbox…Later) **can't** be folded.

## Our design
- The column menu's **Fold** (notes/column-menu.md) folds any open column; the strip's click
  unfolds. Board state: one `folded` override map (column id → true/false) over the saved
  `fold`, replacing the `unfolded` set. Drop the separate "fold" link.
- Q-C5 answered: **remember** the override map in this browser (localStorage, keyed by the
  person's uid, beside the list's optional columns in `lib/settings.ts`). An entry is dropped
  when its column is deleted, or when it equals the saved `fold` (so a later "Fold by
  default" change shows). "Fold by default" (Edit dialog) is the saved one.
- No action, no scenario.

## How it is checked
Web check: fold Inbox, reload; Inbox is still folded; `project_task_type` unchanged.

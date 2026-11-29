# Chunk 07 questions

## Open

- Q-C1 (Delete a column: confirm?): open http://localhost:8070/odoo/to-do, hover a column
  header, ⋮ → Delete. Odoo deletes the column at once, with no question, and quietly moves its
  to-dos into the column before it (or the next one if it was the first). Ours: ask first,
  "Delete column "This Week"? Its 3 to-dos move to "Today"." with Delete / Cancel? (A small
  new dialog: needs a wireframe.) The alternatives: delete at once like Odoo, or delete at
  once with an "Undo" toast. Recommended: ask first.
- Q-C2 (Project tasks in a deleted column): the same columns hold your Project tasks (Project
  app → My Tasks groups by them; Mitchell has Project tasks in every column but Cancelled).
  When Odoo deletes a column it moves those too, to the same column as the to-dos. nodo-4
  never writes Project tasks. A: move your own placement row of those tasks as well (the task
  itself isn't changed, exactly as Odoo does); B: refuse the delete while Project tasks sit in
  the column ("This column also holds 4 Project tasks; move them in Odoo's Project app
  first"). Screen: http://localhost:8070/odoo/to-do and, side by side, Project → My Tasks.
  Recommended: A (with B almost every default column can't be deleted).
- Q-C3 (Edit dialog): ⋮ → Edit on any column. Odoo's dialog has Stage Name, "Rotting in N
  days" and "Fold by Default". "Rotting in" does nothing for to-dos (it only works on Project
  stages). Ours: a dialog "Edit column" with Name and "Fold by default", Save / Discard (new
  screen: needs a wireframe)? Alternatives: also allow renaming by double-clicking the column
  name on the board (ours), or keep "Rotting in" for familiarity. Recommended: Name + Fold by
  default only, no inline rename.
- Q-C4 (Move-or-archive wizard): our plan for this part promised a "move or archive" wizard.
  Odoo To-do has none for your columns: that wizard (archive the tasks, or delete) appears
  only for Project stages. To-do can't archive a column either. Leave both out, as in Odoo?
  Or add a choice to the delete question: "Move its to-dos to Today" / "Archive its to-dos"?
  Screen: ⋮ on any column (Fold, Edit, Delete only). Recommended: leave out.
- Q-C5 (Fold remembered?): ⋮ → Fold on Inbox, then reload the page: Odoo opens Inbox again.
  Only "Fold by Default" in Edit is saved. Ours: Fold from the menu for any column (today only
  Done and Cancelled can be folded again), and should nodo-4 remember what you folded in this
  browser until you unfold it? Recommended: remember it in this browser.

## Answered

## Postponed

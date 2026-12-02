# Chunk P07 questions

## Open

### Q-P7-1. Columns shared between projects: what may a change on one board do?
Screen: Odoo http://localhost:8070/odoo/project/1/tasks (Office Design), column "Done" → ⋮ →
Edit: the Projects field lists 11 projects. In the demo, New, In Progress and Done are one
column each, used by 12 projects (Cancelled by 7). Renaming "New" on Office Design's board, or
switching on "Fold by default", or moving it, changes it on all 12 boards.
- (a) As Odoo: a change applies to every project using the column, and nodo says so first,
  under the name in the Edit dialog: "Also used by Research & Development, Renovations and 9
  other projects. Changes here show on all of them."
- (b) Split it: the first change on one board gives that project its own copy of the column
  (and moves its tasks to the copy). The other projects keep theirs. Moving the tasks writes
  every task again (many rows), and Odoo then shows two "New" columns in reports.
- (c) Shared columns can't be changed from a board, only from a list of all columns later
  (Configuration, P17).
Recommended: (a). Linking a column to more projects, or taking it off one, stays out of the
board's dialog (the note is read-only); that comes with the list of all columns in P17.

### Q-P7-2. Removing a column that still holds tasks
Screen: Odoo, on project 20 "AnalystP07: columns", column "Tests" (2 tasks) → ⋮ → Delete. Odoo
can't delete it: it offers "Archive Stages", which archives the column and every task in it, in
every project that uses the column. On Office Design's "In Progress" that would archive the
18 open tasks of 5 other projects as well.
- (A) As Odoo: archive the column and all its tasks everywhere; nodo's question says how many
  tasks in how many other projects ("This also archives 18 tasks in 5 other projects").
- (B) This project only: archive this project's tasks in the column and take the column off
  this board. Other projects keep the column and their tasks. When no other project uses it,
  this is exactly Odoo's archive.
- (C) Move the tasks to the column before it (as To-do does), then delete the column. Each
  moved task counts as a stage change (history line, and an email to the customer when the
  column it lands in sends one).
Recommended: (B).

### Q-P7-3. Getting an archived column back
Screen: Odoo http://localhost:8070/odoo/task-stages/51 (the archived "Tests"): ⋯ → Unarchive
asks "Would you like to unarchive all of the tasks contained in these stages as well?". On the
board there is no way back.
- (a) An Undo button in the message right after archiving (the column and exactly the tasks it
  archived come back); the list of archived columns with Restore comes with P17 (configuration).
- (b) Also a "Show archived columns" switch on the board now, with Restore on each.
- (c) As Odoo: no way back from the board in P07; only P17's list.
Recommended: (a). Restore from that later list brings back only the tasks the archive took,
not tasks someone had archived on their own before.

### Q-P7-4. Ready-made column sets on an empty board
Screen: Odoo http://localhost:8070/odoo/project/18/tasks (a project with no columns), "See
examples": 12 sets (Software Development: Backlog, Specifications, Development, Tests,
Delivered; Agile Scrum; Consulting…), "Use This For My Project" adds them all. In nodo every
new project already starts with four columns (your Q-P6-1), so an empty board only happens for
projects made in Odoo.
- (a) Leave it out: an empty board shows "+ Add column" only.
- (b) Offer the same 12 sets (our own wording) on an empty board.
Recommended: (a).

## Decided by an earlier answer (say if you want otherwise)

- Turning customer ratings on or off on a column: when it is the first column of the company to
  ask for ratings (or the last to stop), Odoo also shows or hides "Rating" in everybody's
  follow preferences. nodo won't change that company-wide setting, as you decided for the
  task features in Q-P6-2 ("affects that project only").
- Fields left out of the Edit dialog: SMS, "Rotting in N days" and ratings "On a periodic
  basis" (all on the "Around the request" list; periodic ratings need a schedule, which nodo
  doesn't run). A column already set to periodic shows that as a line and keeps it.
- Who: only project managers add, change, reorder and remove columns, as in Odoo; everyone can
  fold a column on their own screen.

## Answered

By the user on 2026-12-02 (as recommended), with Odoo's project 20 board and the wireframe open:

- Q-P7-1: **as Odoo**: a change applies to every project using the column; the Edit dialog says
  "Also used by …". Linking/unlinking projects waits for P17.
- Q-P7-2: **this project only**: archive only this project's tasks in the column and take it off
  this board; if no other project uses it, that is Odoo's archive.
- Q-P7-3: **Undo right after**, bringing back exactly the tasks it archived; the archived-columns
  list comes with P17.
- Q-P7-4: **leave the ready-made column sets out.**
- The "decided by an earlier answer" items stand (not overturned).
- The wireframe was not explicitly approved: the user interrupted to send P06 security fixes
  first. Ask for approval before building P07.

## Postponed

# P06 questions

Open the screen named in each before asking. Odoo screens: an isolated tab signed in as
Mitchell Admin. Project 18 "AnalystP06: new project, no columns" was made in Odoo's New project
dialog for these questions (customer Ready Mat, Billable on, Dec 7 → Dec 31).

## Open

### Q-P6-1. A new project has no columns. What should nodo do?
Screen: Odoo http://localhost:8070/odoo/project/18/tasks (the board of a project just made
with "New Project": "No stage yet, let's create some!"), and mockups/new-project.html.
Odoo's New project dialog creates a project with no columns, then opens its empty board. In
nodo, adding columns to a project comes in a later part, so a new project would have a board
nobody can use yet. When Odoo creates a project any other way (for example from a picker), it
gives it four columns: New, In Progress, Done, Cancelled (folded).
- (a) As Odoo's dialog: no columns; land on the project's page, with "Add columns" coming later.
- (b) Give every new project Odoo's four columns (New, In Progress, Done, Cancelled) and land on
  its board, ready for tasks.
- (c) Let the manager pick a starting set in the dialog (Odoo's examples: "Software
  development", "Agile scrum", "Consulting"…, or the four above) and land on the board.
**Recommendation: (b)**: the project is usable at once, and the rows are the ones Odoo itself
writes for a new project's default columns.

### Q-P6-2. Switching a task feature off on the last project that uses it
Screen: Odoo http://localhost:8070/odoo/project/1, tab Settings, "Recurring Tasks" (Office
Design is the only project with it on).
In Odoo, when the last project switches off Recurring tasks (or Task dependencies, or
Milestones), Odoo hides that feature for the whole company, everywhere, and switches it back on
when a project uses it again. Office Design is the only project with recurring tasks, so
switching it off there would hide recurring tasks in Odoo for everyone. (Removing the last
customer from shared projects does the same for customers' access to shared tasks.)
- (a) As Odoo: nodo flips the company-wide switch too, and the confirmation says so ("This is
  the last project using recurring tasks: they'll be hidden for everyone.").
- (b) nodo changes only the project; the feature stays available company-wide (Odoo shows the
  option on every project even when none uses it).
- (c) nodo refuses to switch off the last project using a feature ("Recurring tasks are only
  used here: switch them off in Odoo").
**Recommendation: (b)**: changing what everyone sees is a company setting, not a project edit;
nothing breaks when the option stays visible. (c) sends people to Odoo, which the screens never
mention.

### Q-P6-3. The customer and "Billable"
Screen: Odoo http://localhost:8070/odoo/project/18, tab Settings, "Billable"; then untick it
(don't save): the Customer field disappears.
In Odoo the customer of a project means "who to bill": the Customer field shows only while
Billable is on, picking a customer switches Billable on, and switching Billable off removes the
customer, the sales order item and the links of its timesheets to sales orders. Billing is the
Sales part.
- (a) As Odoo: a Billable switch on the Settings tab; switching it off removes the customer
  (asking first).
- (b) Customer always shown; picking one switches Billable on, as Odoo does; Billable is shown
  but can't be changed here until the Sales part.
- (c) Customer always shown and Billable left alone (Odoo would then show a customer on a
  project it treats as not billable).
**Recommendation: (b)**: the customer is editable everywhere, the rows match Odoo's, and nothing
of Sales is changed from a project screen.

### Q-P6-4. Duplicate a project: now, or with templates?
Screen: Odoo, a project's form ⋮ menu (http://localhost:8070/odoo/project/3): Duplicate.
Duplicate copies the project with all its tasks, followers, team, tags and milestones. Creating
a project from a template (a later part) is the same copy.
- (a) In this part.
- (b) With project templates (the later part), built once for both.
**Recommendation: (b)**.

### Q-P6-5. Create a project while converting a to-do
Screen: nodo, a to-do's "Convert to task" dialog; Odoo: a to-do's Convert to Task, type a new
name in Project: "Create …" is offered.
Today nodo's convert dialog offers existing projects only (your answer in the To-do app:
"creating projects belongs to the Project area").
- (a) Project managers get "New project "…"" in the picker: it opens the New project dialog,
  then carries on converting into the new project.
- (b) Keep existing projects only.
**Recommendation: (a)**: it is what Odoo offers there, and the same New project dialog.

### Q-P6-6. A project's colour
Screen: Odoo http://localhost:8070/odoo/project, a project card's ⋮: the colour dots.
Odoo colours project cards. nodo's projects overview is a list without colours (your choice in
the first Project part), so a colour would show nowhere.
- (a) Leave it out.
- (b) A colour picker on the project page and a coloured edge on the overview row.
**Recommendation: (a)**.

### Q-P6-7. Unarchiving a project brings back tasks archived before
Screen: Odoo http://localhost:8070/odoo/project/3 (Renovations: "Room 2: Paint" was archived on
its own), ⋮ Archive, then Unarchive (don't do it; this is what Odoo does).
Archiving a project archives all its tasks. Unarchiving brings ALL of them back, including tasks
that were archived on their own before.
- (a) As Odoo, and the confirmation says so: "Renovations and all its tasks come back, including
  1 archived before."
- (b) Bring back only the project; its tasks stay archived until unarchived one by one.
**Recommendation: (a)**: the rows match Odoo; the sentence removes the surprise.

### Q-P6-8. Changing a project's company
Screen: Odoo http://localhost:8070/odoo/project/3, tab Settings, Company.
Only people working for more than one company see it. Changing it moves every task of the project
to that company, removes assignees (and a manager) who don't work there, and is refused when the
customer belongs to another company.
- (a) Editable, with all of that, and a confirmation naming what changes ("2 assignees who
  don't work for My US Company are removed from its tasks").
- (b) Shown but not editable in nodo for now.
**Recommendation: (a)**.

## Answered

By the user on 2026-12-02 (all as recommended), with Odoo's project 18 and the wireframes open:

- Q-P6-1: **four default columns** (New, In Progress, Done, Cancelled); land on the board.
- Q-P6-2: **switching a task feature off affects that project only**; no company-wide flip.
- Q-P6-3: **customer always shown**; picking one switches Billable on; Billable read-only until Sales.
- Q-P6-4: **duplicate a project with templates (P15)**, not in P06.
- Q-P6-5: **"New project …" in the convert picker, for managers**, using the New project dialog.
- Q-P6-6: **no project colour.**
- Q-P6-7: **unarchive as Odoo**, the confirmation saying tasks archived on their own come back too.
- Q-P6-8: **company editable with a confirm** saying what changes, Odoo's effects.
- Wireframes `new-project.html` and `project-page-edit.html`: **approved**; PNGs saved beside them.

# P02 questions

## Open

### Q-F1 Where does "New task" lead? (screens: Odoo `/odoo/project/1/tasks/new`, shot 01; nodo's Office Design board)

In Odoo, New on a board opens the quick add in the first column; New on a task's form opens a
blank full form. nodo's board already has the quick add (Add, or Edit to open the new task in the
side panel).

- (a) Keep the board's New as the quick add; add **New** on the task page (and "New task" in the
  board's menu) opening a blank full page in that project; Save creates it and you land on it.
- (b) The board's New opens the blank full page; the quick add stays on each column's "+".
- (c) No blank page: every new task starts in the quick add, then Edit.

Recommendation: (a). The quick add answers the team's "too many clicks"; the blank page is for a
task you want to describe fully from the start, as in Odoo.

### Q-F2 May a task's project be removed? (screen: Odoo, task 250, clear the Project field)

Odoo lets you empty the Project field: the task becomes a private task of its assignees (a to-do).

- (a) No: a project task always has a project; the field can only be changed.
- (b) Yes, as Odoo: it becomes a to-do of its assignees (assignees required).

Recommendation: (a). Turning a task into a to-do is rare, and doing it by emptying a field is easy
to do by mistake.

### Q-F3 Tasks with time logged: may their project or customer change? (screen: Odoo, a task with Timesheets entries, e.g. in Office Design)

When a task with logged time moves to another project or gets another customer, Odoo moves the
time entries with it (their project, cost account, customer, sales line). Logging time belongs to
the Timesheets area, not built yet. 41 tasks have time logged.

- (a) Lock Project and Customer on those tasks for now, saying "Time is logged on this task;
  changing its project or customer comes with Timesheets".
- (b) Move the time entries as Odoo does, in this part (more work, touches accounting rows).

Recommendation: (a). Deleting such a task is refused anyway, in Odoo and here.

### Q-F4 Sub-tasks, repeats and dependencies when a task is moved, duplicated, archived or deleted (screen: Odoo, a task with sub-tasks)

Odoo carries sub-tasks along: they move to the new project, are copied with a duplicate, archived
with an archive and deleted with a delete. A duplicate also copies the repeat settings and the
"blocked by" links. Sub-tasks, dependencies and repeats get their own screens later.

- (a) Do it all as Odoo, in this part.
- (b) For now, refuse these four actions on a task that has sub-tasks, repeats or dependencies,
  saying why, until the parts for them are built.

Recommendation: (a). The rules are short and the same writer is used for each sub-task; refusing
would block everyday work on 13 tasks with sub-tasks.

### Q-F5 Archive: ask first, or undo after? (screen: Odoo, ⋮ Archive on a task, shot 06)

Odoo asks "Are you sure that you want to archive this record?" for a change that is easy to undo.

- (a) Archive at once, with "Archived. [Undo]" for a few seconds (and Unarchive on the page).
- (b) Ask first, as Odoo.

Recommendation: (a): one click less, and nothing is lost. Delete keeps its question.

## Answered

By the user on 2026-12-02, with Odoo's task 250 and the wireframe open (all as recommended):

- Q-F1: **quick add + full page**: the board's New stays the quick add; New on the task page and
  "New task" in the board's menu open a blank full page that lands on the new task after Save.
- Q-F2: **a task's project can only be changed, never removed.**
- Q-F3: **lock project and customer on tasks with time logged** (read-only with a short reason)
  until the Timesheets area.
- Q-F4: **carry sub-tasks, repeats and dependencies along as Odoo does** on move, duplicate,
  archive and delete.
- Q-F5: **archive at once, with an Undo toast.**
- Wireframe `mockups/task-page.html`: **approved**; PNG saved beside it.

## Postponed

(none)

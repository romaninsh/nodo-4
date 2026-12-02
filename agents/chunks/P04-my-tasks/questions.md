# P04 My Tasks and All Tasks: questions

Ask one at a time, with the screen named open (Odoo in its tab, our wireframes in a new tab).

## Open

- **Q-M1 (Reordering cards inside one of my columns)**: screen: Odoo's My Tasks
  (`/odoo/my-tasks`), This Week column, next to `mockups/my-tasks-board.html`.
  When you drag a card up or down inside one of your columns on My Tasks, Odoo renumbers every
  card in that column to keep your order, project tasks included. A project task has only one
  position number, shared with its project's board, so tidying your own column also reorders
  that task on the project's board for the whole team. (In our test, dragging one card in This
  Week reordered two tasks on the R&D and AGR boards.)
  - (a) do as Odoo: your order sticks exactly, and the project boards change with it;
  - (b) don't allow reordering inside a column on My Tasks: cards only move between columns,
    and each column keeps its automatic order (priority first, then the project's order);
  - (c) reorder to-dos freely; a project task moved within a column snaps back to where its
    project's order puts it (priority and the project board's position), so project boards
    never change because of your personal planning.
  Recommendation: (c). Your to-dos are yours to arrange; the project's order belongs to the
  team. Moving between your columns (Today, This Week…) works for both kinds, as in Odoo.

- **Q-M2 (Dragging on the All Tasks board)**: screen: Odoo's All Tasks board
  (`/odoo/all-tasks?view_type=kanban`, grouped by project), next to `mockups/all-tasks.html`.
  In Odoo, dragging a card from one project's column to another moves the task to that project
  (with the "moved" message and, for some projects, an email to the customer). Grouped by stage
  across projects, a drop can put a task in a stage its project doesn't use.
  - (a) do as Odoo: drag between projects changes the project;
  - (b) no drag between columns on All Tasks: it is for looking across projects; you change a
    task's project or stage in its panel or on its project's board;
  - (c) allow drags between stages only when the board shows one project.
  Recommendation: (b). A task changing project by a slip of the mouse is hard to notice and can
  email a customer; the panel and the project board already do both moves on purpose. Clicks on
  the card (state, stars, colour) still work.

- **Q-M3 (Extra views now or later)**: screen: Odoo's My Tasks view switcher (top right:
  kanban, list, calendar, activity, pivot, graph).
  Odoo's My Tasks also has a calendar (by deadline, coloured by project) and an activity view,
  and the All Tasks list lets you tick many rows and change them together (multi-edit).
  - (a) in P04: My Tasks gets Board, List, Calendar and Activity; All Tasks gets multi-edit;
  - (b) P04 is Board and List for My Tasks, List and Board for All Tasks, with clicks on stars
    and state; the calendar, activity view and multi-edit come with P13 ("other task views"),
    built once for My Tasks, All Tasks and each project;
  - (c) leave them out.
  Recommendation: (b). P04 stays small and useful at once (planning your day across both
  kinds); P13 builds each extra view one time for every place it appears, reusing To-do's
  calendar and activity view. Pivot and graph are Reporting (P16).

## Decided by the analyst (tell the user, no question)

- Quick add on My Tasks: a "To-do / project" picker beside the title, To-do by default (Odoo's
  "Private"); with a project, the task goes in that project's first stage and in your column,
  assigned to you (quick-add-my-tasks.md).
- A to-do's done check and a task's state menu on the same board, each as on its own board.
- All Tasks shows your own to-dos too (labelled "To-do"), as Odoo does, with the same two chips
  to hide them. Nobody else's to-dos ever.
- Group by Assignees, and the "Unassigned" / "My Tasks" filters, are left off My Tasks (they mean
  nothing on a page of your own tasks); All Tasks has them.
- "Followed" on All Tasks is ours (Odoo has no such filter); "Blocked" from the chunk's first
  sketch isn't in Odoo's search and is left out (P10 adds the blocked-tasks view).

## Answered

By the user on 2026-12-02 (all as recommended), with Odoo's My Tasks and the wireframes open:

- Q-M1: **to-dos reorder freely inside a column; a project task keeps its project's order** (it
  snaps back), so a personal ordering never changes a team's board.
- Q-M2: **no drag between project columns on All Tasks**; moving a task to another project stays
  a deliberate change on its page.
- Q-M3: **P04 is board and list only**; calendar, activity view and multi-edit come with P13 for
  every task screen at once.
- Wireframes `my-tasks-board.html` and `all-tasks.html`: **approved**; PNGs saved beside them.

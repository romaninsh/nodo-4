# Where a project's chatter lives: a project page

## What Vantage already does
- Routing, the AppHeader and ProjectShell, the `Chatter` component (made model-generic in
  record-table.md), live updates. The page is the app's own layout only.

## The situation
In Odoo the chatter sits beside the project FORM (`/odoo/project/<id>`), opened from the
project card's ⋮ › Settings or the breadcrumb. nodo has no project form yet: P06 builds create
and edit (managers). The overview row opens the board; the board's header strip shows star,
customer, status, last update, dates, manager and the task count
(`web/nodo/src/pages/ProjectBoard.tsx:271-305`).

## Proposal (Q-H1; mockups/project-page.html)
A read-only **project page** at `/project/:projectId/about`, which P06 turns into the editable
form (Save / Discard as every form) without moving anything:
- Header: Projects / <name> breadcrumb, star, **Follow / Following** button with the follower
  count (the followers menu), a "Tasks (n)" button back to the board.
- Left: the project's fields read-only: name, customer, project manager, planned dates, tags,
  privacy in words ("Invited team members only" / "All internal users" / "Customers too"),
  team members when invited-only, description (HTML as stored, read-only). No Edit button
  until P06 (no dead buttons).
- Right (below on a phone, beside from 1400 px as the task page): the chatter — Send message,
  Log note, Activity (disabled for non-managers, tooltip "Only project managers can post on
  this project"), search, files, followers; planned activities; messages.
- Reached from: the board header's project name (now plain text) and a new "About" link there;
  the overview row's ⋮ menu "About this project"; message links; the hint link in a task's
  preferences dialog.
- Phone: one column, chatter under the fields.

Alternative: a right-hand side panel over the board (like the task panel). Cheaper, but P06's
form would then need another home, and links to a project would open a board with a panel.

## How it is checked
By looking (web), plus the access cases (a project Marc can't read shows "You can't open this
project", as the task page does).

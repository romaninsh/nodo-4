# Project: questions before P01 (2026-12-02)

From `agents/project-survey.md`. Ask one at a time, with Odoo open on the screen named.
Answers go into agents/README.md Decisions.

## Q-P1 Which parts of Odoo's Project are in? (screen: a task form, e.g. Office Design › Energy Certificate)

Odoo's Project has many extras on top of projects and tasks. Which do you want in nodo?
- sub-tasks, milestones, task dependencies ("Blocked By"), recurring tasks, project status
  updates, customer ratings, project templates, reporting.

Options:
- (a) all of them, as chunks P08-P17, after the core (P01-P07);
- (b) the core plus the ones your team uses, the rest `postponed`;
- (c) the core only for now.

Recommendation: (a), in the order of chunks.md: the demo data uses each of them (13
sub-tasks, 11 milestones, 22 dependencies, 2 recurring tasks, 11 updates, 8 ratings), and a
complement that ignores them leaves Odoo users with gaps. Logging time and the sales links
stay in their own areas (Timesheets, Sales); Project shows their figures read-only.

## Q-P2 Moving a task into "New" or "Done" emails the customer. What should nodo do before P03? (screen: Office Design's board)

In Odoo, a task entering New sends the customer a "Request Acknowledgment" email, and a task
entering Done sends a rating request. nodo sends these in P03.

Options:
- (a) until P03, nodo refuses to move a task with a customer into those columns, saying why;
- (b) nodo moves it without the email (Odoo's customer gets no email for those moves);
- (c) build the emails into P01 (P01 is bigger and comes later).

Recommendation: (a). Nothing differs from Odoo, and P01 stays small. Tasks without a
customer move freely.

## Q-P3 One board for To-do and Project? (screens: the To-do board and Office Design's board)

The To-do board and a project's board work the same way: columns, cards, drag, quick add, a
column menu. Only the columns (yours vs. the project's) and the card's lines differ.

Options:
- (a) make the To-do board a shared board in P01, used by To-do, each project and My Tasks;
- (b) a separate project board, copied from To-do's.

Recommendation: (a). One board means every later fix (phone layout, keys, live updates)
reaches all three. To-do must look and behave exactly as now; its tests stay green.

## Q-P4 My Tasks: to-dos and project tasks together? (screen: Project › Tasks › My Tasks)

Odoo's My Tasks shows your to-dos (with a lock) and your project tasks in your personal
columns (Inbox, Today, …). nodo's To-do board shows to-dos only.

Options:
- (a) a My Tasks page in the Project area, with both, on the shared board; To-do unchanged;
- (b) the To-do board shows project tasks too, and there is no separate My Tasks;
- (c) no My Tasks.

Recommendation: (a). It matches Odoo: To-do stays private and simple, My Tasks is where
people plan all their work.

## Q-P5 Opening a task: full page or side panel? (screens: a card on Office Design's board, then nodo's /project/task/224)

Odoo opens a task as a full page. nodo opens a to-do in a panel beside the board, and project
tasks on a full page (`/project/task/:id`, from chunk 09).

Options:
- (a) full page, as Odoo and nodo's task screen now (Back returns to the board, same scroll);
- (b) a panel beside the board, with a button for the full page.

Recommendation: (a). The task form has many fields and tabs; the panel suits short to-dos.
Saving stays explicit (Save / Discard), as everywhere in nodo.

## Q-P6 Around the request (chunks.md, "Around the request (Project)")

Project stages, the project email alias, the Map tab, task properties, import/export, SMS,
the mail plugin, skills, other apps' smart buttons, activity plans, rotting and periodic
ratings. Recommendation: leave them all out.

## Answered (the user, 2026-12-02, Odoo's Projects screen open)

- **Q-P1: all of them.** Core P01-P07 first, then P08-P17, each its own PR.
- **Q-P2: emails are event-driven, never in the critical path.** The user: "in vantage emails
  should be built around activity -> processing events. email must not be in a critical path,
  and should be event driven. So for now we emit events - later we email those events dressed
  into a template." So a move into New or Done is allowed from P01 and emits an event (stage
  entered, with the task and template); a separate processor (worker) turns events into Odoo's
  message/notification rows and sends through our HTTP email API, in P03. Convert to Task's
  current direct `send_email` after the atomic block moves onto the same event path in P03.
- **Q-P3: one shared board**, "unless you can come up with a better ux for project". Shared
  board component for To-do, My Tasks and each project; a project board groups by the project's
  stages (not personal columns) and its cards add customer, milestone and sub-task count.
- **Q-P4 (the user asked us to choose for ergonomics, from the data): My Tasks shows both.**
  Mitchell has 28 open to-dos and 33 open project tasks in 8 projects; Marc 16 and 22 in 6; all
  project tasks already sit in the same personal columns as the to-dos (Mitchell's Today: 4
  to-dos + 2 tasks), because Odoo shares them. Planning the day is across both, so My Tasks is
  one board in my personal columns, each card labelled with its project or "To-do", with filter
  chips (Project tasks / To-dos). Each project's board shows that project's tasks by its stages.
  The To-do board stays to-dos only (as in Odoo; for people who don't use projects).
- **Q-P5 (the user: "projects and tasks shouldn't be visually similar if the user's workflow
  around them is different. design for ergonomics"): from a board, a task opens in a side panel;
  "Open full page" and every link from notifications, emails and lists open the full page**
  `/project/task/:id`. Boards are for triage (glance, move, mark done, reply): the panel keeps the
  board in view and matches how to-dos open on the same My Tasks board; the panel shows stage,
  assignees, deadline, priority, tags, short description and chatter. Deep work (sub-tasks,
  milestones, dependencies, timesheets, the full description) gets the page with tabs. Projects
  themselves look different again: an overview (status, progress, team, updates), not cards.
  Saving stays explicit everywhere.
- **Q-P6: not left out; later chunks after P17** ("should be in a latter chunk - we add them
  later. consider them when designing ux"). P01's screens leave room for them (e.g. stages
  per project, properties on the task page, smart buttons on the project overview).

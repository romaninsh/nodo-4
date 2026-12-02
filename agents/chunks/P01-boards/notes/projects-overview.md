# Projects overview (`/project`) and the favourite star

Decision (the user, Q-P5, 2026-12-02): "projects and tasks shouldn't be visually similar if the
user's workflow around them is different. design for ergonomics": projects are an overview
(status, progress, team, updates, room for smart buttons), not cards like tasks.
Shots: `shots/01-odoo-projects.png` (kanban), `shots/08-odoo-projects-list.png` (list).

## What Vantage already does

- `table/project.yaml`'s rule already gives Odoo's list for a person (active, not a template,
  not a company's internal project, in my companies, readable: managers all, others
  employees/portal projects or team-member ones). Nothing to filter in the web.
- `expr:` columns compute per-project figures in the same query; NOTIFY keeps them live.
- Row actions over the API for the star (`toggle_favorite`).

## What Odoo shows

- **Kanban** (default, `project.view_project_card`), order `is_favorite desc, sequence, name,
  id`; domain `is_internal_project = false, is_template = false` (hr_timesheet), active only.
  Card: favourite star, name; customer; planned dates "Sep 26 → Dec 11"; "20 Tasks" (the open
  count `open_task_count`, with the project's own label "Services" etc.); rating smiley "3.7/5"
  (when ratings exist); remaining hours "⏱ -184h 30m" (timesheets; red when negative); tags;
  footer: activity, milestones "⚑ 1/3" (reached/total; red when a deadline passed, green when
  all can be marked done), manager avatar, the status dot (last update's status; managers can
  click it to post a status, P12). Card ⋮ (managers): View Tasks / Milestones, Reporting,
  colour, Share Project, Settings.
- **List**: Name, Customer, Company, Project Manager, status dot, "View Tasks".
- New (managers, P06), search with filters (My Projects, Followed, Favourites, Late
  Milestones, …), group by.
- Opening a project goes to its tasks board.

## Anti-patterns left behind

- Nine kinds of figures squeezed into same-size cards with icons only (clock, flag, smiley,
  stopwatch): you learn the icons or hover each one. A manager scanning "which project needs me"
  reads status, progress and what's late; those get words and a fixed column each.
- The status is a dot whose colour carries the meaning alone (On Track green, At Risk orange,
  Off Track red, On Hold blue, Done purple). We add the word.
- "20 Tasks" counts open tasks but says nothing about done ones; progress is invisible on the
  card. We show both.

## Our design (`web/nodo/src/pages/ProjectsPage.tsx`, mockups/projects-overview.html)

One **overview list**: a row per project, wide, scannable top to bottom, grouped
**Favourites** first, then **All projects** (Odoo's order inside each). Columns (desktop):

| column | content | source |
|---|---|---|
| ☆ | favourite star (click toggles) | `is_favorite` (mine) |
| Project | name (link to the board), customer under it, tags as small chips | `label`, `partner_name`, `tag_ids` |
| Status | pill with colour and word: On Track / At Risk / Off Track / On Hold / Done / "No status"; under it "Weekly review · Marc · 4 days ago" (the last update's title, author, age) | `last_update_status`, `last_update_*` |
| Progress | bar of closed / all tasks ("12 of 22 done"), plus the last update's % when it differs (P12) | `task_count`, `closed_task_count` |
| Open | "22 tasks" (project's own label), and "3 late" in red when any open task is past its deadline, "4 mine" when I'm assigned | `open_task_count`, `late_task_count`, `my_open_task_count` |
| Milestones | "1 / 3" with the next one's name and date; red when late (only with milestones on) | `milestone_*` |
| Dates | "Sep 26 → Dec 11", "ends in 9 days" / "ended 9 days ago" in red when open tasks remain | `date_start`, `date` |
| Team | manager avatar first (ring), then up to 4 avatars of people assigned to open tasks, "+N" | `user_id`, `team_ids` |
| ⋯ | Open board, (later) Milestones, Updates, Share, Settings | |

- **Smart-button room**: the row expands (chevron or Enter) into a strip of figures that later
  chunks fill: Rating 3.7/5 (P03), Time remaining −184 h (Timesheets, read-only now when
  timesheets are on), Milestones (P09), Updates (P12), Sales order (Sales), Customer view (P14).
  P01 shows rating and time when present, read-only.
- Toolbar: search (name, customer), chips **My projects** (I manage), **Favourites**,
  **Followed**, **Late** (open tasks past deadline or a late milestone); sort by Odoo's order
  (default), name, end date, status. No New in P01 (P06, managers).
- Phone: one card-like block per project with name, status pill, progress bar, open/late
  counts; the rest behind the chevron.
- Empty: "No projects yet." (and for managers, P06's New).
- Monica (no project group) has no Project area (project-area.md).

### Data: `table/project.yaml` gains (all `expr:` unless stated)

`user_id` (stored, manager) and `manager_name`; `date_start`, `date` (stored); `label_tasks`
(stored json → `label_tasks_local`); `last_update_status` (stored), `last_update_id` (stored),
`last_update_name`, `last_update_date`, `last_update_author`, `last_update_progress`;
`task_count` / `open_task_count` / `closed_task_count` (Odoo's: `has_template_ancestor` false,
active tasks, by state); `late_task_count` (open, `date_deadline` < now);
`my_open_task_count` (open, I'm in `project_task_user_rel`; `session.uid`);
`milestone_count`, `milestone_reached_count`, `milestone_late` (a deadline passed, not
reached), `next_milestone_name`, `next_milestone_deadline`; `allow_milestones`,
`allow_timesheets` (stored); `rating_avg`, `rating_count` (consumed ratings, Odoo's
`rating_avg` over `rating_rating`); `remaining_hours` (allocated − effective, timesheets on
only); `team_ids` (distinct assignees of open tasks); `is_favorite` (`session.uid` in
`project_favorite_user_rel`); `color` (stored); tag ids from
`project_project_project_tags_rel`. One query for the list, no per-row requests (perf budget).

API entity `projects` (exists, for the convert dialog) gets these columns; its row actions:
`toggle_favorite`. NOTIFY: `project_project`, `project_update`, `project_milestone`,
`project_favorite_user_rel` (+ `project_task` already).

### The favourite star (`action/toggle_favorite.yaml`)

Odoo (project 15, 01:17:52 and 01:18:01, Mitchell): starring inserts
`project_favorite_user_rel (project_id, user_id)`, un-starring deletes it, and **each also
writes the project's `write_uid` / `write_date`** (the `is_favorite` inverse writes the
project); no message. Any internal user who can read the project may star it.

- `table/project_favorite.yaml` (new): `project_favorite_user_rel`, id
  `"<project_id>:<user_id>"`; rule: my rows only (`user_id = session.uid`); written by
  `toggle_favorite` only.
- `toggle_favorite`: `table: project`, `atomic: true`; insert or delete my row, then patch the
  project's `write_uid` = me, `write_date` = now (`project` is read-only today: the action is
  its one write exception, only those two columns). Returns `#{ favorite }`. The web flips the
  star at once and reverts on failure.

## How it is checked

`favourite-toggle` scenario. Reads: `run_data_script` on `project` as Mitchell and as Marc
(Marc doesn't see R&D, team-members only); counts compared with Odoo's kanban (Office Design
22 open after the study's tasks). Perf: the page opens with one `projects` query.

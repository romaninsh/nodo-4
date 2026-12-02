# Archive, unarchive and delete a project (and Duplicate, colour)

Studied 2026-12-02 on project 16 (with task 264 in a column added for the test) and its
duplicate 17, both deleted at the end (agents/README.md "Test records"). Code:
`project_project.py` `write` (790-792), `unlink` (826-840), `copy` / `copy_data` / `map_tasks`
(530-605), `_check_project_group_at_removal`; `hr_timesheet` `_unlink_except_contains_entries`;
`mail_alias_mixin_optional.unlink`; the DB foreign keys of `project_project` (`\d`). Shots
`11`-`15`.

## What Vantage already does
- A confirm before a destructive action is the web app's `useConfirm` (P02's task archive and
  delete use it). Deleting the task rows reuses P02's task delete writer (`rec::delete_links`,
  `delete_task`'s cascade of followers, messages, activities, personal-stage rows).
- `atomic: true` makes a delete all-or-nothing.

## Archive / Unarchive (⋮ menu on the form; also on list selections)
Confirm: "Are you sure that you want to archive this record?" (Archive / Discard).
- `project_project.active` false + write stamps, and **every task of the project, archived ones
  included**, `active` false + write stamps (264 at 14:31:59). No message, no tracking, nothing
  on the analytic account (stays active), favourites and followers kept.
- Unarchive: the project AND every task `active` true, **including tasks someone had archived on
  their own before** (Odoo writes `active` on `tasks` with `active_test=False`).
- The archived form: "ARCHIVED" ribbon; Project Manager read-only; the rest still editable;
  smart buttons reduced (Tasks 0/1, Status, Burndown Chart).
- Archived projects vanish from the Projects kanban; found again with the "Archived" filter.

## Delete (⋮ menu)
Confirm: "Bye-bye, record! … It will be gone forever! Think twice before you click that 'Delete'
button!" (Delete / No, keep it). Nothing says the tasks go too.
What goes (16 and 17, checked row by row): every task of the project (archived too) with their
messages, followers, notifications; the project's messages ("Project created", tracking, the
manager notice and its notification and mail row), followers, activities; `mail_alias`; the
favourites, tag links, team members and stage links (FK cascade); the analytic account when it
has no analytic lines and no other project uses it, with ITS messages and followers. Stays: the
task stages (stage 43 "AnalystP06 Col" is left with no project), the customer.
What refuses (from the code and the DB foreign keys; not tried):
- timesheet lines on the project: "This project has some timesheet entries referencing it.
  Before removing this project, you have to remove these timesheet entries." (hr_timesheet);
- project updates, collaborators (a shared project with a customer) or employee rate rows:
  Postgres refuses (`ON DELETE RESTRICT`); Odoo shows its generic "another model requires the
  record being deleted. If possible, archive it instead."
In this database only projects 4, 6, 7, 8, 10 and 11 can be deleted (1, 2, 3, 5, 12-15 have
updates, collaborators or timesheets; 18 has a collaborator).
Also: if the project was the last one with a task feature on, the company-wide switch goes off
(settings.md, Q-P6-2).

## Duplicate (⋮ menu)
Opens the copy "<name> (copy)" (17). Copies: description, manager, visibility, team members,
tags, label, feature flags, the SAME stages (rel rows to the existing stage rows), every task
(names unchanged, state In Progress, no sales order item; sub-tasks follow; archived tasks
copied as they are, all made active when the original was archived), milestones when on,
followers of the project with their subtypes and of each task, the customer (from the code:
16 had none left when copied). Not copied: dates, analytic account (a new one only when
timesheets are on), alias name (a new empty alias), collaborators, favourites. Writes
"Project created" on the copy and "Task Created" notes on the copied tasks; no notices.
P15 (templates) uses the same machinery ("create a project from a template" is a copy).
Q-P6-4.

## Colour (Projects kanban card ⋮ › colour)
Writes `color` + stamps, no message. nodo's overview has no coloured cards (P01 Q-P5), so
nothing shows a project's colour. Q-P6-6.

## Anti-patterns left behind
- **Delete warns about nothing**: tasks, their discussions and the accounting account go with
  it. nodo's confirm names them: "Delete Office Design? Its 35 tasks and their discussions are
  deleted too. This can't be undone." and is offered only when the project CAN be deleted; when
  it can't, the menu item says why instead of failing after the confirm: "Can't delete: it has
  status updates / it is shared with customers / it has timesheets. Archive it instead."
- **Archive says "this record"**: nodo: "Archive Office Design? Its 35 tasks are archived too;
  Unarchive brings them back."
- **Unarchive revives tasks that were archived on their own** (Q-P6-7).

## Our design
- Project page ⋮ (managers): Archive / Unarchive, Delete. The overview gets an **Archived**
  chip (managers) that lists archived projects (a `project_record` query: `active = false`,
  not templates), each opening its page with the banner "This project is archived" and
  Unarchive.
- Actions (new, top-level, `atomic: true`, arg `id`): `archive_project`, `unarchive_project`,
  `delete_project`; returns `#{ id, tasks }` (the task count touched). Refusals: not a manager
  "Only project managers can archive projects" / "…delete projects"; delete with updates,
  collaborators, timesheet lines or employee rates: the sentences above. After delete the web
  goes to the Projects overview with a toast "Office Design deleted".
- Writers in `lib/project/lifecycle.rhai` (`set_active`, `delete_project`), reusing P02's task
  delete for each task.
- Counts for the confirm and the "can't delete" reason come from `project_record` expr columns
  (`all_task_count` incl. archived, `update_count`, `collaborator_count`, `timesheet_count`,
  `can_delete`).

## How it is checked
Scenarios `project_edit.yaml#archive-and-unarchive`, `#delete-a-new-project`,
`#delete-refused-while-shared`, `#delete-refused-with-updates`.

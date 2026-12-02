# A task's following, seen from its project

## What Vantage already does
- Nothing new: the task chatter's Follow, Add Followers and preferences dialog exist (chunk 09
  follow-up, task_chatter.yaml). P05 changes which subtypes they write and adds two texts.

## Odoo (code and UI)
- `project/models/project_task.py:508` `message_subscribe` WITHOUT subtypes (Follow, Add
  Followers): for each partner who follows the task's project, the task follower gets the task
  subtypes mapped from their project preferences (follow-a-project.md, rule 3's mapping); a
  project follower with no subtypes gets the task defaults. Others get the task defaults
  (Messages). Today nodo's `follow` and `add_followers` always use `fl::default_subtypes`: a gap.
- The task's preferences dialog (shots/odoo-task-subtypes-update-all.png) shows under the list
  "💡 You can set default notifications for all future records in the notification preferences
  of the project <Renovations>" (a link to the project) and a third button **Update All**
  (`mail/static/src/core/web/follower_subtype_dialog.js:86-103`,
  `mail_thread.py:4866 message_update_siblings_subscription`): applies the chosen subtypes to
  EVERY active task of the same project, ADDING the person as a follower where they weren't (or,
  with nothing chosen, unfollowing them all). Not tried live (it would add Mitchell to all tasks
  of a project); read from the code.

## Our design
- `follow` / `add_followers` on a task: subtypes = `fl::task_subtypes(project follower's
  subtypes)` when the partner follows the task's project with at least one subtype, else
  `fl::default_subtypes`. Scenario: task-follow-takes-project-preferences.
- The task's preferences dialog: the hint in our words, with the project name as a link to the
  project page (project-page.md): "To choose what you hear about new tasks, change your
  notification preferences on <project>."
- "Update All": Q-H4 (recommendation: leave it out).

## How it is checked
Scenario as above; the dialog's text and link by looking at the web (task panel, task page).

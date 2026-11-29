# Renaming and deleting tags

Studied 2026-11-29: `project_todo/views/project_todo_menus.xml` (one menu item, the app; no
Configuration menu), `project_todo/views/project_task_views.xml` (no `open_form` on any
`tag_ids`), `project/views/project_tags_views.xml` (`project_tags_action`, path `task-tags`,
an editable list). Nothing changed in Odoo.

## In Odoo

**To-do has no tag management screen.** Chips open the colour popover only
(`on_tag_click: edit_color`); removing a chip only unlinks it from the to-do. Renaming and
deleting happen in the **Project** app, Project → Configuration → Tags (`/odoo/task-tags`), an
editable list (Name, Color) for project managers (read from the views; the menu was not opened).

## In nodo-4 (Q-T6, answered 2026-11-29: add a "My tags" screen)

Specced in `my-tags.md` (what rename and delete write, the cascade on both link tables, the
rule and our refusals), wireframe `mockups/my-tags.html`.

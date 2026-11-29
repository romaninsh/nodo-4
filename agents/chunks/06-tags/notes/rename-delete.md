# Renaming and deleting tags

Studied 2026-11-29: `project_todo/views/project_todo_menus.xml` (one menu item, the app; no
Configuration menu), `project_todo/views/project_task_views.xml` (no `open_form` on any
`tag_ids`), `project/views/project_tags_views.xml` (`project_tags_action`, path `task-tags`,
an editable list), `project_todo/security/ir.access.csv`. Nothing changed in Odoo.

## What the user sees

**To-do has no tag management screen.** A tag's name can't be changed and a tag can't be
deleted anywhere in To-do: chips open the colour popover only (`on_tag_click: edit_color`), and
the "Search: Tags" dialog only selects or creates. Removing a chip only unlinks it from the
to-do; the tag stays.

Renaming and deleting happen in the **Project** app: Project → Configuration → Tags (`/odoo/task-tags`),
an editable list (Name, Color), for project managers (read from the views; the menu was not opened).

## What the original's code does

- Rights, if a screen offered it: own tags on no project for internal users
  (`tags_own_write_rule`, cud), all tags for project managers.
- Rename: `write({'name': …})` on a translated field: sets the current user's language key and
  keeps the others (`en_US` is also set when the user's language is en_US).
- Delete: `unlink`; the link rows go with it (`ON DELETE CASCADE` on both m2m tables), so every
  to-do and project task loses the tag. The to-dos' rows are **not** written.
- Unique name: a rename to an existing exact name is refused ("A tag with the same name already
  exists.").

## Anti-patterns

- Tags pile up (orphans from discarded forms, typos from quick add) and To-do users can't clean
  up even their own. A small "My tags" screen would fix that, but it isn't in the original.

## What Vantage already does

- A desktop admin page over `tag` (binder) exists for us; not for users.
- A deleted tag disappears from boards live: `todo` listens to `project_tags`, and the link rows
  are gone with it.

## Our design

Match Odoo: no rename, no delete in nodo-4's web app (Q-T6). If the user wants "My tags" (ours):
a dialog listing the tags I created that no project uses, with rename (writes
`name[lang]`, keeps other languages, `translated-names.md`), recolour and delete (unlinks from
every to-do, writes those to-do rows per the binding rule, refuses a tag on a project task or
project). That would be a new screen needing a wireframe; not specced until Q-T6 is answered.

## How it is checked

Nothing to build unless Q-T6 says so; then scenarios `rename-own-tag`, `delete-own-tag`.

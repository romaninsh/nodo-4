# Recolour a tag: the colour popover, "Hide in Kanban", who may

Decided 2026-11-29 (the user): Q-T1 a colour pick saves at once with an Undo toast, outside the
form's Save; Q-T2 the popover shows only to people allowed to recolour that tag; Q-T5 "Hide in
Kanban" is kept and labelled "Hide on cards". The same popover is used on the My tags screen
(`my-tags.md`).

Studied 2026-11-29 on to-do 138 (form, Mitchell): AnalystNewTag (tag 18) Blue → Green →
Blue; the earlier attempt's to-do 219 with Analyst6Tag (tag 23, now colour 0) and
`shots/odoo-colour-popover.png`, `shots/odoo-card-hidden-tag.png`. Code:
`web/static/src/views/fields/many2many_tags/many2many_tags_field.js` (`onTagClick`,
`switchTagColor`, `onTagVisibilityChange`), `.xml` (`Many2ManyTagsFieldColorListPopover`),
`kanban_many2many_tags_field.js`, `web/static/src/core/colorlist/colorlist.js`,
`project_todo/security/ir.access.csv`, `project/models/project_tags.py`.

## What the user sees

- **Where**: only where the to-do is being edited: the form, and a list row in edit mode
  (`onTagClick` returns at once when `!record.isInEdition`). On a **card**, clicking a tag chip
  just opens the to-do (seen on 138: no popover). The calendar popover is read-only.
- **The popover** under the chip: 11 colour dots in a 3-column grid, tooltips Red, Orange,
  Yellow, Cyan, Purple, Almond, Teal, Blue, Raspberry, Green, Violet (colours 1-11); the
  current colour has a ✓. Below: a checkbox **"Hide in Kanban"**, ticked when the colour is 0.
  No "No colour" dot (`disableTransparent`).
- Picking a dot recolours the chip and closes the popover. Ticking "Hide in Kanban" sets colour
  0 (chip turns grey on the form; the tag disappears from every card); unticking restores the
  colour it had before in this browser session, else Red (1).
- After a recolour the form shows the unsaved-changes buttons (Save / Discard), yet the colour
  is **already saved**, and Discard does not bring the old colour back (seen).

## What the original's code does

- `switchTagColor(colorIndex)`: `tagRecord.update({color})` then `tagRecord.save()`: a `write`
  on **project.tags** at once, not on the to-do.
- `onTagVisibilityChange(isHidden)`: remembers the old colour in `previousColorsMap` (browser
  memory) and writes `color = 0`, or the remembered colour / 1.
- Card chips: `KanbanMany2ManyTagsField.tags` drops tags whose colour is 0
  (`card-tags.md`). The help text of `color`: "Transparent tags are not visible in the kanban
  view of your projects and tasks."
- **Who may** (`project_todo/security/ir.access.csv`):
  - `tags_user_rule`: internal users read every tag;
  - `tags_own_write_rule`: internal users create / write / unlink a tag only when
    `create_uid = me` **and** `project_ids` is empty (no `project_project_project_tags_rel` row);
  - `tags_manager_rule`: project managers (`project.group_project_manager`): full access.
  Here Mitchell (admin) is a project manager; Marc Demo (project user) and others are not. So a
  regular user may recolour only tags they created that no project uses. 17 of the 21 tags were
  created by OdooBot (uid 1), and 7 are on projects (Internal, Experiment, External,
  Construction, Architecture, Design, Interior).
- The popover is offered to everyone (the view sets no `can_write`); a user without the right
  picks a colour and gets Odoo's access error ("You are not allowed to modify 'Project Tag'").
  Read from the code; not tried as Marc (needs a second window).

## What the database shows

Recolour of tag 18 from 138's form (2026-11-29 01:36:22): `project_tags` 18 `color` 8 → 10,
`write_uid` 2, `write_date` now. Nothing else: to-do 138's `write_date` stayed 2026-11-28
10:10:13, no `mail_message` (max id 5281 before and after). Discard left colour 10. Set back to
8 the same way. Tag 23 (earlier attempt) shows `color 0` after "Hide in Kanban".

## Tags are shared with project tasks

`project_tags` is one table for To-do and Project. A recolour or "Hide in Kanban" from a to-do
changes the tag for **everyone, everywhere**: every person's to-dos with that tag, and the
Project app's task cards and lists (Project's task kanban uses the same card widget, so colour 0
hides it on project task cards too). Writing `project_tags` is not writing project tasks: no
`project_task` row changes, which the binding rule allows. What users notice: a colleague's or
the project team's chips change colour, live. Regular users can't touch project tags (rule
above), so only a project manager can cause that from To-do.

## Anti-patterns

- **Saved but shown as unsaved**: the form says "unsaved changes" after a colour pick that is
  already written, and Discard doesn't undo it. Ours: the recolour is its own immediate action
  (it changes the tag, not this to-do), with a toast "Office is now Green · Undo"; the form's
  Save state is untouched (Q-T1, decided; the binding "forms save explicitly" is about the
  to-do's own fields).
- **Offered, then refused**: Odoo shows the popover to people who may not recolour. Ours shows
  it only to those who may; for others the chip has no popover and its tooltip says "Created by
  <name>; only they or a project manager can change its colour" (or "Used by a project; only a
  project manager can change its colour") (Q-T2, decided).
- **"Hide in Kanban" in a To-do** that has no Kanban wording elsewhere. Kept (familiar),
  labelled "Hide on cards" (Q-T5, decided).
- **The colour to restore lives in the browser**: after a reload, unhiding gives Red. Ours the
  same (no new column; structure stays), but the web keeps it per tag for the session.

## What Vantage already does

- Writing one row with audit columns: `table/tag.yaml` `hook.normalise` already stamps
  `write_uid` / `write_date`.
- Live colour on every open board: `todo` listens to `project_tags`, and `tags` observes `tag`
  (NOTIFY triggers on `project_tags`, tests/notify.sql); nothing to build.
- The check of who may: in the action body (the `tags` entity denies plain updates).

## Our design

- `table/person.yaml`: column `is_tag_manager` (bool, `expr:` the same recursive group query as
  `is_regular`, for `project.group_project_manager`).
- `table/tag.yaml`: column `on_project` (bool, `expr:` EXISTS a
  `project_project_project_tags_rel` row for this tag). Hook `validate`: refuse `color` outside
  0..11 with "Pick one of the 12 colours".
- Action `set_tag_color` (`kind: script`, `table: tag`, row action; `api/todo.yaml` entity
  `tags` gets `row_actions: [set_tag_color]` and the columns `create_uid`, `on_project`), param
  `color` (int):
  1. `me = session.uid`, else `fail("Sign in first")`;
  2. `color` not in 0..11 → `fail("Pick one of the 12 colours")`;
  3. unless `person(me).is_tag_manager`: `row.on_project` → `fail("This tag is used by a project;
     only a project manager can change it")`; `row.create_uid != me` → `fail("You can only change
     the colour of tags you created")`;
  4. `table("tag").patch(row.id, #{ color })` (normalise stamps the rest; `name` untouched, so
     every language stays); return `#{ id, color }`. Writes no `project_task` row.
- `api/todo.yaml` entity `people`: add `is_tag_manager`, so the web knows whether to offer the
  popover (`me.is_tag_manager || (tag.create_uid == me && !tag.on_project)`).
- Web: `TagColorPopover` (11 dots with Odoo's names, ✓ on the current, "Hide on cards"
  checkbox) on the form's chips (`TagField`), the list's Tags cell in edit mode and the My tags
  screen; never on cards. Not shown to people who may not recolour that tag (tooltip instead). Calls `tags.set_tag_color` at once; toast with Undo (calls it again with the old
  colour). Remembers the last non-zero colour per tag for unhide, else 1.

## How it is checked

- `tests/scenarios/tags.yaml`: `recolour` (manager: colour, hide, unhide; what-ifs
  `bad-colour`, `project-tag-by-manager`), `recolour-own` (Marc's own tag keeps its fr_FR name;
  what-ifs `not-own-tag`, `own-tag-on-project`).
- Who sees the popover: on the web screen as Mitchell and as Marc.
- In Odoo after a nodo-4 recolour: the chip colour on 138's form and the card; a project task
  card for a manager's recolour of a project tag.

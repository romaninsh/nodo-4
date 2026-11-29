# My tags: rename, recolour and delete tags (ours, Q-T6)

NEW SCREEN, wireframe `mockups/my-tags.html` (to approve before building).

Q-T6 (the user, 2026-11-29): To-do has no tag screen in Odoo; nodo-4 gets one, under Odoo's
own rule. Studied 2026-11-29 in `project_todo/security/ir.access.csv`,
`project/models/project_tags.py`, `project/views/project_tags_views.xml` (Project's own
Configuration → Tags list, the closest Odoo screen) and the database (constraints and usage
counts below). Nothing renamed or deleted in Odoo: rename and delete were read from the code
and the constraints.

## What Odoo's rule allows

`project_todo/security/ir.access.csv`:

| rule | who | ops | domain |
|---|---|---|---|
| `tags_user_rule` | internal users | read | all |
| `tags_own_write_rule` | internal users | create, write, unlink | `create_uid = me` and `project_ids = False` |
| `tags_manager_rule` | project managers | all | all |

- **"Used by a project" means the project's own Tags field** (`project_ids`,
  `project_project_project_tags_rel`), not tags on project tasks. So in Odoo a creator **may
  rename or delete their tag when only project tasks use it**, and may not when a project lists
  it. Demo data: Bug, New Feature and Usability are on project tasks (1, 4, 2) but on no project;
  Internal, Construction, Architecture, Experiment, External, Design, Interior are on projects.
- A creator may also rename or delete a tag used on **other people's** to-dos (the rule only
  looks at the creator), changing what colleagues see on to-dos they never shared.
- Mitchell (admin) is a project manager: everything. Marc Demo and light are not.

## What renaming writes (Odoo)

`write({'name': new})` on a translated field, in the writer's language: that key of the `name`
jsonb is set; `en_US` is also set when it is missing; other languages stay. `write_uid`,
`write_date` stamped. No `project_task` row, no message. `UNIQUE (name)` on the whole jsonb
refuses an exact duplicate ("A tag with the same name already exists."); "office" beside
"Office" is allowed.

## What deleting writes (Odoo)

`unlink` deletes the `project_tags` row. Both link tables cascade (read from `pg_constraint`):

- `project_tags_project_task_rel.project_tags_id` → `project_tags(id) ON DELETE CASCADE`
- `project_project_project_tags_rel.project_tags_id` → `project_tags(id) ON DELETE CASCADE`

So the tag disappears from **every to-do and every project task** that had it, and from projects'
Tags fields. The to-do and task rows themselves are **not** written (no `write_date` change, no
message, no tracking): tags aren't tracked, and a cascade runs in Postgres, below the ORM. No
other table references `project_tags`.

## Anti-patterns

- **Deleting through project tasks**: an owner's delete silently strips the tag from project
  tasks of the Project app. nodo-4 never changes project tasks (binding), so ours **refuses a
  delete while any project task uses the tag**, for everyone, managers too: "Used by 4 project
  tasks. Delete it from Odoo's Project app." Rename and recolour stay allowed under Odoo's rule
  (they change no task's tags).
- **Deleting from colleagues' to-dos with no warning**: Odoo just deletes. Ours asks first and
  says how many to-dos lose it and how many are other people's.
- **Exact-only duplicate check**: ours refuses a rename to a name another tag already has in the
  reader's language, ignoring case ("A tag named Office already exists"), as tag creation
  already reuses by case-insensitive name.

## What Vantage already does

- Deleting the link rows and the tag together, all or nothing: `atomic: true`.
- Live: `todo` listens to `project_tags` (a delete or rename notifies), `tags` observes `tag`.
- The rule check sits in each action body (the `tags` entity keeps denying plain writes).

## Our design

Columns (all `expr:`, read-only; set by hand in fixtures):

- `tag.on_project` (from `recolour.md`): a `project_project_project_tags_rel` row exists.
- `tag.project_task_count`: links to `project_task` rows with `project_id IS NOT NULL`.
- `tag.todo_count`: links to to-dos (`project_id IS NULL`), anyone's.
- `tag.my_todo_count`: links to to-dos I'm assigned to (`session.uid`).
- `tag.creator_name`: the creator's partner name (`create_uid` → `res_users` → `res_partner`).
- `person.is_tag_manager` (from `recolour.md`).

"May change" = `me.is_tag_manager || (row.create_uid == me && !row.on_project)`, the same test
in every action and in the web (to show or lock the controls).

Actions (row actions on `tag`; `api/todo.yaml` entity `tags` gets
`row_actions: [set_tag_color, rename_tag, delete_tag]` and the columns above):

- `set_tag_color { color }`: as in `recolour.md`.
- `rename_tag { label }`, `atomic: false` (one row):
  1. sign-in check; `label` trimmed; empty → `fail("Give the tag a name")`;
  2. the rule: `on_project` (and not manager) → `fail("This tag is used by a project; only a
     project manager can change it")`; not the creator (and not manager) → `fail("You can only
     change tags you created")`;
  3. another tag whose name in my language (falling back to `en_US`) equals `label` ignoring
     case → `fail("A tag named <label> already exists")`;
  4. `names = row.name`; `names[lang] = label`; if `!names.contains("en_US")` →
     `names.en_US = label`; patch `#{ name: names }` (normalise stamps the rest). Other
     languages stay (`translated-names.md`). No to-do row, no message.
- `delete_tag {}`, `atomic: true`:
  1. sign-in check; the same rule as rename (same messages);
  2. `project_task_count > 0` → `fail("Used by <n> project task(s). Delete it from Odoo's
     Project app.")` ("1 project task", "4 project tasks") (counted in the body from `todo_tag` ⋈ `todo`, not from the expr column, so tests
     see it);
  (A manager may delete a tag a project lists, as Odoo; it leaves the project's Tags through
  the cascade. Q-T10 asks whether to refuse that too.)
  3. delete every `todo_tag` link of this tag (to-dos only; the hook refuses project-task links
     anyway), then the `tag` row. To-do rows are not written, as Odoo (Q-T8 asks whether the
     binding "write the to-do row" rule should apply here). Returns `#{ deleted: id, todos: n }`.

Web (`MyTagsDialog`, wireframe `mockups/my-tags.html`):

- Opens from the tag picker: last entry of every Tags dropdown, "Manage my tags…" (form, list
  cell, quick add's preview has none). It opens over the form panel without closing it; tags
  renamed or recoloured there update the form's chips live. Proposed over a header user menu,
  which nodo-4 doesn't have (the header has only a Sign out button): tags are managed where
  they are used, and it needs no new header control. (Alternative for the coordinator: an
  avatar menu with "My tags" and "Sign out".)
- Toggle **Mine / All tags** (default Mine; "All tags" for everyone, read-only rows for tags you
  may not change, with the reason). Search box. Rows: colour dot, name, "on N to-dos", and for
  tags you may change: Rename (in place: field + Save / Discard, Enter / Esc; forms save
  explicitly), the colour dot opens the same popover as `recolour.md` (saved at once with Undo,
  Q-T1), Delete (confirmation).
- Delete confirmation: "Delete the tag <name>? It is on <n> to-dos, <m> of them other people's.
  They keep everything else; only the tag goes. This can't be undone." Delete / Cancel. With a
  project-task use: no Delete button, the row says "Used by <n> project tasks: delete it in
  Odoo's Project app".
- Locked rows: "Created by <creator>" (not yours) or "Used by a project" with a lock icon and
  no controls. Managers see no locked rows except project-task delete.
- Empty state (Mine, no tags): "You haven't created any tags yet. Type a new name in a to-do's
  Tags field, or #name in the quick add, to create one."
- Phone: full screen, one row per tag, the actions under a ⋮ menu (Rename, Colour, Delete);
  rename opens the name full width with Save / Discard.

## How it is checked

`tests/scenarios/tags.yaml`: `my-tags` (Marc renames, recolours and deletes his own tag; what-ifs
`rename-not-own`, `rename-on-project`, `rename-duplicate`, `rename-empty`, `delete-used-by-project-task`,
`delete-on-project`, `delete-not-own`), `manager-delete` (Mitchell deletes Office: its links go,
project task 300 untouched); `tests/scenarios/tags_lang.yaml#rename-in-french`. Who sees which
controls: on the web screen as Mitchell and as Marc. In Odoo after a nodo-4 delete: the tag is
gone from 138's form and from Project → Configuration → Tags.

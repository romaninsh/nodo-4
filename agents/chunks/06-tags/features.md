# Chunk 06: tags

Studied 2026-11-29 (analyst round 1) in Odoo 20 (`project/models/project_tags.py`,
`project_todo/views/project_task_views.xml`, `project_todo/security/ir.access.csv`,
`web/static/src/views/fields/many2many_tags/`), the demo database and the Odoo tab as Mitchell
Admin. Tags are `project_tags` (`name` jsonb per language, `color` 0-11), shared with the
Project app; links in `project_tags_project_task_rel`.

Summary: tags are mostly built already (chunks 01, 02). The real gaps: the colour popover and
who may use it, the picker's "recently used first" order, "Search more...", hidden (colour 0)
tags and "+N" on cards, tags in the list (row edit and multi-edit), and writing `name` so tests
can see it. To-do has no rename or delete screen for tags.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Tag chips on cards, in the tag's colour, A-Z | board card | kanban `tag_ids` many2many_tags | project_tags, rel | built | (display) | chunk 01, `TodoCard.tsx`; 01-board/notes/card-details.md |
| Colour-0 ("Hide in Kanban") tags left off cards; still on form and list | board card | kanban_many2many_tags_field.js:KanbanMany2ManyTagsField.tags | project_tags.color = 0 | not yet | (display) | notes/card-tags.md; ours shows a grey chip; card-details.md is wrong on this |
| More than 8 tags: 7 chips + "+N", click "+N" shows all | board card | tags_list.js:visibleTagCount, showAllTags | | not yet | (display) | notes/card-tags.md; ours shows 8 + "+N", not clickable |
| A click on a card's tag chip opens the to-do (no popover on cards) | board card | many2many_tags_field.js:onTagClick (`isInEdition`) | | built | (display) | seen on 138; ours opens the panel |
| Tags on the form: chips, add, remove (×, Backspace), saved with the form | /odoo/to-do/<id> | m2m write, not tracked | rel, project_task write_uid/date | built | form.yaml#save-fields | chunk 02, notes/assignees-and-tags.md; explicit Save (binding) |
| Picker: name contains, 8 suggestions, `Create "<text>"` | Tags field dropdown | Many2XAutocomplete, name_search | | built | (display) | chunk 02 `ChipFields.tsx:TagField`; chosen tags hidden (Odoo: bold) |
| Picker order: tags on my active to-dos first (A-Z), then the others (A-Z) | Tags field dropdown | project_tags.py:name_search `use_user_history` | rel ⋈ project_task ⋈ project_task_user_rel | not yet | (display) | notes/picker-order.md; "recently used" is not by recency; Q-T3 |
| "Search more...": dialog of every tag (search, pager, Name, Color, Select, Create New, Close) | Search: Tags dialog | SelectCreateDialog | | not yet | | notes/search-more.md; NEW SCREEN, wireframe needed (option A); Q-T4 |
| Create a tag from the field (`Create "<text>"`): existing by case-insensitive name, else new, colour random 1-11 | Tags field | project_tags.py:name_create, _get_default_color | project_tags | built | form.yaml#save-fields, #new-tag-exists | chunk 02; ours on Save (Q-F3) |
| Create a tag with a chosen colour (Search more → Create New: Name + Color) | Create dialog | FormViewDialog project_tags_form_view | project_tags | not yet | | notes/search-more.md; Q-T4 |
| `#tag` in quick add: existing by case-insensitive name, else created with random colour 1-11 | quick add | project_task.py:_extract_tags_and_users | project_tags, rel | built | board.yaml#keywords, tags.yaml#quick-add-existing-other-case | chunk 01, 01-board/notes/quick-add-keywords.md |
| Colour popover on a chip (form, list row in edit): 11 named colours, ✓ on current | chip click | many2many_tags_field.js:switchTagColor, ColorList | project_tags.color, write_uid, write_date | not yet | tags.yaml#recolour | notes/recolour.md; saved at once, not the to-do; Q-T1 |
| "Hide in Kanban": colour 0; untick restores the remembered colour, else Red | popover checkbox | onTagVisibilityChange | project_tags.color | not yet | tags.yaml#recolour | notes/recolour.md; Q-T5 (label) |
| Who may recolour: project managers any tag; others only tags they created that no project uses | popover | ir.access.csv tags_own_write_rule, tags_manager_rule | project_tags.create_uid, project_project_project_tags_rel | not yet | tags.yaml#recolour-own, #not-own-tag, #own-tag-on-project, #project-tag-by-manager | notes/recolour.md; Odoo offers it to all then errors; Q-T2 |
| Recolour shows everywhere the tag is used: all users' to-dos and Project's tasks (colour 0 hides it on project cards too); no project_task written | | one project_tags row | project_tags | not yet | tags.yaml#project-tag-by-manager | notes/recolour.md, "Tags are shared with project tasks"; live through the existing NOTIFY |
| Rename a tag | (none in To-do) | Project → Configuration → Tags | project_tags.name | not yet | | notes/rename-delete.md; no screen in To-do; Q-T6 |
| Delete a tag | (none in To-do) | Project → Configuration → Tags; m2m cascade | project_tags, rels | not yet | | notes/rename-delete.md; Q-T6 |
| Unique tag name (database constraint on the jsonb) | | _name_uniq | project_tags | built | form.yaml#new-tag-exists | every create path reuses by case-insensitive name first |
| Created names written as `{"en_US": "<name>"}`, trimmed | | translate=True | project_tags.name | partly | tags.yaml#create-names | notes/translated-names.md; right in the live DB, but the actions write `label` so the scenario can't see `name` (red) |
| Names in the reader's language, other languages kept on write | | translate=True | project_tags.name | not yet | tags.yaml#recolour-own (keeps fr_FR) | notes/translated-names.md; only en_US installed; Q-T7 |
| Search "Search Tags for: <text>" (a tag name contains) | search box | search view `tag_ids` | rel | partly | (display) | chunk 01: one Tags term only (01-board/notes/search-filters-groupby.md) |
| Group by Tags (a column per tag + None; no dragging) | filter menu | group_by tag_ids | | built | (display) | chunk 01 |
| Tags column in the list (optional, hidden by default) | list | project_task_view_todo_tree | | built | (display) | chunk 01, read-only chips |
| Edit tags in a list row (picker, create, colour popover) | list row edit | editable="bottom" | rel, project_task | not yet | | notes/list-tags.md |
| Multi-edit tags: Add / Remove on every ticked row, with confirmation | list | multi_edit, LINK / UNLINK | rel, project_task write_uid/date | not yet | tags.yaml#multi-edit-tags | notes/list-tags.md (seen on 138 + 211) |
| Removing a chip unlinks only; the tag stays | form | m2m forget | rel | built | form.yaml#save-fields | chunk 02 |
| Deleting a to-do removes its tag links, tags stay | | unlink cascade | rel | built | | chunk 01 delete_todo |
| A card or board updates live when a tag is recoloured or renamed elsewhere | board | | NOTIFY on project_tags | built | (display) | chunk 01 (`todo` listens to project_tags); recheck after recolour is built |
| Tags in the calendar popover | calendar | | | not yet | | chunk 08 |
| Tags in "Convert to Task" (the project's tags) | conversion dialog | | | not yet | | chunk 09 |

Corrections to earlier notes (for the coordinator): `01-board/notes/card-details.md` item 3
says colour-0 tags show as a grey chip on cards and that a chip click opens the colour picker;
Odoo hides colour-0 tags on cards and a chip click opens the to-do. Its "At most 8, then +N" is
7 + "+N" when there are more than 8.

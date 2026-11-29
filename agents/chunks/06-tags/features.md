# Chunk 06: tags

Studied 2026-11-29 (analyst round 1) in Odoo 20 (`project/models/project_tags.py`,
`project_todo/views/project_task_views.xml`, `project_todo/security/ir.access.csv`,
`web/static/src/views/fields/many2many_tags/`), the demo database and the Odoo tab as Mitchell
Admin. Tags are `project_tags` (`name` jsonb per language, `color` 0-11), shared with the
Project app; links in `project_tags_project_task_rel` (and projects' own tags in
`project_project_project_tags_rel`), both `ON DELETE CASCADE`.

Q-T1..Q-T7 answered by the user on 2026-11-29 (questions.md) and applied here. Two go beyond
Odoo: a **My tags** screen (Q-T6) and **names in each person's language** (Q-T7). Q-T8 open.

Summary: tags are mostly built already (chunks 01, 02). The real gaps: the colour popover and
who may use it, the picker's order and full scrolling list, the colour of a new tag, hidden
(colour 0) tags and "+N" on cards, tags in the list (row edit and multi-edit), My tags (rename,
recolour, delete), and per-language names.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Tag chips on cards, in the tag's colour, A-Z | board card | kanban `tag_ids` many2many_tags | project_tags, rel | built | (display) | chunk 01, `TodoCard.tsx`; 01-board/notes/card-details.md |
| Colour-0 ("Hide on cards") tags left off cards; still on form and list | board card | kanban_many2many_tags_field.js:KanbanMany2ManyTagsField.tags | project_tags.color = 0 | built | (display) | notes/card-tags.md; ours shows a grey chip (card-details.md corrected); TodoCard.tsx:CardTagChips |
| More than 8 tags: 7 chips + "+N", click "+N" shows all | board card | tags_list.js:visibleTagCount, showAllTags | | built | (display) | notes/card-tags.md; CardTagChips, lib/tags.ts:cardTags (7 + clickable "+N") |
| A click on a card's tag chip opens the to-do (no popover on cards) | board card | many2many_tags_field.js:onTagClick (`isInEdition`) | | built | (display) | seen on 138; ours opens the panel |
| Tags on the form: chips, add, remove (×, Backspace), saved with the form | /odoo/to-do/<id> | m2m write, not tracked | rel, project_task write_uid/date | built | form.yaml#save-fields | chunk 02, notes/assignees-and-tags.md; explicit Save (binding) |
| Picker: name contains, `Create "<text>"` | Tags field dropdown | Many2XAutocomplete, name_search | | built | (display) | chunk 02 `ChipFields.tsx:TagField`; chosen tags hidden (Odoo: bold) |
| Picker order: tags on my active to-dos first (A-Z), divider "Other tags", then the others (A-Z) | Tags field dropdown | project_tags.py:name_search `use_user_history` | rel ⋈ project_task ⋈ project_task_user_rel | built | (display) | notes/picker-order.md; Q-T3: Odoo's order + divider; tag.on_my_todos; ChipFields.tsx:tagOptions |
| Every matching tag in a scrolling dropdown, `Create` at the bottom (no "Search more..." dialog) | Tags field dropdown | (Odoo: SelectCreateDialog) | | built | (display) | notes/search-more.md; Q-T4 = B, no new screen; ChipFields.tsx:tagOptions |
| Create a tag from the field (`Create "<text>"`): existing by case-insensitive name, else new, colour random 1-11 | Tags field | project_tags.py:name_create, _get_default_color | project_tags | built | form.yaml#save-fields, #new-tag-exists | chunk 02; ours on Save (Q-F3) |
| Choose a new tag's colour before Save (its "new" chip's popover) | Tags field | (Odoo: Create New form) | project_tags.color | built | tags.yaml#create-names, #chosen-colour-existing-name | notes/search-more.md; `new_tags` items `#{ name, color }`; new chip's popover; new_tags #{ name, color } |
| `#tag` in quick add: existing by case-insensitive name, else created with random colour 1-11 | quick add | project_task.py:_extract_tags_and_users | project_tags, rel | built | board.yaml#keywords, tags.yaml#quick-add-existing-other-case | chunk 01, 01-board/notes/quick-add-keywords.md |
| Colour popover on a chip (form, list row in edit, My tags): 11 named colours, ✓ on current; saved at once with Undo | chip click | many2many_tags_field.js:switchTagColor, ColorList | project_tags.color, write_uid, write_date | built | tags.yaml#recolour | notes/recolour.md; Q-T1: at once + Undo, outside the form's Save; TagColorPopover, set_tag_color |
| "Hide on cards" (Odoo "Hide in Kanban"): colour 0; untick restores the remembered colour, else Red | popover checkbox | onTagVisibilityChange | project_tags.color | built | tags.yaml#recolour | notes/recolour.md; Q-T5: kept, renamed; TagColorPopover; lib/tags.ts restoreColor |
| Who may recolour, rename, delete: project managers any tag; others only tags they created that no project lists; popover and controls shown only to them | popover, My tags | ir.access.csv tags_own_write_rule, tags_manager_rule | project_tags.create_uid, project_project_project_tags_rel | built | tags.yaml#recolour-own, #not-own-tag, #own-tag-on-project, #project-tag-by-manager, #my-tags | notes/recolour.md, my-tags.md; Q-T2; person.is_tag_manager, tag.on_project; lib/tags.rhai:refusal; tests/access/tag.yaml |
| Recolour or rename shows everywhere the tag is used: all users' to-dos and Project's tasks (colour 0 hides it on project cards too); no project_task written | | one project_tags row | project_tags | built | tags.yaml#project-tag-by-manager | notes/recolour.md "Tags are shared with project tasks" |
| My tags screen (ours): Mine / All tags, search, "on N to-dos", locked rows with the reason, empty state; opened from "Manage my tags…" in every Tags dropdown | MyTagsDialog | (Odoo: Project → Configuration → Tags, managers) | project_tags | built | (display) | notes/my-tags.md; Q-T6; NEW SCREEN, wireframe mockups/my-tags.html (to approve); MyTagsView/TagsProvider; approved wireframe |
| Rename a tag (ours, My tags): in place, Save / Discard; sets my language's key, keeps the others; refuses empty, a name in use (any case), not mine, on a project | My tags | write name (translate=True); _name_uniq | project_tags.name | built | tags.yaml#my-tags, #rename-*, #manager-delete; tags_lang.yaml#french-reader | notes/my-tags.md; rename_tag |
| Delete a tag (ours, My tags): confirmation with the to-do count; links go (cascade), to-dos not written; refused while any project task uses it | My tags | unlink; rel ON DELETE CASCADE | project_tags, rel | built | tags.yaml#my-tags, #delete-*, #manager-delete, #manager-delete-project-task-tag | notes/my-tags.md; Q-T8 (write the to-do rows?); delete_tag; Q-T8/Q-T10 answered |
| Unique tag name (database constraint on the jsonb) | | _name_uniq | project_tags | built | form.yaml#new-tag-exists | every create path reuses by case-insensitive name first |
| Created names written as `{"en_US": "<name>"}` (+ the writer's language), trimmed | | translate=True | project_tags.name | built | tags.yaml#create-names, tags_lang.yaml | notes/translated-names.md; lib/tags.rhai:create writes `name` (green in memory and on 1.16.6) |
| Names shown, searched and matched in each person's language, falling back to English | chips, pickers, quick add | translate=True (context lang) | project_tags.name, res_partner.lang | built | tags_lang.yaml#french-reader, #english-reader | notes/translated-names.md; Q-T7: now; needs session.fields.lang; tag.name_local, session.lang; notes/translated-names.md "As built" |
| Search "Search Tags for: <text>" (a tag name contains) | search box | search view `tag_ids` | rel | partly | (display) | chunk 01: one Tags term only (01-board/notes/search-filters-groupby.md) |
| Group by Tags (a column per tag + None; no dragging) | filter menu | group_by tag_ids | | built | (display) | chunk 01 |
| Tags column in the list (optional, hidden by default) | list | project_task_view_todo_tree | | built | (display) | chunk 01, read-only chips |
| Edit tags in a list row (picker, create, colour popover) | list row edit | editable="bottom" | rel, project_task | built | | notes/list-tags.md; TagCell.tsx |
| Multi-edit tags: Add / Remove on every ticked row, with confirmation | list | multi_edit, LINK / UNLINK | rel, project_task write_uid/date | built | tags.yaml#multi-edit-tags | notes/list-tags.md (seen on 138 + 211); multi_edit field tag_ids; TodoList.tsx:saveTags |
| Removing a chip unlinks only; the tag stays | form | m2m forget | rel | built | form.yaml#save-fields | chunk 02 |
| Deleting a to-do removes its tag links, tags stay | | unlink cascade | rel | built | | chunk 01 delete_todo |
| A card or board updates live when a tag is recoloured, renamed or deleted elsewhere | board | | NOTIFY on project_tags | built | (display) | chunk 01 (`todo` listens to project_tags); recheck after recolour is built |
| Tags in the calendar popover | calendar | | | not yet | | chunk 08 |
| Tags in "Convert to Task" (the project's tags) | conversion dialog | | | not yet | | chunk 09 |

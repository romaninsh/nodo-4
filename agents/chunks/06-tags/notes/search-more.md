# "Search more..." and "Create New" in the tag picker

NEW SCREEN: needs a wireframe (`mockups/search-more.html`) before it is built, unless Q-T4 picks
option B (no dialog).

Studied 2026-11-29 from the earlier attempt's shot (`shots/odoo-tags-search-more.png`, to-do
219) and `web/static/src/views/fields/relational_utils.js` (`Many2XAutocomplete`,
`SelectCreateDialog`), `project/views/project_tags_views.xml`.

## What the user sees

"Search more..." under the 8 suggestions opens a dialog **"Search: Tags"**: a search box
(name), a pager "1-21 / 21", a list with checkboxes, columns **Name** (sorted A-Z, ↑) and
**Color** (a dot; colour 0 is an empty circle), and the buttons **Select** (disabled until a
row is ticked), **Create New**, **Close**. Clicking a row picks that one tag and closes; ticking
several and Select adds them all. The dialog lists every tag, already chosen ones included, in
plain name order (no "recently used").

**Create New** opens a small form dialog (read from the code, not opened): **Name** and **Color** (colour picker,
pre-set to a random colour 1-11), Save / Discard. Save creates the tag at once and adds it to the
to-do's field.

## What the original's code does

- `Many2XAutocomplete.onSearchMore` → `SelectCreateDialog` on `project.tags` with the field's
  domain and context; list view `project_tags_tree_view` (name, color `color_picker`).
- Create New → `FormViewDialog` with `project_tags_form_view` (name, color). Default colour
  from `_get_default_color` (random 1..11). Creating needs `create` access: every internal user
  has it (`tags_own_write_rule`, `create_uid = me`).
- Unique name: the database refuses a duplicate `name` jsonb ("A tag with the same name already
  exists."). Case differs → allowed (Office vs office); `name_create` (the `Create "x"` entry)
  reuses by `=ilike`, but the Create New form doesn't.

## What the database shows

Create New: one `project_tags` row (`name {"en_US": "<name>"}`, chosen `color`, `create_uid` /
`write_uid` me, dates now), created **before** the to-do is saved (an orphan if the form is
then discarded). Picking from the list writes nothing until the to-do is saved.

## Anti-patterns

- A modal over a modal to see more than 8 tags, and a second form dialog to create one with a
  colour. Odoo's own `Create "x"` already creates tags; the only extra thing Create New gives is
  choosing the colour at creation.
- The orphan tag on Discard (same as Q-F3 of chunk 02).
- Create New allows "office" beside "Office" (two tags differing in case).

## What Vantage already does

- A searchable, sortable, paged list over `tags`: the API entity already serves it (filter on
  `label`, sort on `label`); nothing new on the server.

## Our design (to settle with Q-T4)

- **A (familiar)**: dialog `TagSearchDialog` in the web app: title "Search: Tags", search box,
  list (checkbox, colour dot, name; "on your to-dos" first is NOT applied: Odoo's dialog is A-Z),
  Select / Create New / Close. Create New = a small inline row in the dialog (Name, the 11
  colour dots, Create) that adds a **pending** new tag with that colour to the form (created on
  Save, as Q-F3). Needs `save_todo` / `create_todo` `new_tags` items to accept
  `#{ name, color }` beside plain strings, and the same case-insensitive reuse as `Create "x"`.
- **B (ours, recommended)**: no dialog. The dropdown shows the 8 and then "Show all tags (21)",
  which expands it into a scrolling list of every tag (same order and divider as
  `picker-order.md`). The colour of a pending new tag is chosen by clicking its "new" chip (the
  same popover as `recolour.md`, applied on Save).

## How it is checked

Display: on the web screen and in `/gallery` (21 tags, none, a long name). The pending colour
on Save: a step in `tests/scenarios/tags.yaml` (`create-names`, named once Q-T4 is answered).

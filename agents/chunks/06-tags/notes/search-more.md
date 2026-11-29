# "Search more..." and "Create New" in the tag picker

Decided 2026-11-29 (the user, Q-T4 = B): **no dialog**. The dropdown itself lists every
matching tag as you type and scroll, with `Create "<text>"` at the bottom. No new screen, no
wireframe. Odoo's dialog is described below only so the difference is on record.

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

## Our design (Q-T4 = B)

- `TagField` dropdown: every tag matching the text (all of them with no text), in the order of
  `picker-order.md` (divider "Other tags"), in a list about 8 rows high that scrolls; keyboard
  ↑/↓ moves through all of it. `Create "<text>"` is the last option when no tag has that name
  (ignoring case), then "Manage my tags…" (`my-tags.md`). Chosen tags hidden. Picking several
  in a row keeps the dropdown open.
- A **pending new tag's colour**: its "new" chip opens the same colour popover as
  `recolour.md` (no "Hide on cards"); the colour is kept in the form and sent on Save.
  `save_todo` and `create_todo` accept `new_tags` items as plain strings (random colour 1-11, as
  now) or `#{ name, color }` (color 1..11, else "Pick one of the 12 colours"); an existing tag by
  that name (case-insensitive, `translated-names.md`) is reused and its colour is **not**
  changed. Without a pick, the colour stays random, as Odoo's `Create "x"`.

## How it is checked

Display: on the web screen and in `/gallery` (21 tags, none, 60 tags scrolling, a long name).
The chosen colour on Save: `tests/scenarios/tags.yaml#create-names`, step "Mitchell creates a
tag with a chosen colour from the form" (what-if `chosen-colour-existing-name`).

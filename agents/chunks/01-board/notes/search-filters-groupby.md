# Search, filters, group by, empty state

Studied 2026-11-28 on admin's board (http://localhost:8070/odoo/to-do), the search view
`project_todo/views/project_task_views.xml:project_task_view_todo_search` and the kanban
renderer. Reads only, except group-by-priority drags (rows below).

## What Vantage already does

- Filtering, sorting and counting on the server: the API entity's `filter:` whitelist and
  `sortable:`; the web client builds conditions (`vantage-web`: "leave sorting, filtering and
  paging to the server"). Nothing to build but the whitelist entries.
- Who sees what: the `todo` row rule; filters only narrow it.
- Live updates while a filter is on: the NOTIFY setup of round 1.

## What the user sees

Search box with the facet "Open" on by default. Typing offers "Search Title for: …" and
"Search Tags for: …"; Enter takes the first. The ▾ toggle opens three panels:

- **Filters**: Open, Closed, Closed On ▸, (separator) Deadline ▸, Custom Filter… (left out:
  "Around the request").
- **Group By**: Priority, Deadline ▸ (Year, Quarter, Month, Week, Day; Month by default), Tags,
  Custom Group (left out).
- **Favorites**: Save search (left out).

"Closed On" and "Deadline" open a period list: Today, This Week, This Month, This Quarter,
This Year, the last three months by name (November, October, September), Q4-Q1, the last three
years (2026, 2025, 2024), Custom Date…. Choosing one adds its own facet ("Closed On: November")
with ‹ › arrows that step the period.

## Exact meanings (`project_task_view_todo_search`)

| control | condition |
|---|---|
| Title search | `name ilike %text%` |
| Tags search | a tag of the to-do whose name `ilike %text%` |
| Open | `is_closed = False` → `state NOT IN ('1_done', '1_canceled')` (`project_task.py:_search_is_closed`) |
| Closed | `state IN ('1_done', '1_canceled')` |
| Closed On: period | `state IN (closed)` AND `date_last_stage_update` inside the period (user's time zone) |
| Deadline: period | `date_deadline IS NOT NULL` AND `date_deadline` inside the period |

Combination rules (seen): Open and Closed are one group, so both on = OR (everything). A date
filter is its own facet and is ANDed with the others: "Open" + "Closed On: November" shows
nothing. Search terms in one facet are ORed, facets are ANDed.

## Group by

- **Personal stage** (default, no facet shown on the kanban): my columns, empty ones included,
  folded ones as strips (round 1).
- **Priority**: one column per priority value **present** (no empty columns), ordered Urgent,
  High, Medium, Low (priority desc); each with "+" and the progress bar. Dragging a card to
  another priority column writes the priority (with its tracking message) and renumbers the
  target column like a reorder (seen: 137 Low → Medium wrote `priority '1'`, message
  `<div>Low priority → <b>Medium priority</b> <i>(Priority)</i>\n</div>`, and sequences 10, 11,
  12 on 139, 138, 137).
- **Deadline**: one column per period with to-dos ("December 2026", …) plus "None". Cards
  **can't move between columns** (`web/static/src/views/kanban/kanban_renderer.js:canMoveRecords`:
  only char, boolean, integer, selection and many2one groupings are movable,
  `MOVABLE_RECORD_TYPES`); reorder inside a column only.
- **Tags**: one column per tag, a to-do with two tags shows in both, plus "None"; no moving
  between columns (many2many).
- Group by applies to the list view too (grouped rows, same groups).

## Empty state

`project_task_action_todo` help: big line "No to-do found. Let's create one!" and "Keep your work
organized by using memos and to-do lists. Your to-do items are private by default, but you can
choose to share them with others by adding them as assignees." With no to-do at all, Odoo
shows it over blurred sample cards (`sample="1"`); with filters that match nothing, the columns
stay and are empty.

## Anti-patterns

- **No way to see archived to-dos.** The search view has no "Archived" filter, yet the list
  offers Unarchive. Only a custom filter reaches them. We add an "Archived" filter (ours; Q7,
  answered 2026-11-28: yes): `active = false`, in the Open / Closed group (OR with them), shown
  in the list and on the board; archived cards drawn at 50 % with an "Archived" label, and
  Unarchive in the card menu while the filter is on.
- **A period facet silently ANDed with Open** ("Open" + "Closed On" = always empty). We turn
  "Open" off when a "Closed On" period is picked, and say so in the facet (ours; Q8, answered
  2026-11-28: yes). Turning Open back on while a Closed On period is set removes the period.

## Our design

- `api/todo.yaml` entity `todos`: add `name` (contains), `date_last_stage_update` and
  `date_deadline` (ranges) to `filter:`; tag search through `todo_tag` (`tag_name` contains) as
  a `where` on the relation, or a `tag_names` contains filter (implementer's choice, one query
  either way).
- Web `SearchBar` (toolbar): text box with the two suggestions, facet chips with ✕, and a
  `FilterMenu` with the three sections above (Open/Closed/Archived, Closed On and Deadline with
  the period list and ‹ ›, Group By Priority/Deadline(+interval)/Tags). State in the URL query
  (`?open=1&closed_on=2026-11&group=priority`) so a reload keeps it.
- Grouped board: `group=priority` columns from the loaded cards; drop calls `set_priority` with
  `exact: true` and `after_id` (new params: `exact` sets the value without the "same star
  clears" toggle; `after_id` renumbers the target priority column with the same rule as
  `move_card`, shared in `lib/board.rhai:resequence`). `group=deadline|tags`: no dragging at
  all. Odoo allows reordering inside such a column, but it only renumbers `sequence` behind
  priority and deadline, so the card snaps back on reload (the same trap as Q5 of round 1); we
  leave it out and say so here.
- Empty state: the two sentences, with a "New to-do" button; no fake sample cards.

## How it is checked

Display and filtering: on the web screen against Odoo with the same filters (counts per column
must match). `set_priority` with `exact`/`after_id`: scenario below.

## Scenario

`tests/scenarios/board.yaml`, scenario `move-and-priority`, step "Mitchell drags a card into
the Medium priority column" (writes priority 1 and renumbers that column).

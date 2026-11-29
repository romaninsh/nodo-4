# Tag picker order: "recently used first"

Decided 2026-11-29 (the user, Q-T3): Odoo's order, with a thin divider and "Other tags" before
the second group. Q-T4 = B: no "Search more..." dialog; the dropdown scrolls through every tag
(`search-more.md`). The dropdown ends with "Manage my tags…" (`my-tags.md`).

Studied 2026-11-29 on to-do 138 (form, Tags field, Mitchell), in
`project/models/project_tags.py:ProjectTags.name_search` and
`project_todo/views/project_task_views.xml` (every To-do `tag_ids` field passes
`context="{'use_user_history': True}"`: form, card, list, calendar). Reads only.

## What the user sees

Click in the Tags field with nothing typed: up to 8 tags, then "Search more...". Typing filters
(name contains, case-insensitive) and adds `Create "<text>"` before "Search more...". Tags
already on the to-do stay in the list, in **bold**; picking one again does nothing new.

Seen on 138 (`shots/odoo-picker-recent.png`): Analyst6Tag, **AnalystNewTag**, Finance, Home,
Meeting, **Office**, Priority, Social, Search more.... Typing "ana": Analyst6Tag, AnalystNewTag,
**Analyst2Tag**, Create "ana", Search more... . Analyst2Tag sorts before Analyst6Tag by name but
comes after it, because no to-do of Mitchell's carries it.

## What the original's code does

"Recently used" is not a recency order. `name_search` with `use_user_history`:

1. Candidate set = the distinct tags on **my last 1000 to-dos by id** (`project_task_user_rel`
   row for me, `task.active`, `task.project_id IS NULL`; done and cancelled to-dos count,
   archived ones don't). Fetched with the model's default order: **by name**.
2. If fewer than the limit, the rest of the matching tags (not in the set), also **by name**.
3. Both steps apply the typed text (`ilike`). The limit is the autocomplete's 8.

So: "tags I use, A to Z; then all other tags, A to Z". The 1000 cap is an optimisation; with
fewer than 1000 to-dos (everyone here) it changes nothing.

## What the database shows

The candidate query, run read-only for uid 2:
`SELECT DISTINCT rel.project_tags_id FROM project_tags_project_task_rel rel JOIN project_task t
ON t.id = rel.project_task_id JOIN project_task_user_rel u ON u.task_id = t.id AND u.user_id = 2
WHERE t.active AND t.project_id IS NULL` → Analyst6Tag, AnalystNewTag, Finance, Home, Meeting,
Office, Priority, Social, Work (9; the dropdown shows the first 8).

## Anti-patterns

- The two groups run together with no divider, so the order looks random ("why is Analyst2Tag
  after Analyst6Tag?"). Ours: the same order with a thin divider and the small heading "Other
  tags" before the second group (Q-T3).
- Tags already chosen are listed (bold) and take places in the 8. Ours: hide chosen tags (as
  built in chunk 02), so the 8 places show tags you can still add.

## What Vantage already does

- Each person's own copy of a column that reads `session.uid` (an `expr:` column, as in
  vantage-faq "translated text"); nothing else to build.
- Sorting on the server: the entity's `sortable:`.

## Our design

- `table/tag.yaml`: new column `on_my_todos` (bool, `expr:` EXISTS over
  `project_tags_project_task_rel` ⋈ `project_task` (active, `project_id IS NULL`) ⋈
  `project_task_user_rel` (`user_id = session.uid`)). No 1000 cap.
- `api/todo.yaml` entity `tags`: add `on_my_todos` to `columns`; `sortable: [label, on_my_todos]`.
  Live: `tag` must also listen to `project_tags_project_task_rel` and `project_task_user_rel`
  (both already have NOTIFY triggers, tests/notify.sql), or the client re-reads `tags` after a
  save that changed tags (implementer's choice; one query either way).
- Web `TagField` (`components/form/ChipFields.tsx`) options: filter by text, drop chosen ones,
  sort `on_my_todos` desc then label; divider + "Other tags" before the first tag with
  `on_my_todos = false` (when both groups show); every match in a scrolling list (about 8 rows
  high, `search-more.md`); `Create "<text>"` at the bottom when the text matches no tag; then
  "Manage my tags…". The same picker in the list's Tags cell (`list-tags.md`).

## How it is checked

Display only, no scenario: on the web screen side by side with Odoo for Mitchell (empty text and
"ana" give the same tags in the same order), and in `/gallery` with both groups, one group, none.

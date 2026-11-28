# Assignees and tags on the form

Studied 2026-11-28 on to-do 176: added Marc Demo and tags Office + a new "Analyst2Tag" (one
save), removed myself, re-added myself, removed Analyst2Tag. Rows: `open-and-save.md`, "What
the database shows". This note is the rule set for those two fields.

## What Vantage already does

- Writing the to-do, the link rows, followers, the notice and the message together:
  `atomic: true` on `save_todo` / `create_todo`.
- Who may be picked: read from `person` (internal, active) and `tag` through the API entities
  `people` and `tags`, already served; nothing new.
- Only an assignee may change them: the body's check, as every board action.
- The binding rules (`agents/README.md`): the to-do row is written whenever tags or assignees
  change; only to-dos, never project tasks (the hooks on `todo_user` and `todo_tag` refuse).

## What the user sees

- **Assignees**: chips (avatar + name, ×). Typing shows matching users ("Marc" → "Marc Demo"),
  then `Invite "Marc"` (creates a user: around the request, left out) and "Search more...".
  The field is required: removing the last chip makes the form unsavable.
- **Tags**: colour chips (×; a click on the chip opens the colour picker, chunk 06). Typing shows
  matches by name (`ilike`, "offi" → "Office"), then `Create "offi"` and "Search more...". No
  "Create and edit". The dropdown lists recently used tags first (`use_user_history`, chunk 06).
- Neither field saves on its own (`open-and-save.md`).

## What the original's code does

- Adding users (`project_task.py:write` with `user_ids`):
  1. the m2m link inserts `project_task_user_rel (task_id, user_id)`;
  2. `_populate_missing_personal_stages`: each new row gets that user's first personal stage by
     `sequence, id` (creating Odoo's 7 defaults when the user has none; ours `ensure_stages`);
  3. `_message_auto_subscribe_followers`: the user's partner follows (default subtypes; here 1);
  4. `_task_message_auto_subscribe_notify`: "You have been assigned to <title>" notice to each
     added user except the writer, with the title **after** this save (5112 had the renamed
     title);
  5. tracking line "Assignees" (seq 3) in the save's message (format and order in
     `open-and-save.md`).
- Removing users: the rel row is deleted (that user's column for it goes with it), no other
  row; they stay followers; tracking line only.
- `date_assign`: set to now only when the to-do had no assignee before the save; cleared when
  none after (the form's `required` makes both unreachable).
- Re-adding someone gives them their **first** column again, not the one they had.
- The domain on `user_ids` (`project_task.py:user_ids`): internal users (`share = false`) or
  project-sharing portal users, active, of the to-do's company or none. For a to-do: internal and
  active. The assignee picker also hides nobody else: any internal user can be assigned
  (sharing, chunk 05).
- Tags: `tag_ids` plain m2m `project_tags_project_task_rel`, **not tracked** (no message). A
  pick of `Create "x"` calls `project.tags.name_create` at once: Odoo looks up an existing tag
  by exact (case-insensitive) name first, else inserts `name {"en_US": "x"}`, `color` random
  1..11 (`project/models/project_tags.py:_get_default_color`), `create_uid/write_uid` me,
  dates now. The new tag exists even if the form is then discarded.
- Who may write a tag (chunk 06): its creator, when on no project; everyone reads.

## Anti-patterns

- **Orphan tags** from a discarded form (above): ours creates new tags inside the save, so a
  discarded form leaves nothing (Q-F3, answered 2026-11-28: created on save).
- **Removing myself** silently makes the to-do vanish from my board (I keep reading it only as
  a follower, and in Odoo a regular user can't even put themselves back). Ours asks first:
  "Remove yourself? The to-do leaves your board; only the other assignees keep it." (Q-F2,
  answered 2026-11-28).
- **The invite entry** in the assignee picker creates users from a to-do: out (user admin is
  around the request).

## Our design

All in `save_todo` and `create_todo` (`open-and-save.md`), helpers in `lib/board.rhai`:

- `apply_users(old_ids, new_ids, people_by_id)`:
  - refuse `[]` → `fail("A to-do needs at least one assignee")`;
  - refuse a user who isn't active and internal → `fail("<name> can't be assigned")` (Q3's rule);
  - `add` = new minus old (in the order given), `remove` = old minus new;
  - line `#{ seq: 3, label: "Assignees", old: names(old sorted by partner name, login),
    new: names(old sorted minus removed, then add in order) }`; no line when add and remove are
    empty.
- In the body, for each added user: `todo_user` insert `{ task_id, user_id, stage_id:
  ensure_stages(user) }` (hook leaves `create_*` NULL), `follow(task, partner)`; after all link
  writes and before the tracking message: `m::assigned(task, new_title, user, me, at)` + its
  `message_partner` and inbox `notification` (Q1, Q2: once, clean title) for each added user ≠ me.
- For each removed user: delete the `todo_user` row. No follower change.
- Removing myself (Q-F2, answered: allowed after a confirmation): the confirmation is the web
  screen's, inline under the Assignees field ("Remove yourself? The to-do leaves your board;
  only the other assignees keep it." · Remove me · Keep me); the action takes no flag and simply
  writes it. Afterwards my `todo_user` row is gone, I stay a follower, the to-do leaves my board
  and my reads (row rule), and the panel closes with a toast "Removed from <title>".
  "Remove me" only takes the chip out of the form; Save writes it with the other changes
  (Q-F1: forms save explicitly). "Keep me" puts the chip back.
- Tags: `new_tags` names → existing tag by case-insensitive label, else `tag` insert `{ label,
  color: random_int(1, 11) }`; then link rows: insert missing, delete dropped. A name that is
  empty after trimming is ignored. No message.
- Web: an `AssigneePicker` (chips with initials avatar like the card, search over `people`
  internal and active, no Invite) and a `TagPicker` (chips in tag colour, search over `tags`,
  `Create "<text>"` as the last entry, created on save; shows "new" on the chip until saved).

## How the rest is checked

- Picker contents (internal users only, tag matches): on the web screen.
- In Odoo after a save in nodo-4 that adds Marc: Marc's notice in his Odoo inbox (a second
  window signed in as Marc), the to-do in Marc's Inbox column, the history line identical to
  Odoo's.
- That a co-assignee's columns are created only through the action: `access_test_run`
  (`personal_stage` insert by Mitchell for Sam outside `save_todo`: refused).

## Scenario

`tests/scenarios/form.yaml`, scenario `assignees-and-tags`: "Mitchell adds Marc and two tags,
one new", "Mitchell removes Marc and a tag"; what-ifs `no-assignee`, `assign-portal-user`,
`remove-myself` (Q-F2: written, and the to-do is gone from my board), `new-tag-exists` (a `Create "office"` reuses Office), `new-assignee-without-columns`.

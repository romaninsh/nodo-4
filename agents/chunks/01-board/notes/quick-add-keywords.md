# Quick add keywords: #tag, @user, !, !!, !!!

Studied 2026-11-28 in the Odoo demo (to-dos 138 and 139), in `project/models/project_task.py`
and in the database. The rows a create writes are in `create-side-effects.md`.

## What Vantage already does

- Running the parser on the server, once, inside the `quick_add` action: nothing to build but
  the parser itself. Vantage's Rhai has no regular expressions, so the grammar below is written
  as a split on spaces and a walk over the words (exact rules below; they reproduce Odoo's
  regular expressions on every case in the scenario).
- Case-insensitive tag lookup: a query on `tag` (`lower(name->>'en_US') = lower(word)`).
- User lookup: a query on `person` (login exact, then name contains).

## What the user sees

The "To-do Title" field has a "?" tooltip: "#tags: Add tags to categorize the to-do / @user:
Assign the to-do to a specific user / !: Mark the to-do as medium priority / !!: high priority /
!!!: urgent. Ensure you follow the correct format and order. For example: "Send invitations
#event @Mitchell !"". Nothing is highlighted while typing; after Add the card shows the cleaned
title, the tags, the stars and the assignees' avatars.

## What the original's code does

`project_task.py:_inverse_display_name`, `_get_group_pattern`, `_extract_tags_and_users`,
`_extract_priority`, `_get_cannot_start_with_patterns`:

1. Gate: the whole title must match `^(?![#!@\s]).+?(?:\s([#@]\S+)|(?:^|\s)(!{1,3})(?=\s|$))*$`.
   So keywords are recognised only when **the title ends with a run of keyword words**, and the
   title must not start with `#`, `!`, `@` or a space. Group 1 = "the trailing run contains a
   #/@ word", group 2 = "the trailing run contains a !-word". Nothing in the gate → the title is
   kept as typed (not even stripped), no tags, no users, priority 0.
2. If group 1: **every** `\s#word` and `\s@word` anywhere in the title is taken (not only in the
   trailing run). A word is everything up to the next whitespace, punctuation included
   (`#home,` is the tag `home,`).
   - Users (`res.users.name_search`): an exact `login` match among active users wins; else
     active users whose name contains the word (case-insensitive). Exactly one match → assigned
     (added to the creator). Zero or several → not assigned, and the `@word` **stays in the
     title**. Portal (customer) users match too (Joel Willis was assigned by `@Joel`).
   - Tags: existing tags whose name `=ilike` the word (case-insensitive equality, where `%` and
     `_` act as wildcards) are linked; the others are created with the typed spelling and a
     random colour 1-11.
   - Every taken `#word` and resolved `@word` is removed together with the space before it.
3. If group 2: the **first** `!`, `!!` or `!!!` word anywhere sets priority 1, 2 or 3, and every
   such word is removed. `!!!!` is not a keyword (and breaks the trailing run).
4. Name = what is left, trimmed.

Examples seen or derived from the code:

| typed | name | priority | tags | assignees |
|---|---|---|---|---|
| `Analyst: keywords #office #AnalystNewTag @Marc !!` (138, seen) | `Analyst: keywords` | 2 | Office (existing, matched case-insensitively), AnalystNewTag (created, colour 8) | me, Marc |
| `Analyst: grammar #home check !!! @Nobody @Joel` (139, seen) | `Analyst: grammar check @Nobody` | 3 | Home (existing) | me, Joel Willis (portal) |
| `Buy #milk for mom` | `Buy #milk for mom` | 0 | none | me |
| `#home Buy milk !` | `#home Buy milk !` | 0 | none | me |
| `Fix ! now #bug` | `Fix ! now` | 0 | bug | me |
| `Fix #bug now !` | `Fix #bug now` | 1 | none | me |
| `Plan ! trip !!!` | `Plan trip` | 1 (the first !-word wins) | none | me |
| `Call @M` (several users contain "m") | `Call @M` | 0 | none | me |
| `Wow !!!!` | `Wow !!!!` | 0 | none | me |

## What the database shows

As in `create-side-effects.md`, plus: a created tag is `project_tags` (`name {"en_US": "…"}`,
`color` random 1-11, `create_uid` me); links in `project_tags_project_task_rel`. A user named by
@ gets an assignee row in their first column, is a follower, and gets the "You have been
assigned" notice. No row records the raw title except Odoo's duplicate notice (see
`create-side-effects.md`).

## Anti-patterns

- **Keywords only count when the title ends with them**, yet once they count they are taken from
  anywhere. Users can't predict it ("Buy #milk for mom" keeps `#milk`, "Fix #bug now !" keeps
  `#bug` but sets the priority). We keep Odoo's grammar exactly (users of both apps see the same
  result for the same text) and make it visible instead: the quick add shows, under the field,
  what will be applied (tags, people, stars) before Add. This preview is ours.
- **`=ilike` wildcards**: `#off%` links the existing "Office". We match tags by exact
  case-insensitive name; `%` and `_` are ordinary characters.
- **Two spellings of one new tag** (`#Foo #foo`) create two tags in Odoo; we create one (first
  spelling).
- **Customers can be assigned by @name**, to a private to-do they can never open, and get
  seven columns created. Ours matches internal users only (`active` and `share = false`); a
  customer's `@word` stays in the title like an unknown name (Q3, answered 2026-11-28).

## Our design

- `lib/quick_add.rhai`: `parse(text)` → `#{ name, priority, tag_words, user_words }` on the text
  alone (no table reads), so the web preview and the action share it.
  Rules, word by word on the text split at whitespace (runs of spaces count as one separator):
  1. If the text starts with `#`, `!`, `@` or whitespace, or has fewer than two words: no
     keywords; `name` = the text unchanged.
  2. A keyword word is `#x` or `@x` (at least one character after the sign) or exactly `!`,
     `!!`, `!!!`. Walk back from the last word while words are keyword words, stopping before
     the first word (the first word is never part of the run). No keyword word at the end → no
     keywords.
  3. `has_tags_users` = the run has a `#`/`@` word; `has_priority` = the run has a !-word.
  4. If `has_tags_users`: from all words after the first, `#x` → tag word `x`, `@x` → user word
     `x`. If `has_priority`: priority = length of the first !-word after the first word.
  5. `name` = the text with each taken word removed together with the whitespace before it
     (unresolved user words are left in place by the action), the rest kept as typed, trimmed.
- `quick_add` resolves: user words among internal users only (`active = true`, `share = false`;
  login exact first, else name contains; exactly one → assigned, else the `@word` stays in the
  title at its place), tag
  words (existing by case-insensitive name, else created), then writes as in
  `create-side-effects.md`.
- Web: the quick add card keeps Odoo's labels and tooltip text, and shows the preview line
  ("Tags: Office · Assign: Marc Demo · ★★") from `parse()` plus a `people` / `tags` lookup on the
  client. The server result is what counts.

## How the rest is checked

- The preview line: on the web screen (vantage-web tests), not a scenario.
- That Odoo shows the same: quick add the same text in both apps and compare the cards.

## Scenario

`tests/scenarios/board.yaml`, scenario `keywords`: one step per row of the table above (seen and
derived, including ambiguous and unknown names and two spellings of one new tag), plus the
what-if `portal-mention` (Q3: "@Joel" stays in the title, Joel is not assigned, no columns are
created for him).

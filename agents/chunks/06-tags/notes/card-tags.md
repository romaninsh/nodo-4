# Tags on cards: hidden (colour 0) tags and the "+N" chip

Studied 2026-11-29: to-do 219 "Analyst6: tag colours" whose only tag (Analyst6Tag, colour 0)
doesn't show on its card (`shots/odoo-card-hidden-tag.png`); code
`web/static/src/views/fields/many2many_tags/kanban_many2many_tags_field.js`,
`web/static/src/core/tags_list/tags_list.js` / `.xml`, `many2many_tags_field.js`
(`DEFAULT_TAG_LIMIT = 8`). Display only.

## What the user sees

- A card shows its tags as colour chips, A-Z, **except colour-0 tags** ("Hide in Kanban"),
  which are left out entirely. The form and the list still show them (grey chip).
- With more than 8 (visible) tags: **7 chips and a grey "+N"** chip (N = the rest), tooltip
  "Click to show more". Clicking "+N" shows all tags on that card (until the board reloads);
  it doesn't open the to-do. With exactly 8, all 8 show.

## What the original's code does

- `KanbanMany2ManyTagsField.tags`: `super.tags.filter(tag => tag.props.color !== 0)`.
- `TagsList.visibleTagCount`: `tagLimit - (tags.length > tagLimit ? 1 : 0)`; the counter is
  `'+' + invisibleTags.length`; `showAllTags` sets `expanded`.

## What we have (chunk 01)

`web/todo/src/components/TodoCard.tsx`: `MAX_TAGS = 8`; shows `tags.slice(0, 8)` and
`+{tags.length - 8}`, so 9 tags show 8 + "+1" (Odoo: 7 + "+2"); "+N" isn't clickable; colour-0
tags show as grey chips. `agents/chunks/01-board/notes/card-details.md` said "0 = no colour, a
plain grey chip, still shown" and "clicking a chip opens its colour picker": both wrong for
cards; corrected here.

## Anti-patterns

- None worth changing. "+N" expanding in place is fine.

## What Vantage already does

- The rows and colours: `todos.tag_ids` and the `tags` entity; nothing new.

## Our design

- `TodoCard`: `tags` = the to-do's tags with `color != 0`, A-Z; if more than 8: the first 7
  and a "+N" chip (`title="Click to show more"`, button, `stopPropagation`, sets local
  `showAllTags`); else all. Chip click opens the to-do (as now).
- Group by Tags keeps a column for a hidden tag (Odoo does); the cards in it just don't show the
  chip.
- Fix `card-details.md` lines on colour 0 and chip clicks (coordinator).

## How it is checked

`/gallery` card states: 0 tags, 1 hidden tag only (no chip row at all), 8, 9 (7 + "+2"), 12 with
2 hidden (8 visible: all show), "+N" clicked. Side by side with to-do 219 in Odoo.

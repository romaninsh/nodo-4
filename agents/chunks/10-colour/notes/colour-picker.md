# Card colour: the picker in the card's menu, what it writes, how the card shows it

Studied 2026-11-29 15:09-15:12 as Mitchell Admin in an isolated browser tab, on to-do 230
"Analyst10: card colour" (quick add in Inbox; kept, now Raspberry, for the user to look at).
Screenshots `shots/01-card-menu.png`, `02-card-teal.png`, `03-card-teal-zoom.png`,
`04-phone-menu.png` (git-ignored).

## What Vantage already does

- The column: `table/todo.yaml` already declares `color` (int). Nothing to add.
- Audit stamps: the `todo` hook `normalise` writes `write_uid` / `write_date` on every write.
- Project tasks refused: the `todo` hook `validate` ("Only to-dos can be changed here, not
  project tasks").
- Live updates: `todo` listens to `project_task` (NOTIFY), so a colour written by anyone (us or
  Odoo) reaches every open board once `color` is in the `todos` columns. Nothing to build.
- Duplicate: `action/duplicate.yaml` already copies `color` (Odoo's Integer is `copy=True`).
- Access: the row rule shows only my to-dos; an assignee check in the body, as every row action.

## What the user sees in Odoo

- **Where**: only on the To-do **board** (kanban). Hover a card (desktop; always visible on a
  touch screen) → the ⋮ button top right → menu: "Set Cover Image", "Delete", then the colour
  grid. No colour anywhere else: not in the list, not in the form, not in the calendar popover,
  not in the Actions menu (see colour-elsewhere.md).
- **The grid**: 12 round swatches, 4 rows of 3 on desktop (shot 01), the current one with a
  check mark ✓. Each swatch's tooltip and aria-label is its name. In order, index = stored value:

  | value | name | swatch hex |
  |---|---|---|
  | 0 | No color | transparent, 1 px grey ring (#adb5bd) |
  | 1 | Red | #ee2d2d |
  | 2 | Orange | #dc8534 |
  | 3 | Yellow | #e8bb1d |
  | 4 | Cyan | #5794dd |
  | 5 | Purple | #9f628f |
  | 6 | Almond | #db8865 |
  | 7 | Teal | #41a9a2 |
  | 8 | Blue | #304be0 |
  | 9 | Raspberry | #ee2f8a |
  | 10 | Green | #61c36e |
  | 11 | Violet | #9872e6 |

  These are Odoo's `$o-colors` (web/static/src/scss/primary_variables.scss), **not** the tag
  palette of chunk 06 (tags use a separate OKLCH set). A to-do with NULL shows "No color" ticked.
- **A click** saves at once (one-click, no Save), the menu closes. No toast, no message.
- **What the card shows: nothing.** Odoo means to draw a coloured stripe on the card's left
  edge (1 px at 50 % + 2 px solid, so about 3 px), but in Odoo 20 the rule never applies: the
  stylesheet compiles to `.o_kanban_record .o_kanban_record_colored::after` (a descendant
  selector) while both classes sit on the same element, so the `::after` gets no `content` and
  is never drawn. Checked in the browser: card 230 has classes `o_kanban_record_colored
  o_kanban_color_7`, its `::after` has `content: none`; the same on the Project app's task
  board (task 60, colour 5). So in Odoo 20 a picked colour is visible only as the ✓ in the
  menu. → **Q-L1**.
- **Phone** (390 px, shot 04): the same dropdown under the ⋮, swatches bigger in 3 columns.
  Odoo's bottom-sheet styling for the grid (6 per row) only applies inside a bottom sheet,
  which the kanban card menu doesn't use here.
- **Keyboard**: none. The menu items are focusable once the menu is open; nothing opens it
  from the keyboard except Tab to the ⋮ button.
- **Done / cancelled cards**: the menu and grid are there too (the card is faded, the picker isn't).
- **Read-only**: the grid is hidden when the field is read-only (`!props.readonly`). On a to-do
  only assignees can open the board card anyway.
- **Live**: another person's open board doesn't change until it reloads.

## What the original's code does

- `addons/project_todo/views/project_task_views.xml:project_task_view_todo_kanban`:
  `<kanban highlight_color="color">`, and in `<t t-name="menu">` the field
  `<field name="color" widget="kanban_color_picker"/>` after "Set Cover Image" and "Delete".
- `web/static/src/views/fields/kanban_color_picker/kanban_color_picker_field.js:selectColor` →
  `record.update({ color: index }, { save: true })`: a plain `write` of `color`.
- `web/static/src/core/colorlist/colorlist.js:ColorList.COLORS`: the 12 names above.
- `web/static/src/views/kanban/kanban_record.js:getRecordClasses` adds
  `o_kanban_record_colored o_kanban_color_<getColorIndex(value)>`; `getColorIndex` takes the
  value modulo 12 (so 13 would draw as Red), NULL → 0.
- `web/static/src/views/kanban/kanban_record.scss` (lines ~44-56): the stripe rules, nested so
  that the `::after` content never applies (the Odoo 20 bug above).
- `addons/project/models/project_task.py:235`: `color = fields.Integer(string='Color Index')`:
  no `tracking`, default copy → no chatter line, copied by Duplicate.

## What the database shows (to-do 230)

| step | project_task 230 | other tables |
|---|---|---|
| quick add | `color` NULL, write_date 15:09:53 | Task Created 5323 (as chunk 01) |
| Teal | `color` 7, write_uid 2, write_date 15:10:22 | none: no mail_message, no follower, no notification |
| No color | `color` **0** (not NULL), write_date 15:11:40 | none |
| No color again (same value) | `color` 0, write_date **15:11:53** (written again) | none |
| Raspberry | `color` 9, write_date 15:12:06 | none |

Odoo's demo: all 41 to-dos have NULL; 19 project tasks have colours 1-11.

## Per task or personal?

**Per task.** `color` is one column on `project_task`: every assignee sees the same colour, and
a colour set by Marc changes Mitchell's card too. It stays when the to-do is converted to a
project task (the conversion writes the same row and leaves `color`), and the Project app's task
board shows (or would show) the same colour. Unlike the column (personal stage), nothing about
it is personal. Not asked: this is how the data is; a personal colour would need a new table.

## Anti-patterns

- **A colour you pick and then can't see** (Odoo 20's broken stripe). Ours draws it (Q-L1).
- **A write when nothing changed** (re-picking the current colour bumps `write_date`). Ours
  writes nothing then, like `set_priority` and `set_deadline`. Harmless difference: Odoo shows
  nothing for it.
- **Colours only reachable by hovering** a small ⋮ on desktop. Ours keeps the menu (familiar)
  and adds a key (C) and a long-press menu on the phone.
- **Values outside 0-11 silently wrap** (modulo 12). Ours refuses them ("Colour is 0 to 11").

## Our design

- **Action `set_color`** (`action/set_color.yaml`): `kind: script`, `table: todo`,
  `atomic: true`, param `color: { type: int }`. Body:
  1. `color` outside 0..11 → `fail("Colour is 0 to 11")`;
  2. I am not an assignee (`todo_user` row for `session.uid`) → `fail("You are not on this to-do")`;
  3. if `row.color == args.color` → write nothing (NULL vs 0 counts as a change: picking
     "No color" on a NULL to-do writes 0, as Odoo would);
  4. else `table("todo").patch(id, #{ color: args.color })` (the hook stamps write_uid /
     write_date and refuses a project task);
  5. return `#{ color: <the value now> }`. No message, no follower, no notification.
- `table/todo.yaml` invariants: add the exception
  `- { type: action, name: set_color, when: 'session.uid != ()' }` beside `set_priority`.
- `api/todo.yaml`, entity `todos`: add `color` to `columns` and `set_color` to `row_actions`.
- **Web** (`web/todo/`):
  - `lib/cardColors.ts`: `CARD_COLORS: { value, name, hex }[]` from the table above (Odoo's
    names, English as in Odoo's UI).
  - `components/ColorGrid.tsx`: the 12 swatches as `role="menuitemradio"` buttons with
    `aria-checked`, `title` and `aria-label` = the name, ✓ on the current one; arrow keys move,
    Enter / Space picks; 4 columns × 3 rows on desktop (more compact than Odoo's 3 × 4, fits the
    menu width), 6 × 2 big targets (40 px) in the phone sheet. Gallery section `/gallery#colour`
    (every value, current = none / 0 / 7, focus, phone).
  - `TodoCard.tsx`: the ⋯ menu ends with a "Colour" label and the grid, below Delete (Odoo's
    place; "Set Cover Image" is postponed). Picking calls `todo.set_color({ color })`,
    optimistic, closes the menu; on failure the toast shows the message and the card goes back.
  - **The card shows the colour** as the user answers Q-L1 (recommended: a 4 px stripe on the
    card's left edge in the swatch hex, full card height, inside the rounded corner; no stripe
    for 0 / NULL). `mockups/colour.html` section 1.
  - Keyboard: with a card focused, **C** opens its menu with focus on the current swatch
    (arrows, Enter, Esc). Added to `components/Overlays.tsx` KEYS: `["C", "Colour the focused card"]`.
  - Phone: the card's ⋯ (always visible on touch) and the long-press open the menu as a
    bottom sheet; the colour grid sits in it with names under the swatches.
    `mockups/colour.html` section 3.
- Where else the colour shows or can be picked: colour-elsewhere.md (Q-L2, Q-L3).

## Scenario

`tests/scenarios/colour.yaml`:
- `colour-carried` (runs now): duplicate copies the colour; rename, priority and done leave it.
- `set-colour` (skipped until `set_color` exists; the implementer removes its `skip:`): NULL on
  a new to-do, Teal → 7 with stamps and no message, No color → 0, same value → no write,
  Raspberry → 9; what-ifs `colour-out-of-range` ("Colour is 0 to 11"), `colour-not-mine`
  (Marc on Mitchell's to-do: "You are not on this to-do"), `colour-project-task` (the hook's
  refusal).

## How it is checked

- The scenario (writes and refusals).
- Access: add a `set_color` case to the to-do access tests (an assignee may, Marc on Mitchell's
  to-do may not, a follower-only reader may not), as for `set_priority`.
- In Odoo after a pick in ours: the card's menu in Odoo's board ticks the same swatch; the chatter
  has no new line; `write_uid` / `write_date` are ours.
- Live: pick a colour in Odoo's board; ours shows the new stripe without reload.

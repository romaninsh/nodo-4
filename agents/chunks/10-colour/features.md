# Chunk 10: card colour (and cover image, postponed), features

Odoo 20 To-do board card menu: `project_todo/views/project_task_views.xml:project_task_view_todo_kanban`
(`highlight_color="color"`; menu: "Set Cover Image", "Delete", `color` with
`widget="kanban_color_picker"`). Studied 2026-11-29 15:09-15:12 as Mitchell Admin in an isolated
tab on to-do 230 "Analyst10: card colour" (kept, Raspberry). Notes: notes/colour-picker.md,
notes/colour-elsewhere.md.

Facts that shape every row below:
- **One integer on the task, `project_task.color`, 0-11** (NULL on a new to-do). Shared by every
  assignee; kept by Duplicate and by Convert to Task. Not tracked: picking writes only `color`,
  `write_uid`, `write_date`.
- **Odoo 20 draws nothing on the card**: the intended 3 px left stripe never renders (a
  stylesheet nesting bug, checked on the To-do and Project boards). Only the ✓ in the menu
  shows the colour. Q-L1.
- **The cover image is postponed** (binding rule 2026-11-28: anything to do with files).

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Colour grid at the end of the card's ⋯ menu on the board (after Delete; Odoo: after Set Cover Image, Delete) | card menu | kanban_color_picker_field.js | | built | | notes/colour-picker.md |
| 12 colours with Odoo's names and swatches: No color, Red, Orange, Yellow, Cyan, Purple, Almond, Teal, Blue, Raspberry, Green, Violet; name on hover; ✓ on the current one (NULL ticks No color) | ColorGrid | colorlist.js:COLORS, `$o-colors` | | built | | notes/colour-picker.md (table) |
| One click saves at once, menu closes, no toast, no chatter line | card menu | `record.update(…, {save: true})` | project_task.color, write_uid, write_date | built | colour.yaml#set-colour | action `set_color` |
| "No color" stores 0 (not NULL); a new to-do has NULL | | | project_task.color | built | colour.yaml#set-colour | |
| Re-picking the current colour: Odoo writes the stamps again; ours writes nothing | | | | built | colour.yaml#set-colour | anti-pattern, notes/colour-picker.md |
| Only 0-11 accepted (Odoo wraps other values modulo 12) | | kanban_record.js:getColorIndex | | built | colour.yaml#colour-out-of-range | ours: "Colour is 0 to 11" |
| Only an assignee may colour a to-do; project tasks refused by the to-do action | | ir.rule, `readonly` hides the grid | | built | colour.yaml#colour-not-mine, #colour-project-task | access test case for set_color |
| Colour is per task, shared by all assignees (not personal) | | project_task.py `color` | project_task.color | built | | notes/colour-picker.md |
| Duplicate copies the colour; rename, priority, done leave it | | Integer copy=True, no tracking | | built (earlier chunk) | colour.yaml#colour-carried | duplicate.yaml copies it |
| Conversion to a project task keeps the colour (same row) | | | | built (earlier chunk) | | convert_to_task leaves `color` |
| The card shows its colour (Odoo means a ~3 px left stripe; invisible in Odoo 20) | card | kanban_record.js/scss | | built | (display) | Q-L1: a 4 px line down the left edge (`ColorLine` in TodoCard.tsx); mockups/colour.html §1 |
| Done / cancelled cards keep the picker; their stripe fades with the card | card | | | built | (display) | |
| List: no colour, no picker in Odoo | list | project_task_view_todo_tree | | built | (display) | Q-L2 (B): ours the same line at the row's start and a small ⋮ per row with the 12 circles (one click saves); mockups/colour.html §2 |
| To-do form / panel: no colour | panel | | | built | | not asked: same as Odoo (explicit-save panel) |
| Calendar: coloured by column, not by card colour | calendar | `color="personal_stage_type_id"` | | built | (display) | Q-L3 (B): column colours kept, plus a small dot in the card colour before each title (month, week, day, year's day list, phone day list; none for No color) |
| Task screen `/task/:id`: no colour (Odoo's task form has none) | task screen | project_task_views.xml `color invisible` | | built | | the Project board's picker belongs to the Project area |
| Live: a colour picked elsewhere (or in Odoo) shows without reload | | (Odoo: reload) | | built | | ours; NOTIFY on project_task already there |
| Phone: ⋯ always visible, menu with bigger swatches 3 per row | 390 px | colorlist.scss | | built | (display) | ours: long-press or ⋯ → bottom sheet, 6 × 2 big swatches with names; mockups/colour.html §3 |
| Keyboard: none in Odoo | | | | built | | ours: C on a focused card opens the grid; arrows, Enter, Esc; listed in "?" |
| "Set Cover Image" in the card menu: pick an image attached to the to-do | card menu | kanban_record.js `set_cover` | project_task.displayed_image_id, ir_attachment | postponed | | files rule (2026-11-28) |
| Cover image shown on the card | card | `attachment_image` widget | ir_attachment | postponed | | files rule |
| Cover cleared when its attachment is removed | | | project_task.displayed_image_id | postponed | | files rule; delete_attachment (chunk 03) already clears it |

Status: 22 rows. 19 `built` (2 of them by earlier chunks), 3 `postponed` (cover image, files
rule). Q-L1..L3 answered 2026-12-01. Built 2026-12-01: action/set_color.yaml, web ColorGrid
(`/gallery#colour`), card line and menu grid, list line and row menu, calendar dot, key C,
phone sheet. Checked end to end on to-do 230; the tick in Odoo's own ⋮ menu wasn't looked at
(the agent may not sign in to Odoo), but the row equals Odoo's own writes (color, write_uid,
write_date only).

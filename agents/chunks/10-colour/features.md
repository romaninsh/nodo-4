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
| Colour grid at the end of the card's ⋯ menu on the board (after Delete; Odoo: after Set Cover Image, Delete) | card menu | kanban_color_picker_field.js | | specced | | notes/colour-picker.md |
| 12 colours with Odoo's names and swatches: No color, Red, Orange, Yellow, Cyan, Purple, Almond, Teal, Blue, Raspberry, Green, Violet; name on hover; ✓ on the current one (NULL ticks No color) | ColorGrid | colorlist.js:COLORS, `$o-colors` | | specced | | notes/colour-picker.md (table) |
| One click saves at once, menu closes, no toast, no chatter line | card menu | `record.update(…, {save: true})` | project_task.color, write_uid, write_date | specced | colour.yaml#set-colour | action `set_color` |
| "No color" stores 0 (not NULL); a new to-do has NULL | | | project_task.color | specced | colour.yaml#set-colour | |
| Re-picking the current colour: Odoo writes the stamps again; ours writes nothing | | | | specced | colour.yaml#set-colour | anti-pattern, notes/colour-picker.md |
| Only 0-11 accepted (Odoo wraps other values modulo 12) | | kanban_record.js:getColorIndex | | specced | colour.yaml#colour-out-of-range | ours: "Colour is 0 to 11" |
| Only an assignee may colour a to-do; project tasks refused by the to-do action | | ir.rule, `readonly` hides the grid | | specced | colour.yaml#colour-not-mine, #colour-project-task | access test case for set_color |
| Colour is per task, shared by all assignees (not personal) | | project_task.py `color` | project_task.color | specced | | notes/colour-picker.md |
| Duplicate copies the colour; rename, priority, done leave it | | Integer copy=True, no tracking | | specced (already built) | colour.yaml#colour-carried | duplicate.yaml copies it |
| Conversion to a project task keeps the colour (same row) | | | | specced (already built) | | convert_to_task leaves `color` |
| The card shows its colour (Odoo means a ~3 px left stripe; invisible in Odoo 20) | card | kanban_record.js/scss | | specced | (display) | Q-L1; mockups/colour.html §1 |
| Done / cancelled cards keep the picker; their stripe fades with the card | card | | | specced | (display) | |
| List: no colour, no picker in Odoo | list | project_task_view_todo_tree | | specced | (display) | Q-L2: ours a stripe at the row's start; mockups/colour.html §2 |
| To-do form / panel: no colour | panel | | | specced | | not asked: same as Odoo (explicit-save panel) |
| Calendar: coloured by column, not by card colour | calendar | `color="personal_stage_type_id"` | | specced | (display) | Q-L3: keep the column colours |
| Task screen `/task/:id`: no colour (Odoo's task form has none) | task screen | project_task_views.xml `color invisible` | | specced | | the Project board's picker belongs to the Project area |
| Live: a colour picked elsewhere (or in Odoo) shows without reload | | (Odoo: reload) | | specced | | ours; NOTIFY on project_task already there |
| Phone: ⋯ always visible, menu with bigger swatches 3 per row | 390 px | colorlist.scss | | specced | (display) | ours: long-press or ⋯ → bottom sheet, 6 × 2 big swatches with names; mockups/colour.html §3 |
| Keyboard: none in Odoo | | | | specced | | ours: C on a focused card opens the grid; arrows, Enter, Esc; listed in "?" |
| "Set Cover Image" in the card menu: pick an image attached to the to-do | card menu | kanban_record.js `set_cover` | project_task.displayed_image_id, ir_attachment | postponed | | files rule (2026-11-28) |
| Cover image shown on the card | card | `attachment_image` widget | ir_attachment | postponed | | files rule |
| Cover cleared when its attachment is removed | | | project_task.displayed_image_id | postponed | | files rule; delete_attachment (chunk 03) already clears it |

Status: 22 rows. 19 `specced` (2 of them already built by earlier chunks), 3 `postponed`
(cover image, files rule). Open: Q-L1 (how the card shows its colour), Q-L2 (list), Q-L3
(calendar).

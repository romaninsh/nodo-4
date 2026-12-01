# Chunk 10 questions

Screens: Odoo, http://localhost:8070/odoo/to-do (the board), signed in as Mitchell Admin. The
to-do "Analyst10: card colour" (id 230, in Inbox) is set to Raspberry for these questions. Our
sketch: `agents/chunks/10-colour/mockups/colour.html`.

## Open

- Q-L1 (How a card shows its colour): on Odoo's board, hover "Analyst10: card colour", click
  the ⋮ at its top right: the menu ends with 12 coloured circles, and Raspberry has a tick. Now
  close the menu and look at the card: nothing on it is pink. Odoo 20 is meant to draw a thin
  coloured line down the card's left edge, but a fault in Odoo's styling stops it from showing,
  on the To-do board and the Project board alike. So today in Odoo you pick a colour and can't
  see it. What should nodo-4's card show?
  A: a coloured line down the left edge, 4 pixels wide (what Odoo means to show, slightly
  easier to see);
  B: the whole card lightly tinted in that colour;
  C: nothing, exactly like Odoo today.
  Recommended: A (sketch section 1). It shows the colour without making the cards hard to read,
  and it is what Odoo will show once it fixes the fault.
- Q-L2 (Colour in the list): switch Odoo to the list (second view button). Odoo shows no colour
  there and has no way to pick one. Should nodo-4's list show the same coloured line at the
  start of each row, so a colour picked on the board is visible in the list too?
  A: show the line, pick colours on the board only;
  B: show the line and add the colour circles to a small menu on each row;
  C: no colour in the list, like Odoo.
  Recommended: A (sketch section 2).
- Q-L3 (Colour in the calendar): switch Odoo to the calendar (third view button). To-dos are
  coloured by their column (Inbox, Today, …), not by the card colour; nodo-4's calendar does the
  same (you agreed in part 8). Keep it that way, or also mark each to-do with its card colour?
  A: keep the column colours only, like Odoo;
  B: keep the column colours and add a small dot in the card colour before the title.
  Recommended: A. One colour meaning per screen is easier to read, and both apps then look
  the same.

## Not asked (decided in the notes, change if the user disagrees)

- The colour belongs to the to-do, so everyone on it sees the same colour, and it stays when
  the to-do becomes a project task. That is how Odoo keeps it (colour-picker.md).
- The 12 colours, their order and Odoo's names (No color, Red, Orange, Yellow, Cyan, Purple,
  Almond, Teal, Blue, Raspberry, Green, Violet), so a colour picked in one app is the same in
  the other.
- The circles sit where Odoo puts them: at the end of the card's ⋯ menu, under Delete. One
  click saves, with no Save button (a one-click board action, like the stars).
- Picking the colour a card already has changes nothing (Odoo saves it again for no reason).
- No colour in the to-do panel, as in Odoo's form: the panel saves with a Save button, and
  the board is where colours are picked.
- No colour on the task screen, as in Odoo's task form. The Project board's colours come with
  the Project area.
- Keyboard: **C** on a selected card opens its colours (arrows, Enter, Esc); added to the "?"
  list.
- Phone: the ⋯ or a long press opens the card menu as a sheet from the bottom, with bigger
  circles in two rows of six and their names (sketch section 3).
- Colours picked by someone else, or in Odoo, appear without reloading.
- "Set Cover Image" and cover pictures on cards wait, with everything else to do with files
  (your rule of 2026-11-28).

## Answered

By the user on 2026-12-01, with Odoo's board and the wireframe open:

- Q-L1: **a coloured line down the card's left edge** (4 px), what Odoo means to show.
- Q-L2: **the line and a picker in the list**: the same line at the start of each row, and the
  12 colour circles in a small menu on each row (one click saves, as on the board).
- Q-L3: **keep the column colours and add a small dot** in the card colour before each title in
  the calendar (month, week, day, the year's day list and the phone day list; no dot for No color).
- Wireframe `mockups/colour.html`: **approved**, with the list picker and the calendar dot added in
  the same style.

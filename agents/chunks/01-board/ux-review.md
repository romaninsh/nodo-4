# UX review: 01 board, 2026-11-28

Both apps used as Mitchell Admin, on the same demo database, at 1280×800 (phone checks at
390×844). Odoo in tab 0 (http://localhost:8070/odoo/to-do), nodo-4 in tab 1
(http://127.0.0.1:50500). Each task starts from the board with the default "Open" filter.
Counts are clicks (or taps), keys pressed besides typed text, and waits over 0.5 s.
Screenshots: `shots/ux-odoo-*.png`, `shots/ux-ours-*.png`.

| # | task | Odoo | ours | verdict |
|---|---|---|---|---|
| 1 | Add a to-do with a tag, a colleague and a star | 1 click, typed `UX: Book room #Office @Marc !`, Enter; ~0.9 s; no feedback on what the keywords will do | 1 click, the same typing, Enter; ~0.8 s; a live preview under the field shows "Tags: Office, Assign: Marc Demo, ★" before saving | ours better (status visibility). The new card is sorted into the column (5th place), while Odoo shows it right under the quick add |
| 2 | Add three to-dos in a row | 0 extra clicks: type, Enter ×3; focus stays in the title; ~0.1 s each | 3 extra clicks: after each Add the focus leaves the field (to the page body), so the next title goes nowhere or into the single-key shortcuts; ~0.3 s each | **ours worse** |
| 3 | Mark one done, then undo | 2 clicks (check, check again); the card stays, dimmed, until reload | done 1 click, the card vanishes at once, no toast, no undo. Undo: Filters, Closed, Esc, find the card, check = 4 clicks, then 2 more to remove the Closed filter | **ours worse** |
| 4 | Move a card to another column | 1 drag | 1 drag, or 2 clicks with the → "Move to" menu | same (ours adds a menu path) |
| 5 | Set and clear a deadline (list) | set: 5 clicks (cell, field, day, Apply, Save); clear: 2 clicks + Cmd+A, Backspace, Enter + Save | set: 1 click + 12 digits + → + Enter (date and time must both be typed in the browser's date-time field); 2 failed attempts: date without time or typed without → saved nothing and said nothing. Clear: 1 click + Backspace + Enter | same: fewer clicks, but error-prone (see change 4) |
| 6 | Find a to-do by tag with search | type `Office`, ↓, Enter: 2 keys; 6 cards | type `Office`, ↓, Enter gives **Title: Office**, 0 cards (arrows don't move the highlight; Enter always takes the first line). 2 errors; works only by clicking "Search Tags for: Office" (1 click), 7 cards | **ours worse** (keyboard); same by mouse |
| 7 | See what was closed this month | 5 clicks (Filters, Closed, Open off, Closed On, This Month); 1 card | 5 clicks, same steps and words; 3 cards | same. Ours lists "October, September, August, 2025…" where Odoo lists the current month and year ("November", "2026") |
| 8 | Archive and restore one | archive: 4 clicks in the list (select, Actions, Archive, confirm); not on the card. Restore: 9 clicks via Custom Filter (Filters, Custom Filter, Include archived, delete rule, Search) and a dead end: the board showed "0 = 1" and no rows until that facet was removed; then select, Actions, Unarchive | archive: 2 clicks on the card (⋮, Archive), no confirmation, no toast, no undo. Restore: Filters, Archived, Esc, ⋮, Unarchive = 4 clicks; but "Open or Archived" mixes the archived card in with 23 open ones, with no mark | **ours better** |
| 9 | Duplicate one | 3 clicks in the list (select, Actions, Duplicate); the card menu has no Duplicate | 2 clicks on the card (⋮, Duplicate); the copy lands in Inbox, not the original's column | ours better |
| 10 | Delete one | 3 clicks (card ⋮, Delete, confirm); dialog "Bye-bye, record!…" | 3 clicks (card ⋮, Delete, Delete); dialog names the to-do and says it can't be undone | same (ours clearer wording) |
| 11 | Edit two at once in the list | 4 clicks (2 checkboxes, star, Update); dialog "Update to:" blank | 4 clicks, same; dialog "Update to: High priority" | same (ours clearer). In Odoo a click on the middle of the priority cell set 3 stars by accident |
| 12 | Main tasks at phone size (390×844) | load 0.3 s. Add: 1 tap + type + Enter. Move: no drag; open the form, tap the stage button, pick, back = 4 taps and 2 page changes. Done: 1 tap. Targets 18×18 px (stars, check) | load 0.2 s. Column strip with counts, one column at a time. Add: 1 tap (44 px "+") + type + Enter, but the field loses focus after Add (the phone keyboard would close). Move: 2 taps (→, column). Done: 1 tap, no undo. Targets: check 32, ⋮ 32, → 32, stars 24 px (the spec says at least 44) | **ours better**. Swipe not tested |
| 13 | Main tasks keyboard-only (ours; Odoo has Alt+C, arrows, Enter only) | — | N, type, Enter adds (keywords work). Then focus is lost and N does nothing while the quick add is open: Esc, N per extra to-do. The new card is not focused: 9 ↓ presses to reach it. D marks done; the card vanishes and the focus goes to the page, no undo key. Shift+→ moves (focus follows), 0–3 sets priority, Enter opens the drawer, / goes to search, ? lists the keys | ours better than Odoo's keys; four focus gaps |

## Changes for ours, most severe first

1. (3) **Quick add keeps the cursor in the title after Add**, on the board and on the phone
   (quick add card in `web/todo/`, after `quick_add` returns: focus the title input again, as
   Odoo does). Today the next title typed goes to the page, where letters are shortcuts: "d"
   marks the focused card done, "n" reopens the quick add. It also costs one click per to-do
   (task 2) and closes the phone keyboard. While the quick add is open, N should focus its
   field instead of doing nothing. This is the team's main complaint ("too many clicks to add").
2. (3) **Done must be undoable where it happened.** Keep a just-done card in its column,
   dimmed with the green check, until the filter is changed or the page reloaded (Odoo's
   behaviour), or show a toast "Done · Undo" for 5 s. With D, keep the focus on that card (or
   move it to the next card) instead of dropping it to the page (tasks 3, 12, 13).
3. (3) **Search suggestions work with the keyboard.** In the search box dropdown, highlight
   the first line, let ↑/↓ move the highlight and Enter take the highlighted line; mark them
   up as a listbox with options. Today ↓ Enter always searches the title, and a tag search by
   keyboard returns nothing (task 6), while Odoo users type exactly that.
4. (3) **Deadline editing in the list never saves an incomplete date as "no deadline".** The
   cell uses the browser's date-time field: a date typed without a time, or a year typed
   without moving to the time part, saves nothing and shows nothing; on a to-do that has a
   deadline the same slip clears it. Use a date picker with an optional time (default 09:00 as
   Odoo shows), refuse an incomplete value with a message next to the cell, and add a clear (×)
   button so clearing is deliberate (task 5).
5. (2) **Archive gives feedback and archived cards are marked.** After Archive show "Archived ·
   Undo"; in the Archived view, dim the card and add an "Archived" badge, and make the Archived
   filter show archived to-dos only (today "Open or Archived" hides the one card among 24)
   (task 8).
6. (2) **A "New" button in the toolbar**, top left as in Odoo, opening the quick add in the
   first column (Alt+C already does). Its users look for it there; ours has only the
   column "+" (familiar beats clever).
7. (2) **Show a new card where the user is looking**: right under the quick add until the next
   reload (as Odoo), with a short highlight, and focusable by ↓ from the quick add (tasks 1, 13).
8. (2) **Phone targets at 44 px** for the check, ⋮ and →, and at least 32 px for the stars
   (card component, small-screen styles). The spec asks for 44 (task 12).
9. (1) **Period lists include the current month and year** in Closed On and Deadline
   ("November", "2026"), as Odoo (task 7).
10. (1) **Relative deadlines worded as Odoo**: "Analyst: list add line renamed" (Dec 5) shows
    "In 7 days" in Odoo and "Next week" in ours.
11. (1) **The → "Move to" arrow on every desktop card** is noise next to the title; show it on
    hover and focus at desktop width, keep it always visible on the phone.
12. (1) The header shows the login "admin" where Odoo shows the name "Mitchell Admin".

## What the original does better that we won't take

- Nothing here: where Odoo is better (focus after add, undo of done, tag search by keyboard) we
  should match it; see changes 1–3.

## Ours is better

- Quick add shows what the keywords will do before saving (tags, assignee, stars).
- Archive and restore from the card and a real Archived filter: 6 clicks against Odoo's 13 and
  its "0 = 1" dead end.
- Duplicate from the card (2 clicks against 3 in the list).
- Phone: one column at a time with a column strip, move in 2 taps instead of opening the form,
  larger targets than Odoo's 18 px.
- Keyboard: D, 0–3, Shift+←/→, / and ? on top of Odoo's arrows and Enter.
- Clearer dialogs: delete names the to-do; multi-edit says the new value.

## Records touched (all removed at the end)

- Odoo, created through Odoo's UI and deleted there: "UX: Book room" (tag Office, Marc Demo,
  1 star), "UX: Row one" (done/undone, archived/unarchived, priority 3 by multi-edit),
  "UX: Row two" (dragged to Today, priority 3), "UX: Row three" (deadline Dec 4 set and
  cleared, done), "UX: Row two (copy)" (duplicate, deleted on the board), "UX: Phone add"
  (id 149; moved to Today from the form, done).
- nodo-4, created through ours and deleted there: "UX: Ours book room", "UX: Ours row one"
  (done/undone, archived/unarchived, priority 2), "UX: Ours row two" (dragged to Today),
  "UX: Ours row two (copy)", "UX: Ours row three" (deadline set and cleared, done),
  "UX: Keys one" (tag Office, moved with Shift+→, priority 2), "UX: Keys two" (done with D),
  "UX: Ours phone add" (moved to Today, done).
- No tags, columns or other records were created or changed.

## Round 2: re-check after the polish, 2026-11-28

Same person (Mitchell Admin), the same board and filters, 1280×800 and 390×844. Odoo hasn't
changed, so its counts are the round 1 numbers. The one new Odoo test was typing during a
save (row 2a). Screenshots: `shots/ux2-*.png`.

| task | Odoo | ours, round 1 | ours, round 2 | verdict |
|---|---|---|---|---|
| New button | "New" top left | none (column "+" and N only) | "+ New" top left, opens the quick add in Inbox with the cursor in the title; 77×44 px on the phone | same (fixed) |
| Add three in a row | 0 extra clicks | +3 clicks, focus lost | 0 extra clicks: the cursor stays in the title after each Add (desktop and phone); new cards show at the top of the column; ~0.8 s per save | same (fixed) |
| 2a. Type the next title during the save | the 2nd title is lost | — | the 2nd title is lost too (field cleared when the save returns) | same; more likely in ours (0.8 s save against ~0.1 s) |
| Done, then undo (click) | 2 clicks, card stays dimmed | done 1 + undo 4 clicks | 2 clicks: the card stays dimmed with the green check; clicking it again undoes | same (fixed) |
| Done, then undo (keyboard D) | no key | D, the card vanished, focus lost | D, D: the card stays and keeps the focus ring | ours better (fixed) |
| Search by tag (keyboard) | `Office`, ↓, Enter | gave Title: Office, 0 cards | `/`, `Office`, ↓, Enter gives Tags: Office, 5 cards; first line highlighted, options are a listbox | same (fixed) |
| Set a deadline (list) | 5 clicks | 1 click + 12 digits + →, Enter; 2 silent failures | 1 click + 8 digits + Enter (date field, time optional, 09:00 filled in) | ours better (fixed) |
| Incomplete date | — | saved nothing, or cleared an existing deadline | "Enter the whole date: day, month and year." under the cell; Esc keeps the old deadline | fixed |
| Clear a deadline (list) | 2 clicks + 3 keys + Save | 1 click + Backspace + Enter | 1 click on the × that shows when the pointer is over the cell | ours better; see what is left (1) |
| Archive, Undo from the toast | — (4 clicks, list only) | 2 clicks, no feedback | 2 clicks; toast `Archived "UX2: Row one" · Undo`; Undo puts it back: 3 clicks in all | ours better |
| Restore from the Archived filter | 9 clicks and a dead end | 4 clicks, the card hidden among 24 open ones | Filters, Archived, Esc, ⋮, Unarchive = 4 clicks; Archived now replaces Open (4 cards), each with an "Archived" badge | ours better |
| Phone targets (390×844) | 18 px | check, ⋮, → 32; stars 24 | check, ⋮, →, "+" 44×44; stars 32×32 | ours better (fixed) |
| Phone swipe | — | not tested | a left swipe on the board (touch) moves from Inbox to Today, and the strip follows | ours better |
| Phone add | 1 tap + type | focus lost after Add | the cursor stays in the title | ours better (fixed) |

Also fixed: the header shows "Mitchell Admin"; Analyst: list add line renamed shows "In 7 days"
as in Odoo; the → on cards shows only on hover or focus at desktop width.

### Left for ours

1. (2) **Clearing a deadline by keyboard is not possible.** While the cell is being edited,
   the × is hidden. Emptying the date (Backspace on day, month and year) and pressing Enter
   keeps the old deadline, with no message. Either show the × while editing, or treat an empty
   date plus Enter as a clear.
2. (2) **Text typed while a quick add saves is lost.** The field is cleared when the save
   returns, about 0.8 s later. Clear the field at once on Enter and save in the background, or
   keep any new text. Odoo loses it too, but its save is ~0.1 s.
3. (1) **The × for the deadline shows only on pointer hover.** That is fine for the mouse, but
   it is not reachable on touch or by Tab. Make it focusable and visible on focus.
4. (1) **Unarchive shows no toast,** while Archive does. Add "Restored" for consistency.

### Records touched in round 2 (all deleted at the end)

- nodo-4: "UX2: Row one" (done/undone, archived, restored with Undo, archived, unarchived),
  "UX2: Row two" (done/undone with D), "UX2: Row three" (deadline Dec 4 set and cleared),
  "UX2: Fast one", "UX2: Phone add". "UX2: Fast two" was never created. All deleted in nodo-4.
- Odoo: "UX2: Odoo fast one", deleted in Odoo ("UX2: Odoo fast two" was never created).
- "Welcome Mitchell Admin!" was toggled done and back by one stray D (net unchanged).

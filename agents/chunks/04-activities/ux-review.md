# UX review: 04 activities, 2026-11-28

Both apps used as Mitchell Admin on one to-do, 207 "UX7: activities" (made in Odoo with the
quick add `UX7: activities @Marc`, so Mitchell and Marc are assignees). Odoo in tab 0, nodo-4 in
tab 1, at 1280×800, and 390×844 for the phone. Counts are clicks; typing and keys are listed
apart. Screenshots: `shots/ux7-odoo-*.png`, `shots/ux7-ours-*.png`.

Interference: while I was scheduling the Call in Odoo, the implementer's navigation briefly loaded
nodo-4 in tab 0 and went Back (coordinator's heads-up). That closed my first Call dialog, with
nothing saved. I redid the Call; every count below is from the clean run.

| # | task | Odoo | ours | verdict |
|---|---|---|---|---|
| 1a | Schedule a To-Do for yourself | Activity, Save = **2** (To-Do, +5 days, me preset) | Activity (cursor in Summary), Save = **2**; the date shows "Thu, Dec 3 (in 5 days)" | same |
| 1b | Schedule a Call for Marc with a two-line note | Activity, Call chip, assignee field, `Marc` Enter, note field, type 2 lines, Save = **5** | Activity, Call, "Assigned to" select → Marc Demo (only the to-do's assignees are offered), note box, type 2 lines, Save = **5**. No Role or Phone fields | same; ours shorter dialog |
| 2 | Edit the date | Edit, date, day in the picker, Save = **4** | Edit, date field, type the date, Save = **3**. **Error**: my click landed in the year part, so typing gave year 122026 ("in 43829102 days", accepted). Save then showed "the action failed (error 7d0d1df8)" | **ours worse** (no check on the date, raw error) |
| 3 | Mark one done with feedback | Done, type feedback, Done = **2** | Done (cursor in "Write Feedback"), type, Done = **2**. Buttons in a different order: "Done, Done & schedule next, Discard" (Odoo: "Done & Schedule Next, Done, Discard") | same |
| 4 | Done & schedule next | Done, type, Done & Schedule Next, Save = **3** (To-Do, due Dec 5: the next type and a date counted from the old deadline) | Done, type, "Done & schedule next", Save = **3**; dialog "Schedule the next activity", the same To-Do and Dec 5 | same |
| 5 | Cancel one, and undo it | Edit, Delete = **2**, no question, no undo | Cancel = **1**, toast "Activity cancelled · Undo"; Undo (a real button) put it back | **ours better** |
| 6 | Act from the card's activity icon | icon (18×18), "Schedule an activity", Save = **3**; done: icon, hover the row, ✓, Done = **3** | icon (24×24), "Schedule an activity", Save = **3**; done: icon, ✓ (always visible, with ✎ and ✕), Done = **3** | same; ours shows its row actions without hover |
| 7a | Activity view: filter by a bar segment | click a segment = 1; the other cells dim | click a segment = 1; the column count changes (Email 2 → 1) | same |
| 7b | Click a cell | a popover with the activity and "Schedule an activity" = 1 | the same popover, plus type and due label = 1 | same |
| 7c | Schedule from an empty cell | an empty cell opens the dialog titled "Odoo", with Call preselected but **no Save button**, only "Mark Done" and "Discard": a dead end. The footer "Schedule activity", a to-do picker list, then Save = **3** | an empty cell (Call column, UX7 row) opens "Schedule Activity" with Call checked and Save = **2** | **ours better** |
| 8 | Header badge and menu (Late / Today / Future) | the clock badge mixes all apps: To-Do is the 6th of ~10 groups (Vehicle Contract, Journal Entry, Lead…). Today on To-Do = **2 clicks**, opening a list "My Activities + Today Activities"; I first clicked the wrong group's Future (Vehicle Contracts) | badge "Activities, 3 due" with only To-Do: "0 Late · 3 Today · 2 Future", "Add a To-Do Ctrl+Shift+T". Future = **2 clicks**, opening the list filtered "My activities: Future" | **ours better** (no wrong group) |
| 9 | Add a To-Do from anywhere with the keyboard | Ctrl+Shift+T does **nothing while the cursor is in the search box**, and the board puts it there on load. After clicking the page: Ctrl+Shift+T, type, Add To-Do = **1 click** + keys. Toast "…added to your pipeline", **but the board didn't show the new to-do until reload** | Ctrl+Shift+T works from the search box too; type, Enter = **0 clicks**; the same toast, and the card appears on the board at once | **ours better** |
| 10 | Phone (390×844) | card icon 18×18; popover with Planned and "Schedule an activity". Odoo's chatter was not shown under the form in this window (as in chunk 03), so not compared further | card icon 24×24 opens a full-width sheet: Done / Edit / Cancel 44 px high, "Schedule an activity" 364×44. Done with feedback = 3 taps; schedule from the sheet = 2 taps (Save 64×44 at the top) | ours better |

### What ours wrote, seen in Odoo

- Planned Activities list: ours' To-Dos and Call show like Odoo's ("Due in 7 days: To-Do for
  Mitchell Admin", Done / Edit).
- Done messages: the same markup as Odoo's own. The `oi` icon (`check`, `phone`), "Call
  (originally assigned to Marc Demo)", the note's two lines and the feedback all look
  identical to the Call Odoo marked done 8 minutes earlier.
- Marc's assignment notice: not checked. It goes to Marc's inbox, which needs signing in as Marc
  in a second window (the user's step). The Call row itself shows "for Marc Demo" in both apps.
- In ours, Odoo-written done messages show "☎" (an emoji telephone) and "✓" as the type icon.
  Odoo draws its own phone and check icons; see change 3.

## Changes for ours, most severe first

1. (3) **Check the due date, and say what went wrong.** The edit dialog accepted a 6-digit year
   (122026, "in 43829102 days") and Save answered "the action failed (error 7d0d1df8)". Limit
   the year to 4 digits, refuse a date more than a few years out with "Pick a date before
   2030" next to the field, and turn server errors into words.
   (Schedule/Edit dialog, `due date` field; `save_activity` errors.)
2. (2) **Done popover button order and words as Odoo**: "Done & Schedule Next" first, then
   "Done", then "Discard" (ours has them swapped, with lower case). People who use both apps
   click by position.
3. (1) **Type icons in the chatter**: draw Odoo's check/phone/mail icons (or the same icon set as
   the type chips: ✓, phone, envelope) instead of the "☎" emoji for messages Odoo wrote.
4. (1) **One save key**: the schedule dialog says "Alt+S save", but in "Add a To-Do" Alt+S did
   nothing (its hint says "Enter add"). Accept both in both dialogs.
5. (1) **Card activity icon on the phone is 24×24**; make its tap area 44×44 (the sheet it opens
   is already 44).
6. (1) The activity view drops the Document column, while the dialog still offers Document.
   Show the column (empty), as Odoo shows Meeting and Document.

## Ours is better

- Cancel is one click with Undo; Odoo deletes from inside Edit with no way back.
- Scheduling from an empty cell works (Odoo's dialog has no Save there).
- The header menu shows only To-Do, so you can't open another app's group by mistake.
- Add a To-Do works from the search box, adds with Enter, and the new card shows at once.
- Row actions in the card popover are visible without hovering, and the phone gets a full-width
  sheet with 44 px buttons.
- Live: the to-do Odoo's wizard made appeared on our board without a reload.

## Records touched (all cleaned up)

- Odoo, made in Odoo: to-do 207 "UX7: activities" (To-Do for me, rescheduled to Dec 10 and done
  with "Booked, all fine"; Call for Marc with a two-line note, done with "Called, toner on its
  way" and the next To-Do scheduled; that To-Do cancelled; a To-Do from the card done; a To-Do
  from the activity view footer). "UX7: odoo wizard" (from Add a To-Do). Both deleted in Odoo,
  with their activities and messages.
- nodo-4, on 207: the same steps (To-Do, Call for Marc, a date edited after one failed save, done
  with feedback, Done & schedule next, cancel and Undo, done from the card, a Call from an empty
  cell, done on the phone, a To-Do scheduled on the phone). "UX7: ours wizard" (Add a To-Do):
  deleted in ours.

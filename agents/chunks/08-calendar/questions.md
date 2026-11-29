# Chunk 08 questions

Screens: Odoo tab 0, http://localhost:8070/odoo/to-do then the calendar icon (3rd view button),
or directly http://localhost:8070/odoo/to-do?view_type=calendar. Signed in as Mitchell Admin.

## Open

- Q-K1 (Time for a to-do made on a day): calendar, Month. Click an empty part of a day,
  type a title, Create; open the to-do: its deadline is that day at **7:00 PM**. In Week or Day
  you click an hour, so the to-do gets that time. Odoo picks 7 PM only because its calendar
  treats "a whole day" as 7 AM-7 PM and keeps the end. Elsewhere a deadline picked without a time
  is 9:00 AM (our form) or midnight (Odoo's "Add a To-Do"). Which time should nodo-4 give a to-do
  made on a day in Month or Year? A: 7 PM like Odoo, so the same to-do sits at the same place in
  both apps; B: 9:00 AM like our form; C: end of the working day, 5 PM. Recommended: A.
- Q-K2 (Phone): resize the window to a phone, or open the calendar on a phone. Odoo squeezes the
  month into seven 55-pixel columns where titles wrap into fragments. Ours: open on a **day
  list** (a strip of this week's days at the top with coloured dots, the chosen day's to-dos as
  big rows below, "+ Add on Tue 1"), Month and Year still in the scale menu? Or keep Odoo's
  month grid with swipe (familiar)? Recommended: the day list (the team's complaint: slow and
  fiddly on the phone). New screen: needs a wireframe.
- Q-K3 (Mark done from the calendar): click any to-do: Odoo's popover has Title, Priority,
  Tags, Personal Stage, then Edit and Delete; no way to tick it done. Ours: add the board's done
  check to the popover (one click; with the Open filter the to-do then leaves the calendar, with
  an "Undo" toast)? Recommended: yes, the most common thing to do with a to-do on its day.
- Q-K4 (Holidays shaded): Year view: Feb 13 and Dec 25 are shaded like weekends: the company's
  public holidays from its working-time settings (Odoo's Employees/Time Off side). Shade them in
  nodo-4 too (holiday name on hover), or weekends only? Recommended: shade them (one small read;
  a to-do on Christmas is worth noticing).
- Q-K5 (Keywords in calendar quick create): Month, click a day, type "Pay rent #home @Marc !":
  Odoo keeps those words in the title (no tag, no Marc, no priority), unlike the board's quick
  add, which understands them. Ours: understand them here too (same words as the board), or
  keep the title as typed like Odoo? Recommended: understand them (one way of typing everywhere).
- Q-K6 (Resize in Week/Day): Week view, drag the bottom edge of a to-do: Odoo lets you stretch
  it, then forgets (a to-do has a deadline, not a duration; on reload it is one hour again).
  Leave resizing out of nodo-4 and keep only dragging? Recommended: leave it out.

## Not asked (decided in the notes, change if the user disagrees)

- Colours: by your column, with Odoo's calendar colours per column id (so the same to-do has
  the same colour in both apps) — calendar-view.md.
- Moving in Month keeps the time of day (Odoo adds an hour on every move: a bug) — move.md.
- Popover "Edit" opens our to-do panel with its chatter instead of a second, chatter-less form;
  "Title" row dropped; the date shows its time; delete asks in our words — popover.md.
- Quick create's words: "New to-do", "Add", "More…" (the panel), "Give the to-do a title"
  instead of "New Event" / "Meeting Subject" — quick-create.md.
- Scale and date kept in the address, so a reload or Back returns to the same week.

## Answered

All answered by the user on 2026-11-29 with Odoo's calendar open, as recommended:

- Q-K1: a to-do made on a whole day (Month, Year) gets **7 PM**, like Odoo.
- Q-K2: on a phone, a **day list** (this week's strip, the chosen day's to-dos as big rows, "+ Add").
- Q-K3: a **done tick in the popover**, with an Undo toast.
- Q-K4: **shade the company's public holidays**, name on hover (query table `unusual_day`).
- Q-K5: calendar quick create **understands #tag @user !** like the board's quick add.
- Q-K6: **no resizing**; only dragging moves a to-do.

The "Not asked" decisions above stand, except the popover's:

- Q-K7 (the user, on the calendar wireframe, 2026-11-29): "open as edit when clicked, with ok
  button". Clicking a to-do opens it straight in edit mode: a compact form anchored to the
  event (a bottom sheet on the phone) with the done tick, title, deadline (date and time),
  stars, tags and column, all editable; **OK** saves (explicit, one `save_todo`, one tracking
  note); Cancel / Esc closes, with changes "Save changes?" Keep editing / Discard / Save;
  **More…** opens the full panel; Delete stays. The same for a line of the year's day list and
  the phone's day-list rows. → notes/popover.md, mockups/calendar.html sections 1 and 5,
  calendar.yaml#edit-in-place.

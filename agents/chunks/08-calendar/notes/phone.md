# The calendar on a phone

Studied 2026-11-29 at 390×844 (`shots/14-phone.png`), the window set back to 1294×901 after.

## What Vantage already does

Nothing specific: a web layout question. The board's phone rules (chunk 01: one column at a
time, swipe, big targets; `lib/useMedia.ts` `(max-width: 767px)`) set the style.

## What the user sees in Odoo

- Header: hamburger, "To-dos", the systray; a single calendar icon (the view switcher folded
  into one button); the search bar; "Month ▾", "Today", "November 2026"; no ← → arrows
  (swiping left/right changes the period); the side panel folded behind a ‹ tab.
- The month grid squeezed into 7 columns ~55 px wide: titles wrap letter-group by
  letter-group ("Analyst / month / create / #Analys…"), so a busy week is very tall; week
  numbers still in the margin.
- Tapping a to-do opens the popover full-width; tapping a day opens quick create.

## What the original's code does

- `calendar_controller_mobile.scss`, `calendar_renderer_mobile.scss`: the same views, smaller;
  `uiService.isSmall` → short day headers, swipe navigation (`useSwipe`), the filter panel as a
  separate screen (`mobile_filter_panel`, empty for To-do).

## Anti-patterns

- **A month grid of unreadable 55 px cells** is the slow, fiddly phone experience the team
  complained about.

## Our design (Q-K2)

Recommended: on a phone the calendar opens on a **day list**: a strip of the week's 7 days at
the top (tap a day; swipe the strip for the next week; dots under days with to-dos, in their
colours), and below it that day's to-dos as big rows (time, title, column colour), "+ Add on
<day>" at the end (quick create for that day at 19:00, or a time picker), tap a row = the
bottom-sheet popover. The scale menu still offers Month (dots only, tap a day → its list) and
Year (tints only). No drag on a phone in the list (the popover's deadline is changed in the
panel); in Month, long-press and drag as on the desktop. Header: the board's phone header
(New, search, the view switcher as one menu).

Built from FullCalendar's `listDay` plus our own week strip (`PhoneDayStrip`), or entirely ours
(a strip and a list are simple); the implementer picks, the gallery shows both widths.
Wireframe needed: `mockups/calendar-phone.html`.

Alternative (familiar): Odoo's squeezed month grid with swipe.

## How it is checked

At 390×844 in both apps on Mitchell's demo to-dos: open, change day, add a to-do, open one; the
Performance pass on a throttled phone profile (one range read per week change).

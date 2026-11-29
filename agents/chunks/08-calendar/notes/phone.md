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

## Our design (the user, Q-K2, 2026-11-29: the day list)

Wireframe: `mockups/phone.html`. Below 768 px the calendar opens on a **day list**
(`PhoneDayList`, ours, no library):
- Header: the board's phone header (New, search, the view switcher as one menu).
- Under it: "December 2026 ▾" (opens the scale menu: Day list ✓, Month, Year) and "Today".
- A **week strip**: seven 44 px day buttons (S M T W T F S, the date, today in a red circle, the
  chosen day filled purple), up to three dots under each day in its to-dos' column colours,
  weekends and holidays shaded (the holiday name under the strip when that day is chosen:
  "Christmas Day"). Swipe the strip (or ‹ ›) for the previous/next week.
- The chosen day's to-dos as **big rows** (min 56 px): a colour bar (column), the time
  ("7:00 PM"), the title, the column name and tags small under it, stars if any; overdue time
  in red as on the card; done ones struck through when Closed is on.
- At the end "**+ Add on Tue 1**": the quick create dialog as a bottom sheet for that day at
  7:00 PM (Q-K1), keywords and preview line as on the desktop.
- Tap a row = the compact edit form as a bottom sheet (popover.md, Q-K7: done tick, title,
  deadline, stars, tags, column; OK, Cancel, More…, Delete).
  The row's round check on the left ticks it done at once (toast with Undo), as on a card.
- Empty day: "Nothing due on Tue 1." and the "+ Add" row.
- No drag in the list (change the deadline in the panel); in Month (dots only, tap a day →
  its list) and Year (tints only) nothing is dragged on a phone.
- URL as on the desktop (`scale=list` on phones by default, `date=`).

Reads: the strip's week (`date_deadline` gte Sunday, lt next Sunday), one window per week.

## How it is checked

At 390×844 in both apps on Mitchell's demo to-dos: open, change day, add a to-do, open one; the
Performance pass on a throttled phone profile (one range read per week change).

# The task side panel (opened from a board)

Decision (the user, Q-P5, 2026-12-02): from a board a task opens in a side panel for triage
(stage, assignees, deadline, priority, tags, short description, chatter) with "Open full page"
to `/project/task/:id`; links from notifications, emails and lists open the full page. Saving
is explicit everywhere (README, binding).

## What Vantage already does

- Reads by id through the existing `tasks` entity (`api: list: false`), live by NOTIFY.
- `save_task` (chunk 09) is the task's Save, guarded by Odoo's rules; refusals in words.
- The chatter on tasks runs on `todo_detail` today (review #8 generalises it to
  `(model, res_id)` in P05); nothing new for P01.

## What exists in nodo to reuse

`TodoPanel.tsx` (the to-do panel: right-hand drawer 760 px, header with pager and ⋮, Save /
Discard, Ctrl+S / Alt+S, `SaveChangesPrompt`, phone full screen), `TaskPage.tsx` (the task's
full page: stage bar `form/StageBar.tsx`, title row, `ChipFields` for assignees and tags,
`DeadlineField`, `PriorityStars`, the description viewer, `Chatter`), and review #10's
`lib/useRecordForm.ts` (values, dirty, flush, discard, prompt) which both should use: P01
builds it, as the panel would otherwise be the third copy.

## Our design (`components/task/TaskPanel.tsx`, mockups/task-panel.html)

- Route `/project/:projectId/task/:taskId` over the board (the board stays mounted and scrolls
  nowhere); Esc / Close / the board's background returns to `/project/:projectId` with the
  filters kept; the pager (↑ ↓ / J K) walks the cards in board order (To-do's `onOrder`).
- Header: breadcrumb "Office Design / AnalystP01: stage moves", pager "3 / 22", **Open full
  page** (↗, also Shift+Enter), ⋮ (nothing in P01 but "Copy link"; Duplicate/Archive/Delete
  arrive with P02), Close.
- Body, top to bottom (the triage fields only):
  1. stage bar, clickable (the project's stages; folded under "…"; time in the current stage
     from `duration_tracking`, Odoo's "1m");
  2. title (editable) with priority stars and the state button (same menu as the card);
  3. two columns: Assignees, Customer (read-only here) | Tags, Deadline; a muted line under
     them for what the full page has: "Milestone, sub-tasks, dependencies and time are on the
     full page" (room for P08-P11 to add a one-line summary each: "↳ 0/1 sub-tasks",
     "Blocked by 2");
  4. **Description, short**: the first ~8 lines of the HTML, read-only, with "Edit on full
     page" (Q-B7);
  5. the chatter (Send message / Log note, followers, messages), as on the full page.
- Footer bar (sticky): **Save** (Ctrl+S / Alt+S) and **Discard**; disabled until something
  changed; "Unsaved changes" dot in the header. Closing, paging or "Open full page" with
  unsaved changes asks "Save / Discard / Keep editing" (`SaveChangesPrompt`).
- Saving calls `save_task` with the changed fields only; `save_task` gains `stage_id` and
  `state` (move-task.md: the same `lib/task/stage.rhai` writer, one tracking message for the
  save), and returns `events` for the toast (Q-B6).
- Read-only for people who can read but not write (Monica on a followed task: Odoo's employee
  rule): fields shown as text, no Save; she can still post in the chatter (chunk 09).
- Phone: full screen sheet, Save in the top bar, the stage bar scrolls sideways.

## How it is checked

`panel-saves-stage` (the stage through Save). The rest is display: web tests on the panel in
the gallery (`/gallery#task-panel`: clean, dirty, saving, refused, read-only, long title,
phone), and a check in the browser that Save writes one message as Odoo's form does.

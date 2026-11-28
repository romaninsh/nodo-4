# 02 form: questions

## Open

(none; the questions as asked are kept below for reference)

## Asked

- **Q-F1 (open-and-save, when the form saves)**: screen http://localhost:8070/odoo/to-do/176,
  click a star and the done check: the cloud "Save manually" and × appear and nothing is saved
  until you click the cloud or leave the page. On the board the same star saves at once. Ours
  proposes saving the form by itself about 1 s after the last change and at once on leaving,
  keeping × Discard while a change is pending. Odoo's way gives one history line per save
  ("Title, Assignees, Deadline" together); autosave may split one sitting into a few lines.
  Recommended: autosave (nothing lost, no button to forget). Or keep Odoo's Save button?
- **Q-F2 (assignees-and-tags, removing yourself)**: screen http://localhost:8070/odoo/to-do/176,
  Assignees: click × on "Mitchell Admin", then the cloud. The to-do leaves your board (you only
  follow it now; a regular user can't even add themselves back). Recommended: allow it after a
  confirmation ("Remove yourself? The to-do leaves your board; only the other assignees keep
  it."). Or refuse it ("Ask another assignee to remove you"), or allow it silently as Odoo?
- **Q-F3 (assignees-and-tags, new tags)**: screen http://localhost:8070/odoo/to-do/176, Tags:
  type a new name, pick `Create "…"`: Odoo creates the tag at once, so it stays in the tag list
  even when you then discard the form (tag 19 "Analyst2Tag" was created that way). Recommended:
  create it when the to-do is saved (a discarded form leaves nothing). OK?
- **Q-F4 (description, untitled to-dos)**: screen http://localhost:8070/odoo/to-do/new, type
  only a description and click the cloud: "Missing required fields". Odoo's code would name the
  to-do from the description's first line (or "Untitled to-do"), but the form never lets that
  happen; only the "Add a To-Do" dialog (chunk 04) does. Recommended: same as Odoo (title
  required on the form; the first-line rule for chunk 04). Or let our form save with an empty
  title and take the first line (one field less to fill)?
- **Q-F5 (open-and-save, form or panel)**: screen http://localhost:8070/odoo/to-do, click a
  card: Odoo replaces the board with the form. Recommended for ours: on a computer a wide panel
  sliding over the right of the board (the board stays visible, Esc closes, the link still
  opens it), on a phone the full screen. Or a full page like Odoo?

## Answered

All answered by the user on 2026-11-28, each with the Odoo screen open, as recommended:

- Q-F1: ~~autosave~~ **CHANGED by the user on 2026-11-28 (after using it): forms save
  explicitly.** "When I click an item it opens for editing; if I accidentally make a mistake it's
  auto-saved. I want forms to be saved explicitly." So: nothing in the panel saves until Save
  (button, or Alt+S / Ctrl+S). That includes the title, stars, done, stage bar, assignees, tags,
  deadline and description, which matches Odoo's form. Discard drops the changes. Closing (Esc, ×,
  clicking the board, paging, New) with unsaved changes asks "Save changes? Save / Discard / Keep
  editing", and never saves silently. Board and list one-click actions (card stars, done, drag,
  quick add) still act at once, as in Odoo. One save = one history line again.
- Q-F2: removing yourself as an assignee is **allowed after a confirmation**: "Remove yourself?
  The to-do leaves your board; only the other assignees keep it."
- Q-F3: a new tag is **created on save**, not when it is picked.
- Q-F4: **title required on the form**, as in Odoo. The first-line rule is for "Add a To-Do"
  (chunk 04).
- Mockups approved by the user on 2026-11-28, unchanged: mockups/form-panel.html
  (form-panel.approved.png) and mockups/form-phone.html (form-phone.approved.png).
- Q-F5: **side panel** on a computer (wide, over the right of the board, Esc closes, `/todo/:id`
  still opens it directly), full screen on a phone.

## Postponed

(none)

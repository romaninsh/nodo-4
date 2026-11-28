# Chunk 04 activities: questions

Study record: to-do 205 "Analyst4: wizard to-do", http://localhost:8070/odoo/to-do/205 (tab 0,
Mitchell Admin).

## Open

None.

## Answered

- Wireframes approved by the user on 2026-11-28, unchanged: schedule-activity-dialog,
  activity-list, activity-popover, activity-view, activities-menu, add-todo-dialog (HTML in
  mockups/, with `*.approved.png` beside each).

All answered by the user on 2026-11-28, each with the Odoo screen open:

- Q-A1: an activity can be given **only to the to-do's assignees**.
- Q-A2: **no Meeting** chip in nodo-4.
- Q-A3: Email, Call and Document stay **plain activities** (no composer, no phone box, no upload).
  Also, the user's standing rule: **anything to do with files is postponed** (adding, opening,
  downloading, Document uploads, cover images from attachments). Mark those `postponed`.
- Q-A4/Q-A5: **no Role** field. New activity notes use a **simple text box** with line breaks;
  Odoo-written note HTML is always kept.
- Q-A6: a **Cancel** button on each activity, immediate, with an "Activity cancelled · Undo" toast.
- Q-A7: Add a To-Do keeps **Summary required** and **assignee = me**, as in Odoo.
- Q-A8: a **header badge** (my late + today to-do activities) with a menu (Late / Today / Future
  and an "Add a To-Do" button).
- The binding rule applies: the schedule and Add a To-Do dialogs save explicitly; closing with
  changes asks first.

Applied 2026-11-28 to the five notes, `features.md` and `tests/scenarios/activities.yaml`
(`note_text` + `note_html`, `restore_activity` for Undo, assignee check "<name> isn't on this
to-do", Meeting refused like another model's type).

### The questions as asked

- **Q-A1 (who can be given an activity)**: /odoo/to-do/205 → Activity → "Assigned to" lists every
  internal user; Odoo let me give a Call to Marc, who isn't on the to-do (he became a follower and
  can read it in Odoo, but can't open it in nodo-4). Only the to-do's assignees, or any colleague?
- **Q-A2 (Meeting type)**: the Meeting chip creates a calendar event. Leave it out, or a plain
  dated activity?
- **Q-A3 (Email, Call and Document extras)**: the envelope composes an email, Call adds a phone
  box, Document an upload button. Keep all three plain?
- **Q-A4 (Role)**: leave the Role field out?
- **Q-A5 (the note box)**: a simple text box for new notes, or bold/lists/links?
- **Q-A6 (cancelling)**: Odoo deletes from inside Edit with no question. A Cancel button with
  Undo instead?
- **Q-A7 (Add a To-Do)**: keep Summary required and the assignee fixed to me?
- **Q-A8 (header menu)**: a badge with the To-Do number only, and "Add a To-Do" in the menu?

## Postponed

- Document uploads on activities: files are postponed for now (the user's standing rule).

## Wireframes

Drawn 2026-11-28 in `mockups/` (plain HTML, not yet walked through with the user):
`schedule-activity-dialog.html`, `activity-list.html`, `activity-popover.html`,
`activity-view.html`, `activities-menu.html`, `add-todo-dialog.html`.

# 01 board: questions

## Open

(none)

## Answered

Answered by the user on 2026-11-28, each with the Odoo screen open.

- Q1 (create-side-effects, assignment email): when our app assigns someone, write the
  "You have been assigned" notice in the history and Odoo's inbox only. **No `mail_mail` row, no
  email queued.**
- Q2 (create-side-effects, duplicate notice): write the notice **once**, with the clean title.
  We don't copy Odoo's double message.
- Q3 (quick-add-keywords, customers): @name matches **internal users only** (active,
  `share = false`). A customer's name stays in the title.
- Q4 (toggle-done, cancelled to-dos): unticking done **always returns to `01_in_progress`**.
- Q5 (move-and-priority, hand order): **Odoo's order wins** (`state, priority desc, deadline asc
  nulls last, sequence, id desc`). After a drop the card shows at its sorted place. A reorder
  still writes sequences the way Odoo's resequence does.
- Q6 (Done column vs done tick): **independent, as in Odoo**. Dragging to Done doesn't tick a
  card, and ticking doesn't move it.

Round 2, answered on 2026-11-28:

- Q7 (archived to-dos): **add an "Archived" filter** under Open / Closed (ours; Odoo has none).
- Q8 (Closed On with Open): picking a Closed On period **turns "Open" off** by itself (ours).
- Q9 (multi-edit): **all or none, like Odoo**. One atomic write over the ticked rows; if any row
  is refused, nothing changes, and the message names the to-do that blocked it. (This is not the
  analyst's per-row proposal.)
- Q10 (delete text): **our wording**: `Delete "<title>"? This removes the to-do and its history
  for everyone on it. You can't undo this.`
- Q11 (light users): **refuse at sign-in** a user without `base.group_user_regular` (through
  implied groups), with "Your Odoo account doesn't include the To-do app".
- Q12 (columns on first sign-in): **create the seven default columns at first sign-in**
  (`ensure_my_columns`), the same columns Odoo creates.
- Q13 (extra keys): **yes**: 0-3 set the stars, Shift+←/→ move the card to the previous/next
  column, and Alt+C as well as N for New.

## Postponed

(none)

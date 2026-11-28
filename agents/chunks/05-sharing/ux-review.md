# UX review: 05 sharing with colleagues, 2026-11-28

Both apps used as Mitchell Admin, at 1280×800. Odoo in tab 0, nodo-4 in tab 1. Each app got its
own test to-dos ("UX8: odoo one/two" made in Odoo, "UX8: ours one/two" made in ours); 213 and 214
were only looked at. Counts are clicks; typing and keys are listed apart. Screenshots:
`shots/ux8-*.png`.

| # | task | Odoo | ours | verdict |
|---|---|---|---|---|
| 1 | Share a to-do with Marc from the form | Assignees field 1, `Marc` Enter, Save 1 = **2** | "Add" 1, `Marc` Enter ("Unsaved changes"), Save 1 = **2** | same |
| 2 | Share with `@demo` in the quick add | `UX8: odoo two @demo` + Enter: the word is removed from the title but **nobody is added** (Odoo matches the name, not the login `demo`) | the preview says "Assign: Marc Demo" before saving; Enter adds Marc (the card shows MD MA) | ours better (feedback); note that ours also matches a login, which Odoo doesn't |
| 3a | Add Marc to two to-dos at once (list multi-edit) | the Assignees column is hidden: column menu, tick Assignees = 2; tick 2 rows, the cell, `Marc` Enter, **click elsewhere** to get the confirmation, Update = **6 + 2**. Removing Marc from both worked that way ("Remove: Marc Demo"); **adding him to both did not**: after Enter and a click away there was no confirmation, and only the clicked row got Marc | "Columns", Assignees = 2; tick 2 rows, the cell, **click "Add"**, `Marc` Enter, Save, then "Are you sure you want to update 2 records? Field: Assignees / Add: Marc Demo", Update = **6 + 2**. Both rows got Marc | ours better (it worked first time and the confirmation says what changes) |
| 3b | Edit one row's assignees inline | the cell, `Marc` Enter, Save (top) = **2**. The chips' × shows only on hover, and the picker floats over the next column | the cell (a small popover opens), × on Marc, Save = **3** | same |
| 4 | Remove Marc (form) | × on hover, Save = 2 | × (always visible), Save = 2; no question (it's not me) | same |
| 5 | Try to assign Monica Light | offered ("Monica Light / Invite "Mon" / Search more…") | not offered; typing "Monica" shows **nothing at all**, no "no match" line | ours right, but silent |
| 6 | Open the follower-only to-do 213 by link | — | **not done as specified**: Mitchell is 213's assignee (Marc is the follower), so as Mitchell it opens fully editable. The read-only banner needs Marc's session, and I can't sign in as Marc (no password; the user would sign in in a second window) | not checked |
| 7 | "New · shared by Marc Demo" on 214, open it, the mark goes and Odoo's notice is read | Odoo's board has no mark. Mitchell's preference is "By Emails", so Discuss has no Inbox/Notifications tab; the Messages counter stayed at 13 before and after | the card shows "New · shared by Marc Demo"; opening the panel and closing it removes the mark at once | ours better. Odoo's side ("notice read") **could not be seen** in Odoo's UI for a "By Emails" user |

### What ours wrote, seen in Odoo

On "UX8: ours one" (217), every change ours saved shows as Odoo's own tracking line:
"Mitchell Admin → Mitchell Admin, Marc Demo (Assignees)", and back, with "Task Created" first and
2 followers. Native.

## Changes for ours, most severe first

1. (3) **The list's assignee popover puts the focus on "Remove Mitchell Admin"**, not on "Add".
   Typing a name went nowhere, and Enter **removed me**. Luckily "A to-do needs at least one
   assignee" stopped it, but with two assignees Enter removes the first one. Focus the Add field
   when the popover opens (components/AssigneeCell.tsx).
2. (2) **Say when nobody matches** in the Assignees picker: "No colleague named "Monica"".
   Today the list simply doesn't appear, so the user can't tell a typo from a person who can't be
   assigned.
3. (1) **`@login` matching** in the quick add (`@demo` → Marc) goes beyond Odoo, which matches
   names only. It's handy, but confirm it with the user; the preview at least shows who will be
   added.
4. (1) The list's Assignees column is off by default in both apps; since sharing is done there,
   consider showing it by default in ours.

## Not checked

- 213 as a follower (read-only banner, posting a note, refusals): needs Marc's session.
- Odoo marking the notice read when ours opens 214: not visible in Odoo's UI for "By Emails"
  users (the gap in notes/assignment-notice-visibility.md). The mark in ours went away.

## Records touched (all cleaned up; 213 and 214 kept)

- Odoo, made in Odoo: "UX8: odoo one" (215; Marc added in the form, removed and re-added in the
  list), "UX8: odoo two" (`@demo`, Marc added inline). Both deleted in Odoo.
- nodo-4, made in ours: "UX8: ours one" (217; Marc added and removed in the form, added by
  multi-edit), "UX8: ours two" (`@demo` → Marc; Marc removed inline). Both deleted in ours.
- 214 opened in ours, so its "New" mark is gone for Mitchell (that is the feature). 213 opened
  only.

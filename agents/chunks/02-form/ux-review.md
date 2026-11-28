# UX review: 02 form (side panel), 2026-11-28

Both apps used as Mitchell Admin on the same demo database, at 1280×800 (phone at 390×844).
Odoo in tab 0 (http://localhost:8070/odoo/to-do/<id>), nodo-4 in tab 1 (panel over the board,
http://127.0.0.1:50500/todo/<id>). Each app got its own fresh to-do ("UX3: Odoo form",
"UX3: Ours form"), made with the board's quick add and opened from its card. Counts are clicks or
taps; typing is listed apart. Screenshots: `shots/ux3-odoo-*.png`, `shots/ux3-ours-*.png`.

| # | task | Odoo | ours | verdict |
|---|---|---|---|---|
| 1 | Open from the board, edit the title, deadline, a tag, a new tag and an assignee | open 1 (0.5 s, full page); title 1 click; tags 1 click + `Office` Enter + `UX3tag` Enter; assignee 1 click + `Marc` Enter; deadline 2 clicks (field, day); Save 1 = **7 clicks**. The new tag was created at once, before saving | open 1 (0.5 s, the panel slides over the board); title 1; tags 1 + the same typing; assignee 1 + `Marc` Enter; deadline 3 (field, day, Apply); no Save, autosave shows "Saving… / Saved" after ~1 s = **7 clicks**. The new tag is created on save; the card behind the panel updates live | same clicks; ours better (nothing to forget, live card) |
| 2 | Write and format a description, then view and restore an older version | typing, Cmd+B, "- " makes a list, Save ×2. Restore: ⋮, Version History, pick a version, Restore history, Restore (confirm), Save = **6 clicks**. Two versions both read "Just now", so you can't tell them apart. In Odoo the same keys (Shift+←×5, Cmd+B) deleted the selected "oom. " instead of making it bold | the same typing; a formatting toolbar (B, I, lists, checklist, heading, link); bold worked. Restore: ⋮, Version history (the previous version is preselected, the current one is labelled "Current version"), Restore history, Restore = **4 clicks**, saved by itself | ours better |
| 3 | Move it to another column from the form | stage button 1 + Save 1 = 2 | column button 1, autosaved = 1 | ours better |
| 4 | Mark it done from the form | check 1 + Save 1 = 2 | "done" 1, autosaved = 1 | ours better |
| 5 | Remove yourself | × 1 + Save 1 = 2; no warning. The stage bar empties and you stay on a form you no longer own | × 1, then an inline "Remove yourself? The to-do leaves your board…", then "Remove me" 1 = 2; the panel closes to the board. Reopening the link says "This to-do isn't on your board…" with "Back to the board" | ours better |
| 6 | Create a new to-do from the form | "New" on the form 1, the cursor already in the title, type, Save 1 = **2 clicks** | the panel has no "New", and its backdrop blocks the board's "New". So: close (Esc), New 1, type, "Edit" 1 (opens the panel, already saved) = **2 clicks + Esc**, and the panel opens with no focus in any field | **ours worse** |
| 7 | Page to the next to-do | Next 1 (5/17 → 6/17), ~0.7 s | Next 1 (1/17 → 2/17), ~0.7 s | same |
| 8 | Close with a change pending | breadcrumb 1: saved on leaving, no question | Esc (or ×) right after typing, while "Saving…": saved, no question | same |
| 9 | Duplicate and delete from the form | ⋮, Duplicate = 2 (opens the copy); ⋮, Delete, Delete = 3; then shows the next to-do | ⋮, Duplicate = 2 (opens the copy); ⋮, Delete, Delete = 3; back to the board. The dialog names the to-do | same (ours clearer wording) |
| 10 | The same on a phone (390×844) | full page. Done 1 + stage dropdown 2 + Save 1 = **4 taps**; targets: stars 20, check 23, Save 28×31 px | full screen. Done 1 + column select (1 tap + pick) = **2–3 taps**, no Save; back arrow 44, ⋮ 44, pager at the bottom 44, stars 44, "Mark as done" 139×44. Small: assignee chip × 24 px, Tags and Add inputs 32 px high | ours better |
| 11 | A description Odoo wrote ("Welcome Mitchell Admin!", 92): change one word in ours, check it in Odoo | Odoo shows checkboxes, highlight, strikethrough, underline, nested lists, the large grey heading | ours already **shows it wrong** on opening: checklists as bullets, a nested list flattened with an empty bullet, highlight, strike, underline, sizes and colours gone. Changing "spin" to "whirl" **saved that stripped HTML** (7,921 → 2,864 characters). In Odoo the checkboxes and styles were gone too. I restored it with Odoo's Version History (checklists and styles back) | **ours worse, blocks (4)** |

## Changes for ours, most severe first

1. (4) **The description editor must not drop Odoo's HTML.** Opening a to-do Odoo wrote and
   changing one word rewrote the description without checklists (`ul.o_checklist`,
   `li.o_checked`), nested lists, highlight, strikethrough, underline, or font sizes and colours.
   It shows that way in Odoo afterwards, and in "complement" mode both apps keep using these rows.
   Where: the description editor in `web/todo/src/components/form/` (Tiptap) and
   `action/save_todo.yaml`'s sanitising. Fix: teach the editor the marks and nodes Odoo writes
   (TextStyle with font-size and colour, Highlight, Underline, Strike, nested lists, a task list
   read from and written as `o_checklist` / `o_checked`). Until that is done, refuse to save when
   the round trip loses content (compare the text and tags before and after the first edit) and
   show the description read-only with a note. Add a scenario with the Welcome to-do's HTML.
2. (2) **"New" inside the panel**, top left as on Odoo's form. It should open an empty to-do in
   the same panel with the cursor in the title. Also put the cursor in the title when the quick
   add's "Edit" opens the panel. Today, creating from an open to-do needs Esc first, because the
   backdrop blocks the board's "New".
3. (1) **One deadline format.** The panel shows "mm/dd/yyyy hh:mm" and fills in 12:00, while
   the list edits "dd/mm/yyyy" and fills in 09:00. Pick the user's format and one default time.
4. (1) **Done button label.** On a computer it reads "done" (lower case); on the phone "Mark as
   done". Use "Mark as done" / "Done" in both.
5. (1) **Hide "Convert to Task (later)"** in ⋮ until chunk 09; a greyed-out promise is noise.
6. (1) **Version history list**: put the author on every entry (the oldest shows only
   "1 minute ago").
7. (1) **Phone targets**: the assignee chip × is 24 px and the Tags and assignee inputs are 32 px
   high; make them 44.
8. (1) **"Remove me" without undo.** Show "Removed you from … · Undo" as archive does, since the
   to-do disappears from your board at once.

## Ours is better

- Autosave with a visible "Saving… / Saved": nothing lost by forgetting the cloud button. Stage,
  done and stars count as one click each instead of two.
- The board stays visible behind the panel and updates live.
- Restoring a description: 4 clicks against 6, with the current version labelled.
- Removing yourself is explained before it happens, and the dead link explains itself.
- Phone: 2–3 taps for done and column against 4, and targets of 44 px against 18–31.
- A new tag is created only when the to-do is saved; Odoo leaves an orphan tag on discard.

## What the original does better that we won't take

- Nothing; the "New" on the form is change 2.

## Records touched (all cleaned up)

- Odoo, made in Odoo: to-do 181 "UX3: Odoo form" (title, Office + new tag "UX3tag",
  Marc Demo, deadline Dec 4, description with versions, restored, moved to Today, done,
  Mitchell removed); 182 "UX3: Odoo new from form" (made from the form, done and moved on the
  phone); 183 its copy (deleted from the form). 181 and 182 deleted in Odoo; tag "UX3tag"
  deleted in Odoo's Project tags list.
- nodo-4, made in ours: to-do 184 "UX3: Ours form" (same edits, tag "UX3tagours", Mitchell
  removed). Ours can no longer open it once you remove yourself, so **184 was deleted in Odoo**,
  and the tag "UX3tagours" too (ours has no tag admin until chunk 06). 185 "UX3: Ours new from
  form" and its copy 186: deleted in ours.
- Changed and put back: to-do 92 "Welcome Mitchell Admin!". Its title was renamed by mistake in
  Odoo while paging and set back (two title tracking messages). Its description was changed in
  ours ("spin" → "whirl", stripped) and restored with Odoo's Version History. It keeps the extra
  history versions and messages.

## Round 2: re-check after the polish, 2026-11-28

Same person, both apps at 1280×800 (phone checks at 390×844). Odoo hasn't changed; its counts
are from round 1. Screenshots: `shots/ux4-*.png`.

| check | round 1 | round 2 | verdict |
|---|---|---|---|
| Rich description round trip. In Odoo's editor, "UX4: rich" (189): a red word on a yellow highlight, underline, strikethrough, size 28 (Odoo writes `span.h1-fs`), a checklist with one item ticked, a nested list. In ours: "Plain" → "Simple" and tick "Open item" | stripped on save (7,921 → 2,864 characters) | ours opens it editable and shows it all, except "bigger", which ours shows at normal size. Autosaved. Back in Odoo after a reload: the HTML is the same apart from the two edits (both items `o_checked`, the red, highlight, `<u>`, `<s>`, `h1-fs`, nested list all there) and looks the same | **fixed** |
| A demo description (92, Welcome) in ours | bullets instead of checkboxes, styles gone | editable (`contenteditable=true`, no read-only note); checkboxes, highlight, strikethrough, colours and the 36 px grey heading all show. Not edited this time | fixed |
| "New" inside the panel | none; Esc + New + Edit, no focus | "+ New" at top left of the panel opens `/todo/new` in the panel with the cursor in Title. Typing a title autosaves it (`/todo/190`): **1 click** against Odoo's 2 | ours better |
| Quick add "Edit" | the panel opened with no focus | the cursor is in Title | fixed |
| Deadline in the panel | "mm/dd/yyyy hh:mm", 12:00 filled in | "Add a deadline"; picking a day gives "In 6 days · 12/4/26, 9:00 AM" (09:00 as in the list) | fixed. The list's edit field still uses the browser's dd/mm/yyyy; see (3) |
| Done label | "done" | "Mark as done" (desktop and phone) | fixed |
| ⋮ menu | "Convert to Task (later)" greyed out | Duplicate, Archive, Delete, Version history; "(no earlier versions yet)" under Version history on a new to-do | fixed |
| Version history author | oldest entry without author | every entry has "… by Mitchell Admin" | fixed |
| Phone targets | chip × 24, Tags and Add 32 px | chip ×, Add, Tags, Deadline, stars, New: all 44 px high | fixed |
| Remove me + Undo | no undo | toast "Removed you from <title> · Undo"; Undo put Mitchell back (checked by reopening) | fixed, but see (1) and (2) |

### Left for ours

1. (3) **Removing the last assignee gives a false toast.** On a to-do where Mitchell is the
   only assignee, × still offers "Remove yourself? … only the other assignees keep it", and
   "Remove me" closes the panel and says "Removed you from UX4: rich · Undo". But nothing was
   saved: Odoo and ours still show Mitchell, and the card stays on the board. Refuse up front
   instead: when you are the only assignee, the × should say "A to-do needs at least one
   assignee" (the form.yaml#no-assignee rule), and the toast should only show after a save that
   worked.
2. (2) **The Undo toast lasts 5 s, and its Undo is not a button**: no button role, so it can't
   be reached with Tab or found by screen readers. Make it a button and keep the toast for about
   10 s, or until the pointer leaves it, for an action that takes the to-do off your board.
3. (1) **Font size classes Odoo writes** (`h1-fs` … `h6-fs`, `display-*-fs`) are kept but not
   shown: "bigger" looks normal in ours and 28 px in Odoo. Add those classes to the editor's
   styles.
4. (1) **The deadline is "12/4/26" in the panel, but the list's edit field is dd/mm/yyyy**
   (the browser's locale). Use one date format in both.
5. (1) Nested checklists are indented less than in Odoo, and a nested bullet uses a filled dot
   (Odoo uses a circle). Cosmetic.

### Records touched in round 2 (all deleted)

- Odoo: to-do 189 "UX4: rich" (made in Odoo, description edited in ours, Marc Demo added and
  removed, deleted in Odoo).
- nodo-4: 190 "UX4: panel new" and 191 "UX4: quick edit", made in ours. To test the Undo toast
  I added Marc and removed myself from each; I missed the 5 s toast on both, so ours could no
  longer open them. Both were deleted in Odoo.
- To-do 92 opened in ours only; not changed.

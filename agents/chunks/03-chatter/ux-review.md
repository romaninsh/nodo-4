# UX review: 03 chatter (in the to-do panel), 2026-11-28

Both apps used as Mitchell Admin on one to-do, 202 "UX5: chatter" (made in Odoo with the quick
add `UX5: chatter @Marc`, so assigned to Mitchell and Marc). Odoo in tab 0, nodo-4 in tab 1, at
1280×800; also 1600×900 and 390×844. Counts are clicks; typing and keys are listed apart.
Screenshots: `shots/ux5-odoo-*.png`, `shots/ux5-ours-*.png`.

| # | task | Odoo | ours | verdict |
|---|---|---|---|---|
| 1 | Send a message mentioning Marc | "Send message" 1, type `Hi @Marc`, Enter picks "Marc Demo (email)", type, Cmd+Enter. **1 click.** The composer shows no recipients line | "Send message" 1 (cursor in the box), the same typing; Enter picks Marc from the list; Cmd+Enter. **1 click.** It shows "To: 1 follower and the people you @mention" and a key hint | same; ours clearer about who gets it |
| 2 | Log a note | "Log note" 1, type, Cmd+Enter = 1 | "Log note" 1, type, Cmd+Enter = 1, with the hint "A note reaches only the people you @mention and followers who chose Notes". The first characters typed right after the click were lost once ("UX5 ours to delete" was posted as "ours to delete") | same; see change 5 |
| 3 | Edit and delete your own message | edit: hover, ⋮, Edit, Cmd+A, type, Cmd+Enter = **2 clicks**; delete: ⋮, Delete, Delete = **3 clicks**; shows "This message has been removed" | edit: hover, "More actions", Edit (text selected for editing), type, Cmd+Enter = **2 clicks**; delete: ⋮, Delete, Delete = **3 clicks**, the dialog quotes the message. In Odoo, **ours' deleted note shows as an empty message with "(edited)"**, not "This message has been removed" | same counts; **ours' delete not native** |
| 4 | Pin and unpin | ⋮, Pin = 2; ⋮, Unpin = 2; no confirmation | ⋮, Pin = 2; a "Pinned Messages" button appears in the top bar; ⋮, Unpin = 2 | same |
| 5 | React | hover, "Add a Reaction", 👍 = 2 (6 quick emoji) | hover, "Add a Reaction", 👍 = 2 (22 quick emoji, no full picker needed) | same |
| 6 | Search the messages | magnifier 1, type `room`, Enter: "2 MESSAGES FOUND", each with "Jump" | magnifier 1 (cursor in the box), the same typing: "2 MESSAGES FOUND", no "Jump" to the message in the list | same, minus Jump |
| 7 | Follow and unfollow | person icon, Unfollow = 2; person icon, Follow = 2 | person icon, Unfollow = 2 (the menu closes); person icon, Follow = 2 (the menu stays open). The icon turns outlined when you don't follow | same |
| 8 | Add Marc as a follower, change his notification subtypes | person icon, Add Followers, click the field, `Marc` Enter, Add Followers = **4 clicks**; then icon, hover Marc, pencil, untick Notes, Update = **4 clicks** | person icon, Add Followers (cursor already in the field), `Marc` + **Enter did not pick him: "Pick someone to add"**; clicking "Marc Demo", then Add Followers = **4 clicks + 1 error**; then icon, pencil (visible without hover), untick Notes, Update = **4 clicks** | add: ours worse (keyboard); subtypes: same |
| 9 | See and remove a file (attached in Odoo) | Files box with a thumbnail card, Download and Remove on hover; Remove + confirm | paperclip 1: "ux5-notes.txt · 54 bytes · Mitchell Admin · Nov 28, 1:21 PM", Remove 1, "Delete Attachment" Delete 1 = **3 clicks**; the box then says "No files on this to-do." Under it: "Files can't be added or opened here yet: Vantage can't read or store file contents in Odoo's database." | same for removing (more detail in ours); the note is jargon |
| 10 | Close the panel with an unsent message | breadcrumb 1: leaves at once, and **the draft is kept**: reopening "Send message" shows "UX5 unsent draft" | × 1: "Discard your unsent message? The message you were writing hasn't been sent. Keep editing / Discard" = **2 clicks** to leave; the text is lost if you discard | same (nothing lost by accident in either); Odoo's kept draft costs nothing |
| 11 | Duplicate a to-do from the board | the card menu has no Duplicate; the list: select, Actions, Duplicate = 3, the copy stays in the list (chunk 01) | card ⋮, Duplicate = **2 clicks**: the copy opens in the panel (`/todo/203`) with the title "UX5: chatter (copy)" **selected**, so typing renames it; "Unsaved changes", Save 1 | **ours better** |
| 12a | Chatter at 1600 px | beside the form: a 560 px column on the right | beside the form: a 398 px column on the right of the panel (panel 1,180 px wide) | same |
| 12b | Chatter on a phone (390×844) | not compared: in this window Odoo's chatter didn't show under the form (hidden by its remembered toggle; no forum button on the phone bar) | under the form: Send message 123×44, Log note 84×44, search, files and followers 44×44 (they wrap to a second row). **Tapping or long-pressing a message shows no actions**: no Edit, Delete, Pin, React or ⋮ on the phone | **ours blocks message actions on phones** |

### What ours posted, seen in Odoo

- Message with the mention: native (Marc as a mention chip, green bubble, 👍 1).
- Note, edited: native ("(edited)").
- Followers count 2, Marc with Notes off: native.
- **Deleted note**: shown in Odoo as an empty message "Mitchell Admin 1:24 PM (edited)". Odoo's
  own delete shows *This message has been removed*.
- Every message ours posted shows Odoo's grey envelope "notification" icon beside the time,
  even the note. Odoo's own note shows none. Check that a note creates inbox notifications only
  for people who are @mentioned or follow Notes (the hint in ours says so).

## Changes for ours, most severe first

1. (3) **Message actions on phones.** On a 390 px window there is no way to edit, delete, pin,
   react to or copy a message: the actions are hover-only. Show the ⋮ (44 px) on each message on
   touch screens, or open the actions on tap, as the board's cards do (chatter message component
   in `web/todo/src/components/chatter/`).
2. (3) **Delete as Odoo does.** Ours' delete left a body that Odoo renders as an empty "(edited)"
   message. Write what Odoo's `_message_update_content(body="")` writes (an empty body without
   the edited marker, attachments removed), so Odoo shows "This message has been removed"; add it
   to `chatter.yaml#send-and-log`.
3. (2) **Pick a follower with the keyboard.** In "Add Followers", ↓ and Enter must pick the
   highlighted colleague (a listbox with the first option active), as the @mention list
   already does. Enter now gives "Pick someone to add". Same pattern as the board's search fix.
4. (2) **Keep the unsent message as a draft** instead of asking. Odoo keeps it per to-do and
   restores it when you open the composer again. Our question protects the text but costs a
   click and loses it on Discard. If the "explicit save" rule means asking, keep the question
   and add the draft too.
5. (2) **Don't lose the first keystrokes after "Send message" / "Log note".** Typing right
   after the click dropped "UX5 " once. Focus the box in the same frame as the click, or buffer
   keys until it has focus.
6. (1) **Files note in the user's words**: "Add and open files in Odoo for now." instead of
   "Vantage can't read or store file contents in Odoo's database".
7. (1) **"Jump" on search results**, to scroll to the message in the full list, as Odoo.
8. (1) **Phone top bar**: the search, files and followers icons wrap onto a second row at
   390 px. Shorten to "Send" / "Note", or move the icons into one ⋯ menu.
9. (1) The follower menu closes after Unfollow but stays open after Follow; make both keep it
   open (or both close).

## Ours is better

- "To: 1 follower and the people you @mention" and the note's reach hint: you see who gets it.
- Duplicate from the board opens the copy with its title selected (2 clicks), where Odoo's
  board has no Duplicate at all.
- The Add Followers field and the search box get the cursor at once; the follower pencil
  is visible without hovering.
- Files list who and when, and an empty state.
- Delete and file-removal dialogs quote what they remove.

## Records touched (all cleaned up)

- Odoo: to-do 202 "UX5: chatter" (made in Odoo; messages, a note edited, a note deleted, pin,
  👍, Mitchell unfollowed and followed again, Marc removed and added back as a follower with
  Notes off, file "ux5-notes.txt" attached, then removed in ours). Deleted in Odoo with its
  messages, followers and reactions.
- nodo-4: on 202, a message mentioning Marc, a note (edited, pinned, unpinned), a note deleted,
  👍, Mitchell unfollowed and followed, Marc removed and added back with Notes off, the file
  removed. Copy 203 ("UX5: chatter (copy)", renamed "UX5: copy renamed", saved): deleted in ours.
- The local test file `shots/ux5-notes.txt` was deleted.
- Not changed: tag lists, other to-dos.

Correction (coordinator, after round 1): only messages sent with "Send message" show the grey
envelope in Odoo; it marks inbox notifications, and Odoo shows it on its own messages too. Ours'
notes don't have it. My "even the note" was a misreading.

## Round 2: re-check after the polish, 2026-11-28

A fresh to-do 204 "UX6: chatter" (made in Odoo, Mitchell and Marc), 1280×800 and 390×844.
Screenshots: `shots/ux6-*.png`.

| check | round 1 | round 2 | verdict |
|---|---|---|---|
| Message actions on a phone (390 px) | none (hover only) | every message has a 44×44 "Message actions" ⋮. Tapping it opens a bottom sheet with the 6 quick reactions, Edit, Pin, Bookmark, Copy Text, Copy Message Link, Delete and Cancel. A long press opened nothing in my window, but my touch simulation (no touch-enabled viewport) may not reach it | fixed (⋮); long press not confirmed |
| Delete a message in ours, then look in Odoo | an empty "(edited)" message | Odoo shows *This message has been removed*, the same as for its own deletes. Ours hides the removed message (Odoo shows the placeholder) | fixed |
| Enter picks a follower in "Add Followers" | "Pick someone to add" | typing `Marc` shows one option, already selected; Enter adds the chip; Add Followers = **3 clicks**, 0 errors (Odoo: 4) | fixed, ours better |
| Draft kept after closing | "Discard your unsent message?" | × closes at once with no question; reopening the to-do (even after a page reload) reopens the composer with "UX6 draft text" | fixed, same as Odoo |
| First keystrokes after "Send message" / "Log note" | "UX5 " was lost once | typing with no pause after the click posted "UX6 first keys" and "UX6 note to delete" in full | fixed |
| Files wording | "Vantage can't read or store file contents…" | "No files on this to-do. / Add and open files in Odoo for now." | fixed |
| Jump from search | no Jump | each result has "Jump"; it closes the search and goes back to the list at that message | fixed |
| Followers menu after Follow / Unfollow | closed after one, open after the other | closes after both | fixed |

### Left for ours

1. (1) **The chatter's top-bar icons wrap onto a second row** (pinned, files, followers) in the
   398 px column at 1600 px and on the phone (see `side-by-side-2-nodo.png`). Odoo keeps them on
   one row. Shorten the buttons ("Send" / "Note") or move the icons to the right of "Activity".
2. (1) **Removed messages**: ours hides them, while Odoo keeps a grey *This message has been
   removed* line in the history (two on to-do 140). Showing the same line would keep both
   histories alike; the spec says "hidden", so this is the user's call.
3. (1) **Long press on a message**: confirm on a real phone or with touch emulation; the ⋮ works.

### Records touched in round 2 (all cleaned up)

- Odoo: to-do 204 "UX6: chatter" (made in Odoo). Ours posted a message ("UX6 first keys") and a
  note, then deleted the note; Marc was removed as a follower and added back; Mitchell unfollowed
  and followed again; a draft was typed and cleared. Deleted in Odoo.
- Delivery pictures of to-do 140, not changed: `shots/side-by-side-1-odoo.png` and
  `shots/side-by-side-2-nodo.png` (1600×900, nothing hovered).

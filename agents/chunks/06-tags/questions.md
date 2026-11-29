# Chunk 06 questions

## Open

- Q-T1 (Recolour and the form's Save): open http://localhost:8070/odoo/to-do/138, click the
  AnalystNewTag chip, pick a colour. Odoo saves the colour at once, then shows Save / Discard as
  if something were unsaved, and Discard doesn't bring the old colour back. Ours: should a colour
  pick be saved at once (it changes the tag for everyone, not this to-do), with a toast "Office
  is now Green · Undo" and the form's Save untouched? Recommended: yes, at once (the "forms save
  explicitly" rule stays for the to-do's own fields). The alternative is to hold it until Save.
- Q-T2 (Who may recolour): same screen. In Odoo only project managers (Mitchell) may recolour
  any tag; everyone else only tags they created that no project uses. Odoo still shows them the
  popover and then gives an access error. Ours: show the popover only to people who may, and
  for others a tooltip "Created by <name>; only they or a project manager can change its
  colour"? Recommended: yes.
- Q-T3 (Picker order): open 138 and click into the Tags field with nothing typed. Odoo lists
  the tags on your own to-dos first (A-Z), then the other tags (A-Z), with no divider, so
  Analyst2Tag shows after Analyst6Tag when you type "ana". Keep that order and add a thin
  divider with "Other tags" before the second group? Recommended: same order, with the divider.
- Q-T4 (Search more / Create New): on 138, Tags field → "Search more..." (a dialog of all 21
  tags, then Create New for a name plus a colour). A: copy the dialog (needs a wireframe).
  B (recommended): no dialog. "Show all tags (21)" opens the full list inside the dropdown, and
  you pick a new tag's colour by clicking its "new" chip before Save.
- Q-T5 ("Hide in Kanban"): the same colour popover has a "Hide in Kanban" checkbox, which hides
  the tag on every card (to-dos and project tasks) but keeps it on the form and in the list.
  Keep it and call it "Hide on cards"? Recommended: keep it, renamed.
- Q-T6 (Rename / delete tags): To-do has no screen for this. Only Project → Configuration → Tags
  (http://localhost:8070/odoo/task-tags) for project managers. Leave it out as in Odoo, or add
  a small "My tags" dialog (rename, recolour or delete the tags you created; a new screen that
  needs a wireframe)? Recommended: leave it out.
- Q-T7 (Languages): only English is installed, so every tag name is `{"en_US": …}`. Should
  nodo-4 show tag names in each person's language now (sign-in language, falling back to
  English), or wait until a second language is installed? Recommended: wait. New tags are
  written the Odoo way either way.

## Answered

## Postponed

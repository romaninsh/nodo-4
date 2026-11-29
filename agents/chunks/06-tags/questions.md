# Chunk 06 questions

## Open

(none) Answered 2026-11-29: Q-T8 **follow Odoo** (a delete doesn't write the to-dos); Q-T9 **"Manage
my tags…" at the bottom of every Tags dropdown**; Q-T10 **allow, like Odoo** (not the
recommendation): a project manager may delete a tag a project lists, and it leaves that project
too. Wireframe mockups/my-tags.html approved unchanged (my-tags.approved.png).

## Asked (round 2)

- Q-T8 (Delete a tag: write the to-do rows?): Odoo deletes a tag through Postgres' cascade, so
  the to-dos that lose it are **not** written (no `write_date` change; seen in the constraints,
  `ON DELETE CASCADE`). The binding rule says "an action that changes a to-do's tags also
  writes the to-do row, as Odoo does". The spec follows Odoo here: the to-dos stay as they are
  (boards still update live through `project_tags`). Is that right, or should a delete stamp
  every affected to-do with me and now, other people's included? Screen: Odoo has none in To-do;
  open http://localhost:8070/odoo/to-do/138 to see a to-do whose tag would go. Recommended:
  follow Odoo (don't write them).
- Q-T9 (Where My tags opens): the wireframe puts "Manage my tags…" at the bottom of every Tags
  dropdown, because nodo-4's header has no user menu (only a Sign out button). The alternative is
  an avatar menu in the header with "My tags" and "Sign out". Screen: mockups/my-tags.html,
  section 1. Recommended: the Tags dropdown.
- Q-T10 (A manager deleting a tag a project lists): Architecture is in a project's Tags field
  but on no project task. Odoo lets a project manager delete it, and it leaves the project's
  Tags too (cascade). The spec allows it in nodo-4 for managers. Should nodo-4 refuse it as it
  refuses tags on project tasks ("Used by a project: delete it in Odoo's Project app")? Screen:
  mockups/my-tags.html, section 7. Recommended: refuse it, since nodo-4 leaves the Project app
  alone.

## Asked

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

All answered by the user on 2026-11-29, with the Odoo screens open (the questions are kept above
for reference):

- Q-T1: a colour pick **saves at once with an Undo toast**; it isn't part of the form's Save.
- Q-T2: the colour popover shows **only to people allowed** to recolour that tag (project managers
  any tag; others only tags they created that no project uses).
- Q-T3: **Odoo's order** (tags on my to-dos A–Z, then the others A–Z) **with an "Other tags"
  divider**.
- Q-T4: **B**: no dialog; the dropdown lists all tags as you type and scroll, with Create at the
  bottom.
- Q-T5: keep "Hide in Kanban", **renamed "Hide on cards"**.
- Q-T6: **add a "My tags" screen** (not the recommendation): rename, recolour and delete the tags
  I created, under the same rule as Odoo's own (`tags_own_write_rule`; project managers any tag).
  A new screen: needs a wireframe before building.
- Q-T7: **show tag names in each person's language now** (not the recommendation), falling back
  to English, and keep every language Odoo stores when creating or renaming.

## Postponed

# P05 questions

Open the screen named in each before asking. Odoo screens: an isolated tab signed in as
Mitchell Admin. Q-H1..H5 are the user's; Q-H6..H7 are technical (coordinator and architect).

## Open

### Q-H1. Where does a project's discussion live?
Screen: Odoo http://localhost:8070/odoo/project/2 (the project's form with its chatter on the
right) next to nodo's board for the same project (/project/2), and mockups/project-page.html.
Odoo shows messages, notes, activities and followers beside the project's settings form. nodo
has no project form yet (creating and editing projects comes in the next part).
- (a) A project page (/project/2/about): the project's details read-only on the left, the
  discussion on the right; the next part makes the details editable on the same page. Reached
  from the board's header, the projects list's menu and links in messages.
- (b) A side panel over the board, like the task panel.
**Recommendation: (a)**, it is where the project form will be, and a link to a project opens a
page of its own.

### Q-H2. Unfollowing a project also unfollows all its tasks. Keep that?
Screen: Odoo, Renovations (http://localhost:8070/odoo/project/3), followers menu › Unfollow.
In Odoo, leaving a project (or a manager removing someone from its followers) silently removes
that person from every task of the project, finished ones too (I checked: 4 tasks went).
- (a) As Odoo, no warning.
- (b) As Odoo, but ask first: "Stop following Renovations? You'll also stop following its 4 tasks."
- (c) Only leave the project; keep following its tasks (differs from Odoo).
**Recommendation: (b)**: same result as Odoo, nobody is surprised.

### Q-H3. Changing my notification preferences on a project also changes them on its tasks.
Screen: Odoo, R&D (http://localhost:8070/odoo/project/2), followers menu › bell (my preferences).
Odoo says the choice is for "future records", but saving also REPLACES my preferences on every
task of the project I already follow (I checked: 14 tasks changed, done ones included).
- (a) As Odoo, with a true hint: "These also apply to the 4 tasks of Renovations you follow, and
  to new tasks you'll follow in it."
- (b) Only new tasks (differs from Odoo; the same change made in Odoo would still do it all).
**Recommendation: (a)**.

### Q-H4. "Update All" on a task's notification preferences?
Screen: Odoo, task Bathroom (http://localhost:8070/odoo/project/3/tasks/65), followers menu ›
bell: the third button "Update All".
It applies the choice to every task of the project and makes the person FOLLOW all of them
(with nothing ticked: unfollows them all).
- (a) Leave it out; the dialog points to the project's preferences instead (as Odoo's hint).
- (b) Include it as "Apply to all tasks of Renovations", asking first because it follows them all.
**Recommendation: (a)**: the project's preferences already cover new tasks; following every
task is rarely wanted.

### Q-H5. Who may post on a project's discussion?
Screen: mockups/project-page.html, section 2 (as Marc).
In Odoo only project managers may send messages, log notes and plan activities on a project
(it needs the right to edit the project). Project users (Marc) can read it, follow it and
react, pin and bookmark.
- (a) As Odoo: managers only; the buttons are shown greyed with "Only project managers can post
  on this project".
- (b) Let project users log notes and send messages too (Odoo would show them normally).
**Recommendation: (a)**.

### Q-H6 (technical). The read rule of the chatter tables for two kinds of record
notes/record-table.md, "The chatter tables for two models". Vantage can't say "a message of a
task I can read OR of a project I can read" with relations (FEEDBACK.md).
- (a) Ask Vantage for the OR; meanwhile raw SQL in the 4 root chatter tables (message,
  chatter_message, follower, attachment), the project half written once.
- (b) Separate project copies of the chatter tables (about 9 new tables).
**Recommendation: (a)**; decide with the architect before the structure layer.

### Q-H7 (technical). One set of chatter actions taking `model` + `res_id`
notes/record-table.md, "One set of chatter actions". The 20 chatter, activity and file actions
become top-level actions with `model` and `res_id` (one set for tasks, to-dos, projects and
later CRM), instead of row actions on `todo_detail` / `todo`. Five scenario files change their
steps mechanically.
- (a) Yes, top-level.
- (b) Keep row actions and add a project set (20 more files).
**Recommendation: (a)**.

## Answered

By the user on 2026-12-02 (all as recommended), with Odoo's R&D project and the wireframe open:

- Q-H1: **a project page now**, `/project/:id/about`: details read-only, chatter beside them; P06
  makes the same page editable.
- Q-H2: **same result as Odoo, but ask first**: "You'll also stop following its N tasks."
- Q-H3: **as Odoo, with a hint**: project preferences also apply to the project's followed tasks.
- Q-H4: **leave "Update All" out.**
- Q-H5: **managers only post**, as Odoo; post buttons greyed out for project users, with the reason.
- Q-H6 / Q-H7 (technical, decided by the coordinator as recommended): raw SQL in the 4 root chatter
  tables for "task OR project" until Vantage offers the OR (FEEDBACK.md); one set of top-level
  chatter actions taking `model` + `res_id`.
- Wireframe `mockups/project-page.html`: **approved**; PNG saved beside it.

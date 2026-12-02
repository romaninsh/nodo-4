# P01 Projects and a project's board: questions

Ask one at a time, with the screen named open (Odoo in tab 0, our wireframes in a new tab).

## Open

- **Q-B1 (Where the email events are kept)**: screen: Odoo's Office Design board
  (`/odoo/project/1/tasks`) next to `mockups/project-board.html`.
  When a task moves into New or Done, nodo will write an "email to send" note (an event) instead
  of emailing, and a separate sender (P03) sends it later. That note has to be kept somewhere
  safe, written together with the move so neither can exist without the other.
  - (a) a new table of our own, `nodo_outbox`, in the same database as Odoo. Odoo ignores it.
    Moves and their events are saved together; nothing is lost on a restart. It is the first
    table nodo adds to Odoo's database (so far we added only change notifications).
  - (b) nodo's own small file (where sign-in sessions live). No change to Odoo's database, but
    the move and the event can't be saved together, and in the cloud that file is wiped on
    every restart, so queued emails could be lost.
  - (c) a second database just for nodo. Safe, but one more thing to run and back up, and still
    not saved together with the move.
  Recommendation: (a). It is the standard "outbox" way to never lose or double-send an email.

- **Q-B2 (People who get notices by email)**: screen: Odoo, task "AnalystP01: quick add for
  Marc" (`/odoo/project/1/tasks/233`), chatter: "You have been assigned…" with a red envelope.
  Marc reads his Odoo notices by email. Odoo emails him when he is assigned a task or when a
  task he follows changes stage. nodo's To-do puts such notices in his Odoo inbox instead (an
  earlier choice, before we had an email service).
  - (a) for project tasks, write the notice and an email event, so P03 emails him as Odoo does;
  - (b) keep To-do's way: the notice goes to his Odoo inbox, no email.
  Recommendation: (a). It matches Odoo and the event-driven rule; nothing is sent until P03.
  To-do stays as it is until you say otherwise.

- **Q-B3 (Closing a task others wait on, or a repeating task)**: screen: Odoo, task "Chair
  Cabinet" (`/odoo/project/1/tasks/44`), its Blocked By tab, and a repeating task (Office
  Design has two: 38 and 39).
  In Odoo, marking a task Done also frees the tasks waiting for it, and closing a repeating
  task creates its next occurrence. Those come with P10 (dependencies) and P11 (repeating
  tasks).
  - (a) until then, nodo refuses to close such a task from the board, saying "Close it in Odoo
    for now: freeing the tasks waiting on it comes with dependencies" (or "…the next occurrence
    comes with repeating tasks");
  - (b) build both follow-ups in P01 (P01 gets bigger and later);
  - (c) close it anyway and leave the waiting tasks and the next occurrence alone (differs from
    Odoo).
  Recommendation: (a). Nothing differs from Odoo; it affects a few tasks only.

- **Q-B4 (Card colour on project tasks)**: screen: Odoo's board, a card's ⋮ menu (the colour
  dots at the bottom). Odoo lets you colour a task card, as on to-dos. The P01 list didn't name
  it.
  - (a) in P01: the same colour menu and left-edge line as To-do cards;
  - (b) later, with the full task form (P02).
  Recommendation: (a). It is the same menu and the same one-column write as To-do's, and
  Office Design already has coloured tasks that should show their colour.

- **Q-B5 (The Projects overview)**: screen: Odoo's Projects (`/odoo/project`) next to
  `mockups/projects-overview.html`.
  Odoo shows projects as same-size cards with icons. The wireframe shows one row per project
  with words: status, progress (done of all), open and late tasks, milestones, dates, team;
  favourites first; a row opens to show figures from later parts.
  - (a) the rows as in the wireframe, nothing else;
  - (b) the rows, plus Odoo's plain list (Name, Customer, Company, Manager, Status) as a
    second view;
  - (c) cards like Odoo's.
  Recommendation: (a). The rows already have every column of Odoo's list; a second view adds
  little.

- **Q-B6 (Saying that an email is queued)**: screen: Odoo's board, drag a card to Done (it
  says nothing, and asks the customer for a rating).
  - (a) move silently, as Odoo;
  - (b) a small envelope / smiley on the New and Done column titles ("Moving a task here emails
    the customer…"), and after the move a short message: "Moved to Done. Joel Willis will be
    asked for a rating.";
  - (c) ask first: "This emails Joel Willis. Move anyway?".
  Recommendation: (b). People learn which columns write to customers without an extra click.

- **Q-B7 (The description in the side panel)**: screen: `mockups/task-panel.html`.
  - (a) the first lines, read-only, with "Edit on full page";
  - (b) the full editor in the panel.
  Recommendation: (a). Triage needs to read it; writing long descriptions is full-page work,
  and the editor is heavy on a phone.

- **Q-B8 (The D key on a project board)**: screen: nodo's To-do board (`/todo`), press D on a
  card (marks it done).
  On a project board "Done" is a column and a state, and they are separate in Odoo.
  - (a) D opens the state menu (In Progress, Changes Requested, Approved, Cancelled, Done);
  - (b) D sets the state to Done at once, like a to-do;
  - (c) D does nothing on project boards.
  Recommendation: (a). It keeps the habit (D for "deal with it") without surprising anyone
  with a wrong state.

- **Q-R1 (A spare copy of the repeat settings)**: screen: Odoo, task 238 "AnalystP01R: weekly
  report" (`/odoo/project/1/tasks/238`), the Repeat Every line under Deadline.
  When Odoo makes the next occurrence of a repeating task, it also saves a second copy of the
  repeat settings that no task uses (rows 4 and 6 in the database). Nothing shows it or reads it.
  - (a) nodo doesn't write the spare copy;
  - (b) nodo writes it too, so the tables match Odoo's exactly.
  Recommendation: (a). Odoo shows the same thing either way; the spare row is only clutter.
  (recurrence-next.md)

- **Q-R2 (After closing a repeating task)**: screen: nodo's Office Design board, a repeating
  task's state button → Done.
  Odoo quietly adds the next occurrence to the first column.
  - (a) a message "Done. The next one is due Dec 24." and the new card appears in New;
  - (b) the same, and the new occurrence also opens in the side panel.
  Recommendation: (a). The person was finishing a task, not starting one; the card is in view.

## Answered

By the user on 2026-12-02, with Odoo and the four wireframes open:

- Q-B1: **the events go into nodo's own SQLite file** (where sessions live), "we will move it
  elsewhere later". Pushback given (not atomic with the Postgres move; the demo's file is rebuilt
  on every deploy); the user: **"sqlite accept losses. in the future we will use some
  event-system here instead."** No rebuild-from-Postgres safety net.
- Q-B2 (rephrased): **yes, and make it consistent.** "We write postgres database the way odoo
  does, but don't send email. also we write into sqlite table. Then separate action can pick up
  and send out notifications, which can include retries, bounces, different notification
  settings, etc. Event is created always." So: every notice writes Odoo's rows exactly as Odoo
  (inbox or email-type notification, no mail_mail, nothing sent) AND always a channel-neutral
  event row in SQLite; delivery (email today, push later, retries, bounces, preferences) is a
  separate processor (P03).
- Consistency, **in P01**: emit events from the one shared notice writer (lib/mail/notify.rhai),
  so To-do's notices emit them too; Convert to Task stops sending inside its action and goes onto
  the event path (its send happens in the P03 processor; Send again likewise becomes "queue again").
- Q-B3: **build both in P01**: closing a task frees the tasks waiting on it (as Odoo), and closing
  a repeating task creates its next occurrence (as Odoo), even before P10/P11's screens.
- Q-B4: **card colour in P01**, same menu and left-edge line as To-do.
- Q-B5: **rows as drawn** (projects-overview.html).
- Q-B6: **mark columns, confirm after**: envelope/smiley on New and Done titles; after the move
  "Moved to Done. Joel Willis will be asked for a rating."
- Q-B7: **first lines read-only, "Edit on full page"** in the side panel.
- Q-B8: **D opens the state menu** on project boards.
- Wireframes: **approved** ("they look good"); PNGs saved beside them (*.approved.png).
- Split: **one PR** for P01, over 50 files allowed.
- Q-R1 (2026-12-02): **skip the spare copy** of the repeat settings (nodo writes no
  unreferenced project_task_recurrence row; the scenario asserts this).
- Q-R2: **a message and the new card**: "Done. The next one is due Dec 24."; the new card appears
  in the first column; nothing opens.
- Also (2026-12-02): screen text never mentions Odoo or "queued" (sweep in README Decisions);
  To-do notices follow each person's notification preference, with "New · shared by" kept working.

## Postponed

(none)

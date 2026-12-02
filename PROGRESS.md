# Progress

nodo-4: a copy of Odoo 20 To-do on the same Odoo database (complement). Rebuild tracking in
`agents/`; one line per chunk below.

- [x] Setup: Odoo source in refs/, demo at localhost:8070, same database, browser signed in
- [x] Repository: github.com/romaninsh/nodo-4 (public), initial commit 756d1de with CI
  (.github/workflows/checks.yaml, scripts/); changes go in by pull request from here on.
  Ruleset: vantage-terraform branch `nodo-4` (module nodo_4), waiting for the user to apply
- [x] Survey: 10 chunks in agents/chunks.md
- [x] Chunk 01 board: web board and list over Odoo's to-dos, sign-in with Odoo logins, quick add
  with #tag @person !, stars, done, drag, search/filters/group-by, archive/duplicate/delete,
  keyboard and phone, live updates; 29 scenarios + 42 access cases green; UX review 2 rounds;
  performance measured (NOTES.md). Gaps listed as `partly` in agents/chunks/01-board/features.md
- [x] Chunk 02 to-do form: side panel (full screen on a phone), autosave, assignees/tags with
  Odoo's side effects, rich description that keeps all Odoo HTML, Odoo-compatible version
  history; 52 scenarios + 57 access cases green; UX review 2 rounds; within performance budgets
- [x] Chunk 03 chatter: messages, notes, @mentions (colleagues), edit/delete own, pins, reactions,
  bookmarks, mark read/unread, search, followers and their notifications, files list/remove
  (adding/opening files wait for Vantage); inbox only, never email; live; 78 scenarios + 82
  access cases green; UX review 2 rounds; forms now save explicitly (user's rule)
- [x] Chunk 04 activities: schedule/edit/cancel (Undo)/mark done (feedback, schedule next) in the
  chatter and from the card, activity view, header badge + menu, Add a To-Do from anywhere
  (Alt/Ctrl+Shift+T); assignees only; inbox only; 112 scenario steps + 100 access cases green
- [x] Chunk 05 sharing with colleagues: colleagues only, followers can open read-only and post,
  assignees editable in the list (one row or many), "New · shared by …" mark; 123 scenarios +
  122 access cases green
- [ ] Go live (branch `go-live`): takes over nodo-vg's slot (Cloud Run `nodo-vg`,
  nodo.demo.vantage-ui.com). Dockerfile, `prod` profile, two-click demo sign-in, seed/ and the
  nightly reseed (seed.yaml), deploy on merge (deploy-nodo.yaml); checked locally, waiting for
  the merge and the first deploy
- [x] Chunk 06 tags: merged in PR #4 (2026-11-29): recolour
  with Undo, Hide on cards, picker order, list tag editing, My tags, names per language
- [x] Chunk 07 my columns: merged in PR #5 (2026-11-29): add, rename on
  the header, Edit (fold by default), reorder, delete with a confirmation, names per language
- [ ] Chunk 08 calendar: built, PR #6 (branch part-08-calendar): month, week, day
  and year, edit in place with OK, quick create with #tag @person !, drag, holidays shaded, phone day list
- [ ] Chunk 09 convert to a project task
- [ ] Chunk 10 card colour and cover image
- [ ] Project P01 projects and boards: built (branch project-01-boards): the projects overview,
  a project's board on the shared board, the side panel, moves/state/stars/colour/quick add/star
  written as Odoo writes them, every notice and customer email an event in nodo's SQLite
- [ ] Project P03 customer emails and ratings: built (branch project-03-emails): "Send pending
  emails" on the desktop's Pending events page delivers what is waiting (stage emails as Odoo
  renders them, notices, Send again), rating requests written and held, smileys and the task's
  Last rating
- [ ] Project P04 My Tasks and All Tasks: built (branch project-04-my-tasks): my columns with my
  to-dos and project tasks together (move, reorder with tasks keeping their project's order,
  quick add a to-do or a task), All Tasks list and board; one app header with the Project nav
- [ ] Project P06 create and edit projects: built (branch project-06-project-edit): New project
  (lands on its board with four columns), the project page as a form for managers with
  Settings, archive / unarchive / delete with what each does said first, "+ New project…" when
  converting a to-do
- [ ] Project P07 columns on a project board: built (branch project-07-columns): managers add,
  rename, edit (email, customer rating, fold by default), reorder and delete columns, or archive
  one with its tasks and Undo; shared columns say where else they are used; project users fold
- [ ] Performance pass (per chunk)
- [ ] Handover

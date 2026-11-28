# nodo-4

A to-do app for people who use Odoo, built with Vantage. It works on the same Odoo database as
Odoo's own To-do app and runs beside it. A to-do added, moved or ticked in one app shows up in the
other, and everything nodo-4 writes opens in Odoo the way Odoo would have written it: followers,
the "Task Created" note, assignment notices and the history lines.

nodo-4 doesn't depend on Odoo at run time. It reads and writes the database directly, so it keeps
working with Odoo stopped.

## What's there

- **Board** (`web/todo/`, served by the `todo` API): your to-dos in your own columns, with quick add
  (`Call Bob #Work @Marc !`), stars, done, drag between columns, search, filters and group-by, a
  list view with editing in place, archive, duplicate and delete. It has keyboard shortcuts, works on
  a phone, and updates live when someone changes a to-do in Odoo.
- **The to-do form**: a side panel over the board (full screen on a phone) with the title,
  your column, stars, done, assignees, tags, deadline and a rich description. It keeps all of
  Odoo's formatting and version history, and saves only when you press Save.
- **Chatter**: messages and notes with @mentions, edits and deletes of your own, pins, reactions,
  bookmarks, read/unread, search, followers and their notifications, and the to-do's files
  (list and remove). Notices go to Odoo's inbox, never by email.
- **Activities**: schedule, edit, cancel with Undo and mark done (with feedback and "schedule
  next") from the chatter or the card. Also an activity view, a header badge, and "Add a To-Do"
  from anywhere (Alt+Shift+T).
- **Sharing**: assign colleagues from the form, the list or `@name`; followers can open a to-do
  read-only and post; a to-do shared with you shows "New · shared by …".
- **Sign-in** with your Odoo login and password. Each person sees only their own to-dos.
- **Admin pages** on the Vantage desktop over every table it uses.

Still to come, in this order: tags, your columns, the calendar, converting a to-do to a project
task, and card colours. Adding and opening files waits for Vantage. `PROGRESS.md` says where the
build is, and `agents/` holds the specs, decisions and reviews.

## Running it

Open this folder in Vantage. It needs `SECRET_ODOO_URL` in `.env`, a `postgres://` URL to the Odoo
database. Vantage asks for it. The web board runs at the `todo` API's address once its dev
container is started. `ingress.sh` builds the local session store (`data/sessions.db`).

## Tests

- `tests/scenarios/`: what-if scenarios for every action, run with `test_run`.
- `tests/access/`: who may read and change what, run with `access_test_run`. They need a local
  `tests/access/identities.yaml` with the sign-in passwords, which is not committed.
- `tests/notify.sql`: the change notifications nodo-4 adds to the Odoo database. They add no
  tables or columns.
- `web/todo`: `npm test` (unit tests) and `npm run build` (type check and build).

## Changes come in as pull requests

`main` takes changes only through a pull request whose `summary` check passed (the ruleset is
in vantage-terraform). `.github/workflows/checks.yaml` runs on every pull request:

| job | does |
|---|---|
| `workflows` | actionlint on the workflows, shellcheck on the shell scripts |
| `scenarios` | the scenario tests in the released `romaninsh/vantage-server` image, on in-memory tables |
| `web` | the frontend's unit tests, type check and build |
| `summary` | the one required check: keeps one comment on the PR with each job's result and how the PR changes the amount of code (`scripts/ci_report.py`, counts from `scripts/stats.py`) |

The access tests still run on the desktop against the demo database, because they point at its
records. They join CI once they make their own records in a fresh copy of the demo database
(`ghcr.io/romaninsh/nodo-vg-db`).

A pull request is written for the people who use nodo-4: one line on what they'll notice, then
**What changes** (what they can now do) and **Good to know** (limits, anything technical worth
saying), with before-and-after pictures where the screen changed. It ends with the licence line
from `NOTICE`.

## Licence and origin

nodo-4 was written from scratch for Vantage. Its rules were worked out by studying how Odoo To-do
behaves: its screens, its source code and the rows it writes. None of Odoo's code, templates,
styles or icons were copied. The database structure and data it works on belong to Odoo and keep
Odoo's licence. See `NOTICE`. "Odoo" is a trademark of Odoo S.A.; nodo-4 is not affiliated with
or endorsed by Odoo S.A.

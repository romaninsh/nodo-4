# nodo-4

A to-do app for people who use Odoo, built with Vantage. It works on the same Odoo database as
Odoo's own To-do app and runs beside it. A to-do added, moved or ticked in one app shows up in the
other, and everything nodo-4 writes opens in Odoo the way Odoo would have written it: followers,
the "Task Created" note, assignment notices and the history lines.

nodo-4 doesn't depend on Odoo at run time. It reads and writes the database directly, so it keeps
working with Odoo stopped.

## What's there

- **Board** (the To-do section of `web/nodo/`, served by the `nodo` API): your to-dos in your own columns, with quick add
  (`Call Bob #Work @Marc !`), stars, done, drag between columns, search, filters and group-by, a
  list view with editing in place, archive, duplicate and delete. It has keyboard shortcuts, works on
  a phone, and updates live when someone changes a to-do in Odoo.
- **The to-do form**: a side panel over the board (full screen on a phone) with the title,
  your column, stars, done, assignees, tags, deadline and a rich description. It keeps all of
  Odoo's formatting and version history, and saves only when you press Save.
- **Chatter**: messages and notes with @mentions, edits and deletes of your own, pins, reactions,
  bookmarks, read/unread, search, followers and their notifications, and the to-do's files
  (list and remove). Notices go to Odoo's inbox.
- **Email**: nodo-4 sends email itself, through an HTTP email API (never SMTP or Odoo's mail
  queue). A message whose email failed shows a red envelope, the reason and **Send again** for
  its author; a sent one a green envelope. Every send is in the audit log (`action_log`).
- **Activities**: schedule, edit, cancel with Undo and mark done (with feedback and "schedule
  next") from the chatter or the card. Also an activity view, a header badge, and "Add a To-Do"
  from anywhere (Alt+Shift+T).
- **Sharing**: assign colleagues from the form, the list or `@name`; followers can open a to-do
  read-only and post; a to-do shared with you shows "New · shared by …".
- **Sign-in** with your Odoo login and password. Each person sees only their own to-dos.
- **Admin pages** on the Vantage desktop over every table it uses.

Still to come, in this order: tags, your columns, the calendar, converting a to-do to a project
task (its customer email uses the email service above), and card colours. Adding and opening files waits for Vantage. `PROGRESS.md` says where the
build is, and `agents/` holds the specs, decisions and reviews.

## Running it

Open this folder in Vantage. It needs `SECRET_ODOO_URL` in `.env`, a `postgres://` URL to the Odoo
database. Vantage asks for it. The web board runs at the `nodo` API's address once its dev
container is started. `ingress.sh` builds the local session store and the email audit log
(`data/sessions.db`).

Email goes to a Mailtrap sandbox inbox, locally and on the live demo: every message is caught
there and never reaches a real person. The profile needs `SECRET_MAILER_URL`
(`https://sandbox.api.mailtrap.io/api/send`) and `SECRET_MAILER_TOKEN` (a Mailtrap API token),
set through Vantage's Project Secrets locally and Secret Manager on Cloud Run, never in a
committed file; the inbox id is the endpoint in `table/email_out.yaml`. For a real email
provider, set its URL and API key there and change the request body in `table/email_out.yaml`
(one expression).

## Live demo

<https://nodo.demo.vantage-ui.com> runs the board on Odoo Community 20's demo data. The sign-in
page lists Odoo's demo accounts, Mitchell Admin (`admin`/`admin`) and Marc Demo (`demo`/`demo`):
click one to fill in the login and password, then click Sign in. The list appears because
`web/nodo/public/config/settings.json` sets `"demoLogins": true`. A deployment with real people
mounts its own `/config/settings.json` without it.

- **Reset every night.** At 04:00 UTC `.github/workflows/seed.yaml` packs `seed/master` into the
  Postgres image `ghcr.io/romaninsh/nodo-4-db`. It then loads that data into the demo's Cloud SQL
  database, so visitors' changes last until the next morning. The data's dates are the ones from
  the day the master was made.
- **Deploys happen on merge to `main`.** `.github/workflows/deploy-nodo.yaml` builds the image
  (`Dockerfile`), applies `tests/notify.sql` to the database and deploys the Cloud Run service
  `nodo-vg` under the `prod` profile. It then checks the page, `/v1/ready` and a sign-in as
  `demo` (`tests/ws_probe.mjs`). Sign-ins live inside the container, so a new deploy or a
  restart signs everyone out.
- **The seed** is Odoo with the apps in `seed/modules.txt`, installed with demo data. To move the
  demo dates to today or change the apps, run `seed/refresh.sh` by hand (Docker, a few minutes)
  and commit the new `seed/master`. `seed/build.sh` builds the image locally.

## Tests

- `tests/scenarios/`: what-if scenarios for every action, run with `test_run`.
- `tests/access/`: who may read and change what, run with `access_test_run`. They need a local
  `tests/access/identities.yaml` with the sign-in passwords, which is not committed.
- `tests/notify.sql`: the change notifications nodo-4 adds to the Odoo database. They add no
  tables or columns.
- `web/nodo`: `npm test` (unit tests) and `npm run build` (type check and build).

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
(`ghcr.io/romaninsh/nodo-4-db`).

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

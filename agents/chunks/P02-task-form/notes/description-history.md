# Description editor and version history on a task

## What Vantage already does

- `html::sanitize` in Rhai; an action returning one version's HTML on demand.

## What nodo already has

Chunk 02 (to-dos): `DescriptionEditor` (keeps every element and attribute Odoo wrote, opens
read-only when a description doesn't round-trip), `lib/html_history.rhai` (`make_patch`,
`revision`, rebuilding an old version), action `description_version` (table `todo`),
`VersionHistory.tsx` (list, compare, restore with Odoo's confirmation). save_task already writes
a task's description and its version (chunk 09), with the "would remove checklists and formatting"
guard.

## What Odoo does

Task 250: typing a line wrote `description` `<div data-oe-version="2.0"
data-last-history-commits="…">Analyst P02 description line.</div>` and a revision in
`html_field_history`; the ⋮ menu's "Version History" opens the same dialog as on a to-do
(chunk 02's study). No tracking message for the description. A duplicate copies the description
but not its history.

## Our design

- The editor on the full page: built. Nothing new for saving.
- **Version history on tasks**: move `description_version`'s body into `lib/html_history.rhai`
  (`h::version(row, revision_id, compare)`) and add `task_description_version` (table `task`,
  read access as the task page: `acc::can_read_task`); `TaskMenu`'s "Version history" opens
  `VersionHistory` with it. Restoring a version puts it in the editor as an unsaved change (as
  to-dos): Save writes it with a new revision.

## How it is checked

No new business rule (restore is an edit saved by `save_task`, covered by chunk 09's scenarios);
gallery entry for the dialog on a task, and once in Odoo: a version restored in nodo shows in
Odoo's Version History.

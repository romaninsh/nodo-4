# Attachments: how Odoo stores files, and what nodo-4 can do with them

Studied 2026-11-28 as Mitchell Admin on to-do 195: uploaded `analyst3-shot.png` (38,883 bytes)
from the chatter's paperclip, attached `analyst3-notes.txt` (34 bytes) to a Log note, removed the
PNG. Rows and the filestore read before and after (read-only `docker exec … ls`, `docker
inspect`). Screenshots `shots/18`, `19`.

## What Vantage already does

- Reading attachment rows (name, type, size, who, when): table `attachment` over `ir_attachment`
  exists (read-only, 3 columns); extend it. Nothing else.
- **No file handling for this case.** From the installed skills: no action, form field or API
  call takes a file upload; a `string` column binds as text and Postgres has no assignment cast
  from text to `bytea` (`vantage-persistence-postgres/references/types-keys-writes.md`, "Anything
  declared string is bound as text"); `bytes` is a byte *count* type, not binary
  (`vantage-queries/references/columns.md`); MySQL's BLOB is listed as "none: raw bytes, leave
  out"; no Rhai function computes SHA-1 or decodes base64 (`vantage-rhai`), though Rhai can hold
  a `blob` value (`vantage-rhai/references/action-bodies.md`: "Storable values … blob") and
  whether the Postgres driver binds a Rhai blob as `bytea` is not documented. A `cmd` datasource
  can read a file through a script but is read-only (`vantage-persistence-cmd`). Nothing in
  `vantage-faq` covers files. Vantage cannot write a file to a disk.

## What the user sees

- The paperclip in the chatter's top bar (count as a superscript). With no files it opens the
  file chooser at once; with files it toggles the **Files** box: thumbnails for images, a text
  preview card for text, an icon for other types; on hover the name, size ("38 KB", "0 KB"),
  **Download** and **Remove**. Under them "+ Attach files" and, with two or more, "Select files"
  (tick several, "Delete" them, "Discard selection").
- Remove asks "Delete Attachment / Are you sure you want to delete "analyst3-shot.png"? This
  action cannot be undone." with "Delete Attachment" and "Discard".
- A click on a file opens Odoo's viewer (images zoom and rotate, PDFs and text in a frame).
- The composer's paperclip adds files to the message being written (a card under the box);
  files can also be **dropped** on the chatter or **pasted** into the box. They appear under the
  message once posted, and in the Files box.
- A message with two or more files has "Download Files" (one zip) in its ⋮.
- Set as cover (an image on the kanban card): chunk 10.

## What the original's code does

- `odoo/addons/base/models/ir_attachment.py`:
  - `_storage()`: `ir_config_parameter 'ir_attachment.location'`, default **'file'**. This
    database has no such parameter (checked: 33 parameters, none for attachments), so files go
    to the filestore.
  - `_get_datas_related_values`: `checksum` = SHA-1 of the bytes (`_compute_checksum`),
    `file_size`, `index_content` (the printable words of `text/*` files, else NULL), and for file
    storage `store_fname = <sha1[:2]>/<sha1>` with `db_datas` NULL; for db storage
    `db_datas = the bytes`, `store_fname` NULL.
  - `_file_write`: writes `<filestore>/<store_fname>` read-only (0444) via an `upload/` temp file
    and a rename, and touches `checklist/<store_fname>` so the garbage collector looks at it.
  - **`_compute_raw`: reads `store_fname` from the filestore when it is set, otherwise
    `db_datas`, whatever `ir_attachment.location` says.** A row written with `db_datas` and no
    `store_fname` opens in Odoo with no setting changed.
  - `unlink` / `_file_delete`: deletes the row and only marks the file in `checklist/`; the
    autovacuum `_gc_file_store` later deletes files no row references, **only those in the
    checklist**.
  - `_check_contents` / `_compute_mimetype`: mimetype from the given type, the name, or the bytes;
    HTML/SVG-like types become `text/plain` for users who can't edit views; images larger than
    1920×1920 are shrunk (`_postprocess_contents`).
- `mail/controllers/attachment.py` (`/mail/attachment/upload`): a file picked in the composer is
  created at once as `res_model 'mail.compose.message'`, `res_id 0`; posting the message moves it
  to the to-do (`mail_thread.py:_process_attachments_for_post`) and links it in
  `message_attachment_rel`. A file from the chatter's paperclip is created directly on the to-do
  with no message.
- `access_token`: only generated for attachments shared publicly or embedded by cid; NULL here.

## What the database shows

| column | 1454 (paperclip, PNG) | 1455 (in a note, text) |
|---|---|---|
| name | analyst3-shot.png | analyst3-notes.txt |
| res_model, res_id | project.task, 195 | `mail.compose.message`, 0 while composing; project.task, 195 after posting |
| res_field, url, description, access_token, public, original_id | NULL | NULL |
| type | binary | binary |
| store_fname | `cd/cd8d0af73dcb712060366d38454779156463a34a` | `f8/f8b136ec68ee99e7bb5bdf7138bb6f9fbaa70c08` |
| checksum | `cd8d0af7…` = `shasum` of the file | `f8b136ec…` |
| mimetype | image/png | text/plain |
| file_size | 38883 | 34 |
| db_datas | NULL | NULL |
| index_content | NULL | "Analyst3 attachment test\nline two" |
| company_id | 1 (my company; the to-do has none) | 1 |
| create/write uid, dates | 2, now | 2; write_date at posting |

- `message_attachment_rel` (5179, 1455) for the note's file; none for the paperclip's.
- The paperclip upload wrote no message; `project_task.displayed_image_id` stays NULL.
- Remove (12:12:19): row 1454 deleted; the file `cd/cd8d…` **stays** in the filestore with its
  checklist mark, until Odoo's autovacuum.
- Database-wide: 1,444 attachments, 1,443 in the filestore, **0** in `db_datas`; 39 MB of files.

### Where the files are

- Container `odoo3-web` (image `odoo:20.0`) mounts the named Docker volume **`odoo3-data`** at
  `/var/lib/odoo`; the files are under `/var/lib/odoo/filestore/odoo/<2 hex>/<sha1>` (owner
  `odoo`, uid 100, mode 0444), with `checklist/` and `upload/` beside them.
- On this Mac the volume lives inside Docker Desktop's virtual machine
  (`/var/lib/docker/volumes/odoo3-data/_data`): **not a folder nodo-4 (the desktop app or its
  API) can open.** It can be reached without Odoo running only through Docker, by another
  container mounting the same volume (`docker run --rm -v odoo3-data:/data:ro …`).
- In a deployment, the filestore is wherever Odoo's data volume is; nodo-4 would need that
  volume mounted (read-only to read, read-write to write files Odoo then serves).

## What we can and cannot do

| | today | how |
|---|---|---|
| List a to-do's files (name, type, size, who, when, which message) | **yes** | `attachment` columns, `message_attachment` |
| Delete a file | **yes, with a leak** | delete the row and its message links; the file stays on Odoo's disk forever (we can't add the checklist mark, so Odoo's garbage collector never sees it) |
| Download / preview a file Odoo stored (filestore) | **no** | needs the files: a read-only mount of Odoo's volume and a `cmd` table that returns one file base64 (works without Odoo running, but ties nodo-4 to Docker or a shared disk), or option C below |
| Download / preview a file stored in `db_datas` | **likely** | a read-only column `expr: encode(db_datas, 'base64')` on a separate by-id table (to check: an `expr` string over bytea) |
| Upload (write a file Odoo opens) | **no** | into the filestore: Vantage writes no files. Into `db_datas` (Odoo reads it, see `_compute_raw`): needs a `bytea` write (a binary column type, or a Rhai blob bound as bytea), SHA-1 for `checksum`, and a way for the web client to send the bytes (base64 in an action argument). None is documented |
| Paste / drag-and-drop | no | same as upload |

**Decision (Q-C4, answered 2026-11-28): option A now; option C stays the recommended later
step.** Upload, open/preview and download are `postponed`, waiting for Vantage; the three gaps
are in `FEEDBACK.md` ("Postgres `bytea` columns can't be read or written", "No SHA-1 / SHA-256
of bytes in Rhai", "A web client can't send a file to an action"). The options as asked:

- **A. Files list only, for now** (chosen): show the Files box with names, sizes, who and
  when, Remove. No Download, preview or upload buttons (pointing people at Odoo would make us
  rely on it); the box says "Adding and opening files isn't available yet". Postpone upload,
  preview and download; record the gaps in `FEEDBACK.md` (below).
- **B. Read Odoo's files through a shared read-only mount**: downloads and previews of every
  file, by a `cmd` table (`scripts/odoo-file <store_fname>` printing base64) over the volume
  mounted read-only. Uploads still impossible. Adds a dependency on Docker or a shared disk in
  every environment, and every read starts a process.
- **C. Keep new files in the database** (the user sets `ir_attachment.location = db` in Odoo's
  Settings → Technical → System Parameters, and runs Odoo's "move attachments" once if old
  files should move too; we never write Odoo's settings ourselves): every new file Odoo stores
  lands in `db_datas`, which nodo-4 can read with no disk access. Uploads from nodo-4 become
  possible once Vantage can write `bytea` (FEEDBACK). Costs: the database grows by the files'
  size (39 MB today), Odoo's backups get bigger, and it changes Odoo for everyone.

The box's one line (wireframe `mockups/chatter-panel.html`): "Files can't be added or opened
here yet. Vantage can't read or store file contents in Odoo's database." Workaround today:
none in project files.

## Anti-patterns

- **Orphaned files on delete** are Odoo's own design (GC by checklist); ours would orphan more,
  because we can't add to the checklist. Ours: delete the row (the user's intent) and accept the
  disk leak, or refuse deletes until files are in the database (option C). **Q-C7 (answered
  2026-11-28): removing is allowed**; the bytes stay on Odoo's disk, seen by no one.
- **A pending file is a real attachment row** (`mail.compose.message`, 0) before the message is
  sent; a discarded composer leaves it behind until Odoo's cleanup. Ours (when uploads exist):
  the file is written in the same action as the message.

## Our design

- Table `attachment` (exists, read-only today): add `name`, `type`, `mimetype`, `file_size`,
  `checksum` (hidden), `store_fname` (hidden), `company_id`, `create_uid`, `create_date`,
  `write_uid`, `write_date`; row rule: `res_model = 'project.task'` and `res_id` in my to-dos;
  `deny` insert and update; delete only through `delete_attachment` / `delete_message`.
- Table `message_attachment` (`message-list.md`).
- Action `delete_attachment` (row action of `todos`, `atomic: true`): `attachment_id` on this
  to-do, else "That file isn't on this to-do"; deletes its `message_attachment` links, then the
  row. If it is the to-do's cover (`displayed_image_id`), clear that too (Odoo's FK is `ON DELETE
  SET NULL`; set it explicitly so the to-do row is written, binding rule). Any assignee may
  delete any file of the to-do (Odoo: write access to the to-do).
- `upload_attachment` (`postponed`, the name reserved): args `name`, `mimetype`, `content`
  (base64), `message_id` (optional); writes `ir_attachment` with `db_datas`, `checksum`
  (SHA-1), `file_size`, `index_content` for `text/*`, `company_id` = my company, `store_fname`
  NULL; links to the message when given. Built only once Vantage answers the FEEDBACK entries
  (and, for Odoo's own new files, after the user picks option C).
- API: `files` entity observe `attachment` (filter `res_id`), `message_files`.
- Web: `FilesBox` with Odoo's layout and wording but no thumbnails (we can't read the bytes): an
  icon by type, name, size, who and when, Remove; no "Attach files", no Download, no click to
  open, no paperclip in the composer, no drop zone, and the one line above. Remove with Odoo's
  confirmation; "Select
  files" for bulk delete (one `delete_attachment` per file, ours: a single confirmation "Delete 2
  files?").

## How the rest is checked

- `tests/scenarios/chatter.yaml`, scenario `files`: delete a file linked to a note.
- In Odoo: after a delete from nodo-4, the Files box and the note no longer show the file.
- Access: Marc lists no file of Mitchell's to-do (`tests/access/chatter.yaml`).

## Scenario

`tests/scenarios/chatter.yaml`, scenario `files`: "Mitchell removes the note's file"; what-if
`file-of-another-todo`.

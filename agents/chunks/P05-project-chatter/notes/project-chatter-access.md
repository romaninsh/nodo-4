# Who reads and writes a project's chatter

## What Vantage already does
- Session facts set at sign-in: `is_project_manager`, `is_project_user`, `company_ids`,
  `partner_id` (PR D). Nothing to build.
- Row rules on the record table (`project_record`, record-table.md) decide who READS; the
  actions check who WRITES in their bodies (they lift the rules: shared exception list).

## Odoo's rule (code)
- Read a project (`project/security/ir.access.csv`): `project_comp_rule` company NULL or mine;
  managers (`group_project_manager`) crud on all; employees (`base.group_user`) read when
  `privacy_visibility in ('employees','portal')` or they are in `allowed_internal_user_ids`.
  Project users get NO write on projects. Following a team-only project doesn't open it.
- Chatter on any model (`mail/models/models.py:_mail_get_operation_for_mail_message_operation`):
  read the chatter = read the record; post (message, note) = `_mail_post_access`, which is
  `'write'` by default and NOT overridden by `project.project` (project.task sets `'read'`).
  Edit or delete a message = write on the record (plus own message, as nodo already restricts).
- Followers (`mail_thread.py:message_subscribe` 4877): subscribing ONESELF needs read; anyone
  else needs write. Unsubscribing is the same. Editing one's own preferences calls
  message_subscribe on oneself → read.
- The web (`mail/static/src/core/common/thread_model.js:322` `canPostMessage`, `chatter.xml`):
  Send message, Log note and Activity are shown DISABLED without the right; "Add Followers" is
  shown only with write (`follower_list.xml:17`).
- Activities (`mail/security/ir.access.csv:131-141`): read when the record is readable or the
  activity is mine; create needs `res_access_create` = the post access (write on a project, read
  on a task); edit/delete: mine (assigned or created) or write on the record.
- Attachments: read with the record; remove needs write on the record.

## For nodo (our design)
| who | read chatter | post / note / plan activity | follow / unfollow self, own prefs | add / remove / edit others | pin, react, bookmark | remove a file |
|---|---|---|---|---|---|---|
| project manager (Mitchell) | readable projects (company) | yes | yes | yes | yes | yes |
| project user (Marc) | `employees`/`portal` projects, or team member | no | yes | no | yes (read is enough, as Odoo's set_message_pin and reactions) | no |
| employee without Project (Monica) | same as Marc | no | yes | no | yes | no |

Monica has no Project area in nodo (project users and managers only, P01), so her row is only
reachable through a link; it is the same rule.

`lib/project.rhai` gains:
- `readable(project, person)`: company, then manager / privacy / team member (as `usable`
  without active/template/internal).
- `writable(project, person)`: readable and `is_project_manager`.
- `require_project_chatter(ctx, need)` with needs "see" (read), "read" (self follow, pin), "write"
  (post, note, activity, others' following, remove file).
Refusals (screen words, no plumbing):
- not readable: "You can't open this project"
- post / note / activity without write: "Only project managers can post on this project"
- others' following without write: "Only project managers can change this project's followers"
- remove a file without write: "Only project managers can remove this project's files"
The web shows the buttons disabled with the same sentence as the tooltip (Odoo disables them).

Question Q-H5 asks whether to keep Odoo's "managers only" for posting on a project.

## How it is checked
- access_test_run: project_record readers (Mitchell 1/2/3 and archived 4; Marc 1 and 3, not 2);
  chatter_message on project rows follows the same.
- Scenarios: project_chatter.yaml#project-user-reads-a-project (refusals), #manager-posts-on-a-project.

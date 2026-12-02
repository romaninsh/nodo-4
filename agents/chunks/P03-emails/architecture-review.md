# P03 architecture review (2026-12-02)

Scope: P03's uncommitted work on `project-03-emails` (`git diff HEAD`, 52 files, plus 15
untracked: send_pending_emails, send_event_now, retry_event, skip_event, `lib/mail/deliver.rhai`,
`rating.rhai`, `sender.rhai`, `templates.rhai`, tables `rating`, `odoo_model`, `odoo_setting`,
access file `tests/access/rating.yaml` and 3 web files). Read against the whole app, the
whole-app review (agents/architecture-review.md), P01's and P02's reviews, and README Decisions
("No scheduled jobs": every scheduled action is an admin button). Every place below was found
with `grep`.

Next parts that rely on this: P04 My Tasks (to-do notices go through the same sender), P05
project chatter (notify events on `project.project`), P11 recurrence, P16 Customer Ratings report,
the Customer portal (rating page, record links), and CRM. CRM brings notify events on `crm.lead`
and more scheduled jobs that become buttons: lead assignment, activity reminders, digests.
Helpdesk later uses stage templates and ratings on `helpdesk.ticket`.

What P03 already does well (nothing to do):
- One delivery path. `send_email` is retired, and Send again (chatter), Send again (event page)
  and Send pending emails all end in `send_pending_emails`.
- `deliver_email` is the only provider call, and `email_out` is the only provider-specific file.
- The P01 #12 payload builders (`ob::author_payload`, `stage_payload`, `notify_event`,
  `stage_event`) are used by every emitter. No raw outbox maps remain
  (`grep 'ob::emit(' action lib` finds only `lib/outbox.rhai`).
- Template rendering moved out of the conversion lib (P01 #13) and is a real QWeb subset with a
  refusal instead of a guess.
- `dl::prepare` / `classify` / `settle` hold no tables, and idempotency comes from a Message-Id
  built from the event.
- Rating reads have one API entity with the token held back twice (columns and rule).

## Summary

| # | finding | when |
|---|---|---|
| 1 | The sender treats every non-`notify` event as a project task, and a notice's title falls back to `todo_detail` by id for any model | fix before the PR — **done** 2026-12-02 (see "Done" below) |
| 2 | Stage events are emitted in 3 places with 3 different "who" inputs (convert builds its own, create passes `#{}`) | fix before the PR — **done** 2026-12-02 (see "Done" below) |
| 3 | The customer's message rows are written by hand in the sender, while `nt::notify_email` (same rows) is now dead code | fix before the PR — **done** 2026-12-02 (see "Done" below) |
| 4 | The 4 event-page/sender actions repeat the sender gate; send_event_now repeats retry_event's reset; "put back" is inferred from `processed_at` | fix before the PR — **done** 2026-12-02 (see "Done" below) |
| 5 | The admin-button pattern (gate, batch with limit, per-item outcome, counts, toast, audit) lives only inside send_pending_emails; CRM and P11/P16 need it | fix before the PR (small lib), rest later — **done** 2026-12-02 (see "Done" below) |
| 6 | `send_pending_emails` is 250 lines with the stage/rating writer inline | fix before the PR (move the writer out) — **done** 2026-12-02 (see "Done" below) |
| 7 | `tp::event_message_id`, `tp::template_message`, `rt::open_rating` / `new_rating` hard-code `project.task` / `project.project` | fix before the PR (parameters only) — **done** 2026-12-02 (see "Done" below) |
| 8 | Rating aggregates: the same SQL in task and board_task; project uses another threshold and rounding; ProjectRow shows no mood | fix before the PR — **done** 2026-12-02 (see "Done" below) |
| 9 | Model ids: `odoo_model` lookup (new) vs `res_model_id: 2146` hard-coded in 3 actions | later (P04, when activities are edited) |
| 10 | templates.rhai mixes a generic QWeb renderer (~400 lines) with the task context | later (first non-task template: Helpdesk or Sales) |
| 11 | Ratings table is task-only (rule, labels, web component under `task/`) | later (Helpdesk); move the web component now (in #8) |
| 12 | Scenario files `email.yaml` and `emails.yaml`; stale comments | fix before the PR (trivia) — **done** 2026-12-02 (see "Done" below) |

---

## Fix before the PR

### 1. The sender assumes every customer event is a project task

**Places.**
- `action/send_pending_emails.yaml:103-104`: every kind other than `notify` reads
  `table("task").get(tid)`, whatever `ev.model` says.
- `send_pending_emails.yaml:192-196`: a notify event whose payload has no `record_name` takes
  its title from `table("todo_detail").get(tid)`. P05 (notices on `project.project`) and CRM
  (`crm.lead`) emit notify events through `nt::tell`, which passes `record_name: ()` for every
  model (`lib/mail/notify.rhai:76-77`). A lead or project notice would then get the name of the
  task that happens to share its id, in the email heading. The fallback to `msg.subject` is only
  reached when no task has that id.

**Fix.**
- `nt::tell` puts the record's name in the payload. Its callers already know it (each builds
  the message about a named record). Add a `name` key to `msg_row` or an argument, and drop the
  `todo_detail` read.
- If a read must stay, guard it with `ev.model == "project.task"`.
- At the top of the per-event branch, add `if ev.kind != "notify" && ev.model != "project.task"`
  → `skipped`, "nodo can't send <model> emails yet". Today's behaviour is a silent wrong record.
- Scenario: a notify event with `model: "project.project"` and no `record_name` gets the
  message subject as its title (or the project's name once tell passes it).

### 2. Three stage-event emitters with three "who" inputs

**Places.**
- `lib/task/write.rhai:68-73`: `st::stage_events(..., st::customer_context(w, t), at)` then
  `ob::stage_event`.
- `lib/task/create.rhai:108-119`: passes `#{}` for `who`, patches `task.partner_name` by hand
  (`:113`), and filters out `rating_request` (`:115`). The comment says "no rating on create",
  which is Odoo's rule, but the filter is the only place that says so.
- `action/convert_to_task.yaml:207-221`: builds the task map by hand, computes the single
  assignee's partner (`:215-216`) the way `st::customer_context` does
  (`lib/task/stage.rhai:130-146`), and builds `who` itself (`:217`).

So the single-assignee rule and the project-customer fallback each exist twice. Any later change,
such as Odoo's `_rating_get_operator`, has to be made in both copies.

**Fix.** Do it in one function in `lib/task/stage.rhai`:
`emit_stage_events(w_or_outbox, task, old_stage, new_stage, author, tracking_id, who, opts, action, at)`
emits through `ob::stage_event` and returns the kinds, where `opts.rating == false` means a
create. Split `customer_context` into a pure
`rating_who(assignee_partner_ids, project) → #{ rated_partner_id, project_partner_id, project_partner_name }`.
- write.rhai feeds it from `w`.
- convert feeds it from `final_ids` / `people` / `project`.
- create feeds it from its assignees and project. This also gives create the project-customer
  name, so the `:113` patch goes.

All three become one call. Check: `project_board.yaml`, `convert_nodo.yaml` and
`emails.yaml` stay green.

### 3. The customer's rows are written by hand; `nt::notify_email` is dead

**Places.**
- `action/send_pending_emails.yaml:156-162`: inserts the `message_partner` row, subscribes the
  customer as follower if not following, and inserts `nt::notification_row(nid, cust_id, #{ kind: "email", … })`.
- `lib/mail/notify.rhai:104-112`: `notify_email` writes the same `message_partner` row and the
  email notification through `tell`, plus an event. Its only caller was the conversion's
  Reception, removed in this PR (`grep -rn notify_email action lib` finds only the definition).

**Fix.** Replace `notify_email` with `nt::address_email(mail, mid, partner, author_partner_id, at)`.
It writes `message_partner` and the email `notification` and emits no event, because the
sender is already handling one. Optionally it also does the "follow if not following" step
through `fl::`. The sender calls it. Delete `notify_email`. P05/CRM customer emails (a message
posted to a customer from the composer) then have one writer for "address this partner by
email".

### 4. Event-page actions: the gate four times, the reset twice, "put back" inferred

**Places.**
- The gate: `let desktop = false; try { desktop = session.is_desktop(); } catch …; if !snd::may_send(…)`
  is repeated in `action/send_pending_emails.yaml:47-53`, `send_event_now.yaml:13-15`,
  `retry_event.yaml:14-16` and `skip_event.yaml:13-15`, with two refusal texts ("Only Mitchell
  Admin sends the pending emails" / "Only the email sender can do this").
- The reset: `table("outbox").patch(ev.id, #{ state: "pending", attempts: 0, error: () })` is in
  `send_event_now.yaml:19-21` and `retry_event.yaml:19-20`, each with its own state check.
- `send_pending_emails.yaml:87`: `again = p.again == true || (ev.processed_at != () && ev.state == "pending")`.
  "Put back by the admin" is inferred from a timestamp. Any future path that sets an event back to
  `pending`, such as a P04 re-emit, silently turns on "send the failed ones too".

**Fix.**
- `lib/mail/sender.rhai`: `refusal(uid, desktop, sender_name)` → `()` or the one text, so each
  body is `let r = snd::refusal(...); if r != () { fail(r); }`, with the `is_desktop` try in
  one line. Use the "Only <name> sends the pending emails" wording everywhere.
- `lib/outbox.rhai`: `requeue_patch()` → `#{ state: "pending", attempts: 0, error: (), requeued: true }`
  and `can_requeue(ev)` (failed | held). retry_event and send_event_now use both. send_event_now
  can call `actions.retry_event()` for failed/held and then `send_pending_emails`.
- Add a `requeued` bool column to `outbox` (set by `requeue_patch`, cleared by `ob::settle`).
  Line 87 then reads `p.again == true || ev.requeued == true`.

### 5. The admin-button pattern: share the parts now

README Decisions say every scheduled action becomes "a button an admin presses". The candidates
are on the list already:
- P03's periodic rating requests (features.md:57).
- P11 recurrence, if any becomes a job.
- Activity reminders and digests (P04/CRM).
- Calendar event reminders (emails).
- CRM lead assignment.
- Notification clean-up.

Today the whole pattern is inside `send_pending_emails.yaml`:
1. Gate: `:47-53` (#4).
2. Batch: the oldest waiting ids with a `limit` default of 50, or one id (`:55-66`).
3. Per item: `try`, an outcome from a fixed set, a reason, an attempts/settle patch (`:72-239`,
   `ob::settle`, `ob::gives_up`).
4. Counts per outcome, an `errors` list, then the summary sentence and toast level (`:241-250`).
5. The audit: one `log_event` per attempt, and the action key added by hand to
   `application.yaml:39`'s allowlist.

**Fix now (small, ~40 lines):** add `lib/admin_job.rhai` (`job::`) with
- `tally(outcomes)` → `#{ <outcome>: 0…, errors: [] }`
- `count(res, outcome, id, reason)`
- `summary(res, phrases)`, where `phrases` maps an outcome to `[singular, plural]` and returns
  `#{ text, level }`. Example: `#{ sent: ["email sent", "emails sent"], held: ["rating request held", "rating requests held"] }`,
  with "Nothing is waiting" when the tally is empty.
- `pick(ids, limit)`, the sort and truncate.

Move the gate to the same lib as `job::refusal(uid, desktop, runner_uid, runner_name)`, and
make `lib/mail/sender.rhai` a thin "runner = Mitchell" over it. Then a second admin job is the
selection and the per-item work, nothing else. `send_pending_emails` uses it.

**Later (when the second job lands):**
- Rename `sender_uid` to `job::runner_uid` ("the account admin jobs act as"). Q-E3 already
  plans a dedicated user.
- Replace the `application.yaml:39` allowlist. Either name admin jobs with one prefix so the
  script tests `log.action.starts_with(...)`, or keep the list but add a comment that every
  admin job must be listed.
- `action_log`'s email-only columns (`mail_message_id`, `partner_id`, `event_id`) stay. A job
  that needs others uses `table`/`record`/`summary`.

### 6. `send_pending_emails` holds the stage/rating writer inline

**Place.** `action/send_pending_emails.yaml:103-179` (77 lines) reads the task, author, companies,
project, stage, operator and rating, renders, builds the message, then writes rating, message,
partner, follower, notification and token atomically. The file also holds the dispatcher and the
delivery loop (`:182-229`). Helpdesk stage emails, a second rating model and periodic ratings
will all want to change this one body.

**Fix.** Move the writer to `lib/mail/customer_email.rhai` (`ce::`):
- `ce::post(h, ev, task, base_url, at)` → `#{ mid, written, outcome, error, want }`, with `h`
  a handles map built in the action. This is the `nt::handles` + extras pattern: a lib can't
  call `table()`.
- It reads through `h.messages`, `h.partners`, `h.people`, `h.companies`, `h.projects`,
  `h.stages`, `h.templates`, `h.ratings` and `h.models`.

The action keeps the gate, the selection, the per-kind dispatch, the delivery loop and the
tally (#5). With #3 the writer calls `nt::address_email`. The body shrinks to about 120 lines.
Check: `emails.yaml` green, write lines unchanged.

### 7. Model names baked into "generic" helpers

**Places.**
- `lib/mail/templates.rhai:478-481`: `event_message_id` writes
  `-openerp-${event.res_id}-project.task@nodo`. Use `${event.model}`.
- `templates.rhai:487-489`: `template_message` sets `model: "project.task"`. Take `model` as an
  argument.
- `lib/mail/rating.rhai:10-12`: `open_rating` filters `res_model == "project.task"`.
- `rating.rhai:25-33`: `new_rating` writes `project.task` / `project.project` and reads
  `task.project_id` / `project_name`. Make it `new_rating(models, rec, parent, partner_id, rated_partner_id, author_uid)`,
  with `rec = #{ model, id, name }` and `parent = #{ model, id, name }`.
- Pre-existing, same family: `lib/odoo_mail.rhai:31` `message_id(res_id)` hard-codes
  `project.task`. Add `m::record_message_id(model, res_id)` and keep `message_id` as the task
  shorthand.

These are parameter changes only. A later Helpdesk part would otherwise copy these functions.

### 8. Rating aggregates and the smiley, three places

**Places.**
- `table/task.yaml:214-221` and `table/board_task.yaml:101-104` share the same `rating_avg`
  SQL (`r.rating >= 1`, 2 decimals).
- `table/project.yaml:155-162` (P01) uses `r.rating > 0` and 1 decimal.
- `web/nodo/src/components/project/ProjectRow.tsx:97-99` shows a fixed `<Smile>` with
  "Rating x / 5", although `lib/rating.ts` `ratingMood` and `components/task/Rating.tsx`
  `RatingSmiley` now exist. Odoo's project shows the mood.

**Fix.**
- Use one threshold, Odoo's `RATING_LIMIT_MIN` (`>= 1`), in all three. Keep project's
  rounding if Odoo's overview rounds to 1 decimal, and note that in a comment.
- board_task keeps its own copy (a card must not join `task`), with a comment pointing at
  task.yaml's twin.
- Move `components/task/Rating.tsx` to `components/rating/Rating.tsx`, since project, task and
  later helpdesk use it.
- ProjectRow renders `<RatingSmiley mood={ratingMood(p.rating_avg)} />` with the mood label.
- Trivia, same PR: `lib/rating.ts:35` (`day`, a UTC fix-up of a server timestamp) repeats
  `components/task/TaskFields.tsx:245`. Add `fromServer(iso)` to `lib/format.ts` and use it
  in both.

### 12. Trivia

- Two scenario files `tests/scenarios/email.yaml` (chunk 09: notify delivery, Send again) and
  `emails.yaml` (P03: stage emails, ratings, notices) differ by one letter, and both drive
  `send_pending_emails`. Rename them `send_again.yaml` and `customer_emails.yaml` (fixtures
  unchanged). `email.yaml provider-down` / `provider-refuses` and `emails.yaml stage-email-provider-down`
  / `stage-email-no-address` test the same `dl::classify` path through two kinds. Keep both, as
  the notify one also checks mixed `exception`/`ready` rows, but don't add a third.
- Stale comments:
  - `lib/email.rhai:1` ("what send_email puts")
  - `table/action_log.yaml:3` ("a row per send_email")
  - `tests/scenarios/emails.yaml:7` ("application.yaml mail_sender_uid": it is
    `lib/mail/sender.rhai`)
  - `page/queued_emails.yaml:4`, which still tells the admin to use chatter Send again. Fine,
    but the event page's Send again is now the shorter path.
- `lib/email.rhai` is the only mail lib at the root. Move it to `lib/mail/email.rhai`
  (`import "mail/email"`), in line with whole-app #11 (lib by model).

---

## Done (implementer, 2026-12-02, before the PR)

- **#1** `m::assigned` carries `record_name` for the event (kept out of the message row by
  `nt::notify`), and `nt::tell` passes it into the payload. The sender reads `todo_detail` only
  when `ev.model == "project.task"`, otherwise it uses the message subject. A customer event on
  another model is `skipped`, "nodo can't send <model> emails yet" (`ce::supported`). New
  scenario `customer_emails.yaml notice-on-another-model` covers both.
- **#2** `st::emit_stage_events(outbox, task, old, new, author, tracking, who, opts, action, at)`
  plus the pure `st::rating_who(assignee_partner_ids, project)`. write.rhai, create.rhai
  (`opts.rating: false`) and convert_to_task make one call each, and `customer_context` is gone.
  create keeps `task.partner_name` from the project, since that is the task's own customer, the
  stage template's "Dear …".
- **#3** `nt::address_email(mail, mid, partner, author_partner_id, at)` writes the partner row and
  the email notification, with no event. `customer_email.rhai` uses it. `notify_email` is deleted.
- **#4** `snd::refusal(uid, desktop, people)` gives one text, "Only Mitchell Admin sends the
  pending emails", for all 4 actions. `ob::can_requeue`, `ob::requeue_patch` and the
  `outbox.requeued` column (schema, ingress, table) are set by the requeue and cleared by
  `ob::settle`. `ob::sends_failed(ev)` replaces the `processed_at` inference. send_event_now calls
  `actions.retry_event(row)` and then the sender.
- **#5** `lib/admin_job.rhai` (`job::refusal`, `pick`, `tally`, `count`, `summary`).
  `lib/mail/sender.rhai` is now a thin wrapper over `job::refusal`. send_pending_emails uses
  all five. The "later" items stay later.
- **#6** `lib/mail/customer_email.rhai` (`ce::handles`, `supported`, `written_before`, `plan`,
  `write`, `next_step`). The action calls `ce::plan` before its atomic block and `ce::write`
  inside it. The action body went from 250 lines to about 150, and the write lines in the
  scenarios are unchanged.
- **#7** These now take the model as a parameter: `tp::event_message_id` (`${event.model}`),
  `tp::template_message(model, …)`, `rt::open_rating(ratings, model, …)` and
  `rt::new_rating(models, rec, parent, …)`. Also added `m::record_message_id(model, res_id)`,
  with `message_id` kept as the task shorthand.
- **#8** project.yaml now counts `rating >= 1` with one decimal, as the overview prints it.
  board_task and task carry comments pointing at each other's twin. `components/task/Rating.tsx`
  moved to `components/rating/Rating.tsx`. ProjectRow shows the mood smiley and word. Added
  `fromServer()` in `lib/format.ts`, used by `lib/rating.ts` and TaskFields' Details line.
- **#12** The scenarios are renamed `send_again.yaml` (was email.yaml) and `customer_emails.yaml`
  (was emails.yaml), and the references to them are updated. `lib/email.rhai` moved to
  `lib/mail/email.rhai`. The stale comments are fixed: email.rhai header, action_log.yaml,
  customer_emails.yaml header, and queued_emails.yaml, which now names the event page's
  Send again first.

## Later

### 9. Model ids: lookup vs hard-coded 2146 (P04)

`lib/mail/rating.rhai:18-21` `model_id(models, name)` reads `ir_model` through the new
`odoo_model` table. `action/schedule_activity.yaml:74`, `create_todo_from_anywhere.yaml:67` and
`restore_activity.yaml:32` write `res_model_id: 2146`. On another database (a fresh Odoo, or
production), 2146 is wrong and the lookup is right. When P04 touches activities, move
`model_id` to `lib/odoo_mail.rhai` (`m::model_id`) and use it in the three actions. Each
already reads tables, so it adds one read.

### 10. templates.rhai: generic QWeb vs the task context (Helpdesk / Sales)

`lib/mail/templates.rhai` is 513 lines, in two parts:
- `:89-449` (expressions, the HTML parser, rendering) knows no model.
- `:59-87` `context(f)` and `:487` `template_message` are project.task's, with keys such as
  `object.project_id.company_id.*`, `object.stage_id.*` and `_rating_get_*`.

When a second model renders templates, split them:
- `lib/mail/qweb.rhai` gets `render(template, ctx)` with `ctx = #{ vals, html, base_url }`.
- `lib/mail/templates.rhai` keeps `task_context(f)` and the next model's
  `<model>_context(f)`.

Do it then rather than now, because the vals keys of a second model aren't known yet.
`refusal_text` says "This stage's email" and will need the template's purpose.

### 11. Ratings for other models (Helpdesk)

`table/rating.yaml:44-58`: the rule is `res_model == "project.task"`, readable through
`record` → `todo_detail`. Labels say "Task" / "Project". When Helpdesk rates tickets, either
- add a per-model relation and an OR in the rule (blocked today: FEEDBACK "an OR of two
  relation closures"), or
- add a second Vantage table over `rating_rating` for `helpdesk.ticket` with its own rule.

The second is likely the cheaper one. `lib/mail/rating.rhai` is ready after #7. The P16
Customer Ratings report reads project ratings through the same table.

### Also noted, no change

- `table/email_out.yaml:32` `endpoint: /5030572` is the Mailtrap inbox id in a checked-in file,
  while README says `MAILTRAP_INBOX_ID` is profile config. This is pre-existing (not P03).
  Before production, check whether `endpoint:` takes `${profile.*}`, and if not, write a
  FEEDBACK entry.
- send_pending_emails is excepted on 6 write-only tables plus the shared list. That is expected
  under the "write-only rules stay" decision. #6 doesn't change it, because the action name
  stays the same.
- Two labels say "Send again": the chatter (`send_again`, the message author) and the event
  page (`send_event_now`, the admin). They are on different surfaces for different people, so
  there is no conflict.

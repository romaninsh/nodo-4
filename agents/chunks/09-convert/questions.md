# Chunk 09 questions

Screens: Odoo, To-do, open any to-do (e.g. http://localhost:8070/odoo/to-do/140), ⋮ next to its
title → **Convert to Task**. The analyst's converted to-dos are project tasks you can look at:
http://localhost:8070/odoo/project.task/224 (Office Design, customer Joel Willis), /225 (AGR -
S00035, billable), /226 (Research & Development, no customer). Signed in as Mitchell Admin.

## Open

None. Q-V6..V8 were answered on 2026-11-29 (see Answered); kept below as asked.

- **Q-V6 (A customer email that couldn't be sent, as Odoo sees it)** Task 224 in Odoo,
  chatter: the "Reception of …" message has a **red envelope**; click it: "Connection failed
  (outgoing mail server problem)", with Odoo's **Retry** button (the demo has no mail server, so
  every Odoo email fails like this). When nodo-4's own email service fails, the conversion
  stands and the message shows a red envelope too. What should Odoo's Retry do on it?
  - **A. Nothing to retry in Odoo** (recommended): nodo-4 marks the message failed with the
    reason, but leaves no queued email in Odoo, so Odoo never sends it through its own mail
    server; sending again is done from nodo-4 (a "Send again" on the message, a later chunk).
  - **B. Exactly as Odoo's failure**: also leave Odoo's failed-email record, so Odoo's Retry
    sends it through Odoo's mail server (two senders for one email, Odoo's setup decides).
- **Q-V7 (What you can change on the new task screen)** After converting you land on the task
  (wireframe `mockups/task.html`, beside Odoo's task 224). Odoo's task form edits everything
  (stage, state, assignees, customer, sales order item, deadline, description, timesheets…).
  nodo-4's Project area comes next, after To-do.
  - **A. Read and discuss now** (recommended): every field shown read-only; the chatter works
    (send message, log note, follow); editing comes with the Project area, built properly
    with Odoo's task rules.
  - **B. Also the fields a to-do already edits** (title, priority, assignees, tags, deadline,
    description) with Odoo's task tracking; stage, state, customer and sales item later.
  - **C. Everything Odoo's form edits now**: the Project area's task form pulled into this
    chunk (much larger).
- **Q-V8 (The link in the customer's email)** Odoo's "Reception of …" email starts with "Your
  Task" and the task's title as a link into Odoo (its customer portal). nodo-4's email:
  - **A. The title without a link** (recommended until nodo-4 has a customer portal): the
    customer can't sign in to nodo-4 (staff only), and a link into Odoo would make nodo-4's
    email depend on Odoo running.
  - **B. A link to the task in Odoo's customer portal**, as Odoo writes it (works while Odoo
    runs; the customer opens it with the access key the conversion stores).
  - **C. A link to the task in nodo-4**: only staff can open it today.

## Not asked (decided in the notes, change if the user disagrees)

- Who sees "Convert to Task": Project users only, as Odoo (Mitchell and Marc; not Monica),
  only in the to-do panel's ⋮ menu, as Odoo — convert.md.
- Unsaved changes in the panel: "Convert to Task" first asks Save / Discard / Keep editing
  (Odoo silently saves them) — the "forms save explicitly" rule.
- The project list: the same projects as Odoo (active, not templates, not the companies'
  internal timesheet projects, your companies, the ones you may see: managers all, others the
  "all internal users" projects and those they are a team member of), same order — convert.md.
- Tags: the project's tags first under "In this project", then "Other tags"; new tags by typing,
  as Odoo — convert.md.
- Words: "Convert to Task", "Discard" as Odoo; "Choose a project" instead of "Missing required
  fields"; one line under the project saying what will happen (task in that project, leaves
  To-do, the customer is emailed) — mockups/convert.html.
- The email is sent from the converting person's name and address, as Odoo does ("Mitchell
  Admin" <admin@example.com>); to revisit when a production provider is chosen (most require
  a verified sending domain) — email.md.
- Only the project's first-stage email template 28 ("Reception of …") is supported; a project
  whose first stage uses another template is refused with "This project's first stage sends an
  email nodo-4 can't write yet" (none in the demo) — email.md.
- The email service: an `email_out` table posting to Mailpit's send API (dev, demo); the
  provider changes by secrets and one body expression; keys only through the secure card —
  email.md.
- Who may open the task screen: Odoo's own task access (managers all; others when they can see
  the project, follow the task or are assigned; plain employees read only) — task-screen.md.
- A converted to-do's old link goes to the task when you may see it — after-conversion.md.
- No Undo after converting (it would rewrite the task) — after-conversion.md.

## Answered

The user, 2026-11-29 (README Decisions "Scope: all of Odoo", "Email", "Billing", "navigate to
the newly created entity", "Conversion"):

- Q-V1: **nodo-4 converts, exactly as Odoo does**, as one action writing what Odoo's conversion
  wrote for task 224. The rule "nodo-4 never writes project tasks" is **retired**: nodo-4 is to
  become all of Odoo, one app at a time (To-do, then Project, then CRM), and may write any
  Odoo data as long as every write matches Odoo's. To-do privacy unchanged.
- Q-V2: **send the "Reception of …" email**, through nodo-4's own HTTP email API (Mailpit in a
  container for dev and demo, a swappable third-party API in production, keys only through the
  secure card), never SMTP or Odoo's mail queue. Write the same chatter and mail rows Odoo
  writes, then send from an audited action; a failed send leaves the conversion standing,
  logged and shown. Every later email uses this path → notes/email.md.
- Q-V3: **link the sales order item by Odoo's own rule** (as computed for 225), billable
  projects offered, empty when the rule finds none; logic in `lib/` for reuse; scenarios for
  billable and non-billable → notes/sale-line.md.
- Q-V4: not asked; **only existing projects** for now (creating projects belongs to the Project
  area).
- Q-V5: **always navigate to the newly created entity**: after converting, land on the new
  task; so this chunk brings the first task screen → notes/task-screen.md.

Answered by the user on 2026-11-29, with the wireframes open:

- Q-V6: **nodo-4 owns sending.** Leave no queued email for Odoo, so one email never has two
  senders. Mark the message failed with the reason, the way Odoo shows a failed send. **Build the
  retry in this chunk**: a "Send again" on the failed message resends through nodo-4's email API
  and clears the failure when it works. Each attempt is logged by an audited action. Odoo's own
  Retry finds nothing queued: note that in the parity table.
- Q-V7: **the to-do fields are editable now**: title, stars, assignees, tags, deadline and
  description, saved the way Odoo saves a project task (its tracking messages), with the same
  Save / Discard as the to-do form. The chatter works fully. Stage, state, customer, project and
  the sales item are read-only until the Project area (next). Reuse the to-do form's components
  and actions so the Project area extends this screen. Access: anyone who can see the task in
  Odoo can open it; edits follow Odoo's task rules, checked on the server.
- Q-V8: **the title with no link** for now. A "Customer portal" area joins the plan after Project
  and CRM (customers sign in with their Odoo portal login and see only their own tasks); then the
  email links there. The link is one slot in the email, to switch on later.
- Wireframes: **convert.html approved** as drawn, including the line saying what will happen
  (stage, customer, billed line, who is emailed). **task.html approved with the change above**
  (editable to-do fields with Save / Discard; stage, customer, project, sales item read-only;
  "Send again" on a failed-email message): update the wireframe and build without asking again.
  Keep the PR under 50 files; split the email service into its own PR if it grows.

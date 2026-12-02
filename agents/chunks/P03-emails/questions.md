# P03 questions

## Open

### Q-E1 Where does the sender run on the live demo? (no screen: deployment)

The events wait in a small file inside the running app's container (your choice in P01: losses on
a restart are fine). Vantage normally runs a sender as a separate scheduled job on Cloud Run, but a
separate job gets its own container and can't see that file.

- (a) **Inside the app's own container**: a short start script runs the app and, beside it, the
  sender every 30 seconds. No new cloud pieces and no extra cost. When nobody has the app open,
  Cloud Run slows the container down, so an email can wait until the next visit; anything
  waiting is lost when the container stops (the loss you already accepted).
- (b) **Move the events into the Postgres database**, in a schema of nodo's own (Odoo's tables
  stay untouched), and run the sender as a Cloud Run job every minute. Nothing is lost and it's
  Vantage's usual setup, but it adds a schema to Odoo's database plus a job and a scheduler
  (small monthly cost), and it reverses the P01 choice.
- (c) **Send only from the local app for now**: the live demo writes events and sends nothing
  until a real event system arrives.

Recommendation: (a). It keeps your P01 choice, needs nothing new in the cloud, and the demo
sends its emails seconds after each change while someone is using it.

### Q-E2 The rating request email: its smileys lead to a rating page nodo doesn't have yet (screen: Odoo, task 232's chatter, message "Satisfaction Survey")

Moving a task to Done asks the customer to rate the work: an email with three smileys, each a
link to a rating page. That page belongs to the Customer portal, which comes later. Today the links
would go to Odoo's own rating page.

- (a) **Send it now**, with links to Odoo's rating page until the portal has its own. Customers
  can rate today, but nodo relies on Odoo for it, which breaks the "works with Odoo switched off"
  rule.
- (b) **Write the rating and the chatter message now, hold the email** until the portal's rating
  page exists; held requests show on the admin's Pending events page and are sent then (or
  skipped if too old).
- (c) **Send it now without smileys** ("reply to tell us how we did"); no rating is recorded.

Recommendation: (b). Odoo still sees the rating request exactly as it writes it, nothing depends
on Odoo, and no customer gets a link that later changes.

### Q-E3 Which account does the sender work as? (screen: Odoo, Settings → Users)

The sender runs on its own, with nobody signed in, so it needs an account to work as. The emails
and chatter lines it writes still show the person whose change caused them (as in Odoo).

- (a) **Mitchell Admin** (the demo's administrator), named in one setting so it can be changed later.
- (b) **A new internal user "nodo sender"** that you create in Odoo (it counts as a user in Odoo's
  user list and licence count).
- (c) **OdooBot**: Odoo keeps it switched off as a user, so nodo would need a special exception to
  let it sign in.

Recommendation: (a) for the demo now, with (b) when nodo goes to production.

## Answered

By the user on 2026-12-02 (binding over the notes where they differ):

- Q-E1: **none of (a)-(c): nothing runs on a schedule.** The mailout is an explicit desktop admin
  action, **"Send pending emails"** on the Pending events page: it delivers what is waiting, shows
  how many were sent or failed, and logs each attempt. No worker, no start script, no Cloud Run
  job, no backoff timers: an event that failed and may be retried is tried again on the next
  press (keep the attempt count and the give-up after the 6th failure; drop "due" times). The same
  rule for every other scheduled action in nodo (reminders, repeats, digests, clean-ups). Events
  stay in SQLite.
- Q-E2: **hold the rating request email**: write the rating row and the chatter message now; the
  email waits for the Customer portal's rating page.
- Q-E3: **Mitchell Admin, named in one setting**; it only runs when that admin presses the button.
  No new Odoo user, no OdooBot sign-in exception. Messages still show the person whose change
  caused them, as in Odoo. Revisit with a dedicated user before production.

## Postponed

- Bounces reported later by the email provider: with the choice of a production provider (the
  Mailtrap sandbox reports none).

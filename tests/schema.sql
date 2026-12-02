-- Our own SQLite file for web sign-in sessions (never in Odoo's database).
-- id is the SHA-256 of the session token; user_id is the Odoo res_users.id.
CREATE TABLE IF NOT EXISTS session (
  id         TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL,
  uid        INTEGER,
  name       TEXT,
  lang       TEXT,
  -- Read once at sign-in (a group or company change applies at the next sign-in): the
  -- person's partner, companies (JSON list) and Project groups, for the access rules.
  partner_id         INTEGER,
  company_ids        TEXT,
  is_project_manager INTEGER,
  is_project_user    INTEGER,
  expires_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '+14 days'))
);

-- The audit log of nodo-4's email actions (application.yaml log_events: send_again,
-- send_pending_emails and the Pending events page's actions): one row per run and one per
-- delivery attempt (event email_sent / email_failed / email_retry). Only
-- Vantage's logger writes it. "table" and "group" are SQL keywords, hence the quotes.
CREATE TABLE IF NOT EXISTS action_log (
  id              TEXT PRIMARY KEY,
  action          TEXT,
  event           TEXT,
  "table"         TEXT,
  record          TEXT,
  who             TEXT,
  at              TEXT,
  "group"         TEXT,
  args            TEXT,
  mail_message_id INTEGER,
  partner_id      INTEGER,
  summary         TEXT,
  -- P03: the outbox event an attempt of "Send pending emails" belongs to.
  event_id        INTEGER
);

-- nodo's events (agents/chunks/P01-boards/notes/events.md; the user, Q-B1/Q-B2, 2026-12-02):
-- every notice and every customer email Odoo would send leaves one row here, written in the
-- same action as the Odoo rows. Nothing is sent by the action: an admin's "Send pending
-- emails" (action/send_pending_emails.yaml, P03) delivers them (email today, push later) and
-- marks them. Nothing runs on a schedule (the user, P03 Q-E1). Losses on a crash or a
-- redeploy are accepted until a real event system replaces this table.
-- kind: notify (a message already written in Odoo, for `partner_ids`), stage_template (render
-- the stage's mail template for the customer), rating_request (ask the customer for a rating).
-- state: pending → done | retry (a passing failure, tried again on the next press) | failed
-- (permanent, or the 6th failure) | skipped (record gone, or an admin's Skip) | held (a rating
-- request waiting for the customer's rating page, Q-E2). sent_count: emails delivered.
-- The CHECK can't be altered in SQLite: ingress.sh rebuilds an older file's table.
CREATE TABLE IF NOT EXISTS outbox (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  kind         TEXT NOT NULL,
  model        TEXT,
  res_id       INTEGER,
  template_id  INTEGER,
  message_id   INTEGER,
  partner_ids  TEXT,
  payload      TEXT,
  action       TEXT,
  dedupe_key   TEXT UNIQUE,
  state        TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'retry', 'done', 'failed', 'skipped', 'held')),
  attempts     INTEGER NOT NULL DEFAULT 0,
  sent_count   INTEGER NOT NULL DEFAULT 0,
  -- put back by the admin (Try again / Send again): the next handling also sends failed ones
  requeued     INTEGER NOT NULL DEFAULT 0,
  error        TEXT,
  created_at   TEXT,
  created_uid  INTEGER,
  processed_at TEXT
);
CREATE INDEX IF NOT EXISTS outbox_state ON outbox (state, id);

-- Assignment notices someone reads by email (no inbox row to mark read) that they have opened
-- in nodo: To-do's "New · shared by" mark goes away (P01; the user, 2026-12-02). Written by
-- mark_read; read through table/email_notice.yaml.
CREATE TABLE IF NOT EXISTS notice_seen (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  partner_id INTEGER NOT NULL,
  message_id INTEGER NOT NULL,
  seen_at    TEXT,
  UNIQUE (partner_id, message_id)
);

-- What a toast's Undo brings back (P05 architecture review #2, P07 review #3: one store for
-- every kind): `kind` "activity" (a cancelled activity: its mail_activity row as it was) or
-- "stage" (a project column archived from its board: the task ids it archived, whether it took
-- the column off the board or archived the stage); the record it belongs to (`scope_model`,
-- `scope_id`) and what was undone (`ref_id`: the activity, the stage); who did it and when.
-- lib/undo.rhai issues the token and redeems it: the same person, the same record, once,
-- within two minutes; nothing of it comes from the client. Read through table/undo.yaml.
CREATE TABLE IF NOT EXISTS undo (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  token       TEXT NOT NULL UNIQUE,
  kind        TEXT NOT NULL,
  scope_model TEXT NOT NULL,
  scope_id    INTEGER NOT NULL,
  ref_id      INTEGER NOT NULL,
  payload     TEXT NOT NULL,
  issued_by   INTEGER NOT NULL,
  issued_at   TEXT NOT NULL,
  restored_at TEXT
);

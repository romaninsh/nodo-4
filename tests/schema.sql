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

-- The audit log of nodo-4's email actions (application.yaml log_events: send_email, send_again):
-- one row per run and one per delivery attempt (event email_sent / email_failed). Only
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
  summary         TEXT
);

-- nodo's events (agents/chunks/P01-boards/notes/events.md; the user, Q-B1/Q-B2, 2026-12-02):
-- every notice and every customer email Odoo would send leaves one row here, written in the
-- same action as the Odoo rows. Nothing is sent by the action; a separate processor (P03)
-- delivers them (email today, push later) and marks them done. Losses on a crash or a
-- redeploy are accepted until a real event system replaces this table.
-- kind: notify (a message already written in Odoo, for `partner_ids`), stage_template (render
-- the stage's mail template for the customer), rating_request (ask the customer for a rating).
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
  state        TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'done', 'failed', 'skipped')),
  attempts     INTEGER NOT NULL DEFAULT 0,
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

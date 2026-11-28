-- Live updates for nodo-4 on Odoo's own database (consented by the user, 2026-11-28).
-- Statement-level NOTIFY triggers only: no tables, no columns, no row data in the payload.
-- Re-runnable. Run: docker exec -i odoo3-db psql -U odoo -d odoo -v ON_ERROR_STOP=1 -f - < tests/notify.sql
-- Remove: DROP TRIGGER app_notify ON <table> for each table below; DROP FUNCTION app_notify_change();

CREATE OR REPLACE FUNCTION app_notify_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_notify(TG_TABLE_NAME || '_changed', '');
  RETURN NULL;
END $$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'project_task',
    'project_task_user_rel',
    'project_task_type',
    'project_tags_project_task_rel',
    'project_tags',
    'mail_activity',
    -- chunk 03, the chatter (agents/chunks/03-chatter/notes/message-list.md)
    'mail_message',
    'mail_followers',
    'mail_followers_mail_message_subtype_rel',
    'mail_message_reaction',
    'mail_message_res_partner_bookmarked_rel',
    'message_attachment_rel',
    'ir_attachment'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS app_notify ON %I', t);
    EXECUTE format('CREATE TRIGGER app_notify AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON %I '
                   'FOR EACH STATEMENT EXECUTE FUNCTION app_notify_change()', t);
  END LOOP;
END $$;

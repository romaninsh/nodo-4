-- Live updates for nodo-4 on Odoo's own database (consented by the user, 2026-11-28): the one
-- change nodo-4 makes to it. A statement-level trigger per table runs
-- pg_notify('<table>_changed', ''); the payload is empty, so Postgres folds every write of one
-- transaction into a single notification, and Odoo's own writes notify too. No tables, no
-- columns, and no row data leave the database this way.
--
-- The one notify file for every database nodo-4 runs on: the local demo, the seed image
-- (seed/Dockerfile) and the live Cloud SQL database (.github/workflows/seed.yaml after each
-- reseed, deploy-nodo.yaml before each deploy). Its tables are nodo-vg's (seed/notify.sql there)
-- plus nodo-4's. It also removes nodo-vg's nodo_notify triggers, so a database never holds both.
--
-- Re-runnable. Local run: docker exec -i odoo3-db psql -U odoo -d odoo -v ON_ERROR_STOP=1 -f - < tests/notify.sql
-- Remove: DROP FUNCTION app_notify_change() CASCADE;

-- nodo-vg's leftovers: every nodo_notify trigger, then its function.
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT c.oid::regclass AS tbl FROM pg_trigger g JOIN pg_class c ON c.oid = g.tgrelid
           WHERE g.tgname = 'nodo_notify' AND NOT g.tgisinternal LOOP
    EXECUTE format('DROP TRIGGER nodo_notify ON %s', r.tbl);
  END LOOP;
END $$;
DROP FUNCTION IF EXISTS nodo_notify_change() CASCADE;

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
    -- sign-in people and their names (nodo-vg's list)
    'res_users',
    'res_partner',
    -- chunk 03, the chatter (agents/chunks/03-chatter/notes/message-list.md)
    'mail_message',
    'mail_followers',
    'mail_followers_mail_message_subtype_rel',
    'mail_message_reaction',
    'mail_message_res_partner_bookmarked_rel',
    'message_attachment_rel',
    'ir_attachment',
    -- P01, projects and their boards (agents/chunks/P01-boards/notes/project-board.md "Data")
    'project_task_type_rel',
    'project_project',
    'project_favorite_user_rel',
    'project_update',
    'project_milestone',
    -- P03, ratings (agents/chunks/P03-emails/notes/ratings.md): the card smiley, Last rating
    'rating_rating',
    -- P06, the editable project page: customers invited, team members, project tags
    'project_collaborator',
    'project_allowed_internal_users_rel',
    'project_project_project_tags_rel'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS app_notify ON %I', t);
    EXECUTE format('CREATE TRIGGER app_notify AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON %I '
                   'FOR EACH STATEMENT EXECUTE FUNCTION app_notify_change()', t);
  END LOOP;
END $$;

-- Empties the nodo database before the nightly import, in one statement sent to the server.
-- A single DROP OWNED over Odoo's ~9,000 objects needs more lock slots than one transaction may
-- hold, so the DO block drops views and tables itself, committing every 50, and DROP OWNED then
-- clears what's left (sequences, functions, types). pg_trgm comes back for Odoo's search indexes;
-- the nodo user may create it, and the import file leaves it out.
DO $reset$
DECLARE
  r record;
  n int := 0;
BEGIN
  FOR r IN SELECT 'VIEW' AS kind, viewname AS name FROM pg_views
             WHERE schemaname = 'public' AND viewowner = current_user
           UNION ALL
           SELECT 'TABLE', tablename FROM pg_tables
             WHERE schemaname = 'public' AND tableowner = current_user
  LOOP
    EXECUTE format('DROP %s IF EXISTS public.%I CASCADE', r.kind, r.name);
    n := n + 1;
    IF n % 50 = 0 THEN COMMIT; END IF;
  END LOOP;
END
$reset$;
DROP OWNED BY nodo;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

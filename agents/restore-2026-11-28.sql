-- One-off repair, approved by the user on 2026-11-28.
-- nodo-4's move_card (bug, fixed) renumbered 13 Odoo project tasks. This puts back the values
-- they had at demo setup, taken from the identical demo database on :8069 (odoo-db).
-- Touches only these 13 rows, and only sequence, write_uid and write_date.
BEGIN;
UPDATE project_task SET sequence = v.seq, write_uid = 1, write_date = v.wd::timestamp
FROM (VALUES
  (12,  5, '2026-11-28 00:45:07.559253'),
  (23, 40, '2026-11-28 00:45:07.559253'),
  (31, 10, '2026-11-28 00:45:07.559253'),
  (34, 10, '2026-11-28 00:45:07.559253'),
  (46, 10, '2026-11-28 00:45:07.559253'),
  (47, 10, '2026-11-28 00:45:07.559253'),
  (97, 10, '2026-11-28 00:45:07.559253'),
  (99, 10, '2026-11-28 00:45:07.559253'),
  (101, 10, '2026-11-28 00:45:07.559253'),
  (111, 10, '2026-11-28 00:45:09.898029'),
  (120, 10, '2026-11-28 00:45:09.898029'),
  (122, 10, '2026-11-28 00:45:09.898029'),
  (126, 10, '2026-11-28 00:45:09.898029')
) AS v(id, seq, wd)
WHERE project_task.id = v.id AND project_task.project_id IS NOT NULL;
COMMIT;

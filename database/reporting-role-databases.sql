BEGIN;
CREATE TABLE IF NOT EXISTS reporting_role_databases (
  role_id bigint NOT NULL REFERENCES reporting_roles(id) ON DELETE CASCADE,
  database_id text NOT NULL,
  PRIMARY KEY (role_id, database_id)
);
-- Preserve access for roles with existing report or branch assignments.
INSERT INTO reporting_role_databases (role_id, database_id)
SELECT role_id, database_id FROM reporting_role_reports
UNION
SELECT role_id, database_id FROM reporting_role_branches
ON CONFLICT DO NOTHING;
COMMIT;

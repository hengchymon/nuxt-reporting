BEGIN;
CREATE TABLE IF NOT EXISTS reporting_role_reports (
  role_id bigint NOT NULL REFERENCES reporting_roles(id) ON DELETE CASCADE,
  database_id text NOT NULL,
  report_key text NOT NULL REFERENCES reporting_reports(report_key),
  PRIMARY KEY (role_id, database_id, report_key)
);
CREATE TABLE IF NOT EXISTS reporting_role_branches (
  role_id bigint NOT NULL REFERENCES reporting_roles(id) ON DELETE CASCADE,
  database_id text NOT NULL,
  branch_code text NOT NULL,
  PRIMARY KEY (role_id, database_id, branch_code),
  FOREIGN KEY (database_id, branch_code) REFERENCES reporting_branches(database_id, branch_code)
);
COMMIT;

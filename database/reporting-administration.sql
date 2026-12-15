-- PostgreSQL: run in the reporting_auth database.
-- Stores assignments only. API authorization must be implemented separately.
BEGIN;

ALTER TABLE reporting_users
  ADD COLUMN IF NOT EXISTS is_admin boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS reporting_reports (
  report_key text PRIMARY KEY,
  display_name text NOT NULL,
  active boolean NOT NULL DEFAULT true
);

-- Branch codes can differ between configured SQL Server databases.
CREATE TABLE IF NOT EXISTS reporting_branches (
  database_id text NOT NULL,
  branch_code text NOT NULL,
  branch_name text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  PRIMARY KEY (database_id, branch_code)
);

CREATE TABLE IF NOT EXISTS reporting_user_reports (
  user_id bigint NOT NULL REFERENCES reporting_users(id) ON DELETE CASCADE,
  report_key text NOT NULL REFERENCES reporting_reports(report_key),
  database_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, report_key, database_id)
);

CREATE TABLE IF NOT EXISTS reporting_user_report_branches (
  user_id bigint NOT NULL,
  report_key text NOT NULL,
  database_id text NOT NULL,
  branch_code text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, report_key, database_id, branch_code),
  FOREIGN KEY (user_id, report_key, database_id)
    REFERENCES reporting_user_reports(user_id, report_key, database_id) ON DELETE CASCADE,
  FOREIGN KEY (database_id, branch_code)
    REFERENCES reporting_branches(database_id, branch_code)
);

COMMIT;

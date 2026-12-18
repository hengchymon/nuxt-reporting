CREATE TABLE IF NOT EXISTS reporting_filter_preferences (
  user_id bigint NOT NULL REFERENCES reporting_users(id) ON DELETE CASCADE,
  database_id text NOT NULL,
  report_key text NOT NULL REFERENCES reporting_reports(report_key) ON DELETE CASCADE,
  filters jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, database_id, report_key)
);

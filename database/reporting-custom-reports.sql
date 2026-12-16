CREATE TABLE IF NOT EXISTS reporting_custom_reports (
  report_key text NOT NULL REFERENCES reporting_reports(report_key),
  database_id text NOT NULL,
  procedure_name text NOT NULL,
  filters jsonb NOT NULL DEFAULT '[]'::jsonb,
  PRIMARY KEY (report_key, database_id)
);

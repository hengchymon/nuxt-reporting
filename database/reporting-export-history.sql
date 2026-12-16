CREATE TABLE IF NOT EXISTS reporting_export_history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  prepared_at timestamptz NOT NULL DEFAULT now(),
  user_id bigint NOT NULL,
  username text NOT NULL,
  report_key text NOT NULL,
  report_name text NOT NULL,
  database_id text NOT NULL,
  row_count bigint NOT NULL CHECK (row_count > 0),
  file_name text NOT NULL
);
CREATE INDEX IF NOT EXISTS reporting_export_history_prepared_idx ON reporting_export_history (prepared_at DESC, id DESC);

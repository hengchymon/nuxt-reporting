BEGIN;
CREATE TABLE IF NOT EXISTS reporting_audit_logs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  user_id bigint,
  username text,
  action text NOT NULL,
  resource text NOT NULL,
  target text,
  database_id text,
  http_status integer NOT NULL,
  outcome text NOT NULL,
  client_address text
);
CREATE INDEX IF NOT EXISTS reporting_audit_logs_occurred_idx ON reporting_audit_logs (occurred_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS reporting_audit_logs_action_occurred_idx ON reporting_audit_logs (action, occurred_at DESC);
COMMIT;

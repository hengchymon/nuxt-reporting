CREATE TABLE IF NOT EXISTS reporting_users (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (username = lower(username) AND length(username) BETWEEN 3 AND 64)
);

CREATE TABLE IF NOT EXISTS reporting_sessions (
  token_hash text PRIMARY KEY,
  user_id bigint NOT NULL REFERENCES reporting_users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS reporting_sessions_expires_at_idx ON reporting_sessions (expires_at);

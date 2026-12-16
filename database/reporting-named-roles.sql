BEGIN;
CREATE TABLE IF NOT EXISTS reporting_roles (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (length(trim(name)) BETWEEN 2 AND 80)
);
CREATE UNIQUE INDEX IF NOT EXISTS reporting_roles_name_ci ON reporting_roles (lower(trim(name)));
ALTER TABLE reporting_users ADD COLUMN IF NOT EXISTS role_id bigint REFERENCES reporting_roles(id) ON DELETE SET NULL;
COMMIT;

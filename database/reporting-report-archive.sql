ALTER TABLE reporting_reports ADD COLUMN IF NOT EXISTS removed_at timestamptz;
ALTER TABLE reporting_reports ADD COLUMN IF NOT EXISTS active_before_removal boolean;

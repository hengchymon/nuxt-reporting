-- PostgreSQL setup for a NEW reporting_auth database.
-- 1. Create the database separately with reporting-create-database.sql.
-- 2. Connect to reporting_auth, then execute this file.
-- 3. Create the first administrator using the project's user-management scripts.
-- Run only for initial setup: module seed updates existing report categories.
-- This script does not create a login user, passwords, roles, or branch assignments.

-- ===== reporting-auth.sql =====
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

-- ===== reporting-named-roles.sql =====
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

-- ===== reporting-administration.sql =====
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

-- ===== reporting-reports-seed.sql =====
-- Report names from the application catalog. Existing entries are preserved.
INSERT INTO reporting_reports (report_key, display_name) VALUES
  ('loan-outstanding', 'Loan Outstanding'),
  ('loan-disbursements', 'Loan Disbursements'),
  ('loan-collections', 'Loan Collection Detail'),
  ('loan-portfolio-at-risk', 'Portfolio at Risk'),
  ('credit-management', 'Credit Management'),
  ('account-statements', 'Account Statements'),
  ('deposit-balances', 'Deposit Balances'),
  ('fixed-deposit-maturities', 'Fixed Deposit Maturities'),
  ('dormant-accounts', 'Dormant Accounts'),
  ('transaction-summary', 'Transaction Summary'),
  ('transaction-detail', 'Transaction Detail'),
  ('cash-movements', 'Cash Movements'),
  ('transaction-reversals', 'Transaction Reversals'),
  ('trial-balance', 'Trial Balance'),
  ('general-ledger', 'General Ledger Detail'),
  ('balance-sheet', 'Balance Sheet'),
  ('income-statement', 'Income Statement'),
  ('balance-sheet-details', 'Balance Sheet Details'),
  ('income-statement-details', 'Income Statement Details'),
  ('general-journal', 'General Journal'),
  ('trial-balance-details', 'Trial Balance Details'),
  ('cash-flow', 'Cash Flow'),
  ('trial-balance-oce', 'Trial Balance Detail (O.C.E)'),
  ('trial-balance-up-to-date', 'Trial Balance Details (Up to Date)'),
  ('gl-balance', 'GL Balance'),
  ('customer-preview', 'Customer Data Preview'),
  ('customer-enquiry', 'Customer Enquiry'),
  ('active-customers', 'Active Client List'),
  ('customer-onboarding', 'Customer Onboarding'),
  ('collateral-outstanding', 'Collateral Outstanding'),
  ('collateral-valuation', 'Collateral Valuation'),
  ('collateral-releases', 'Collateral Releases'),
  ('collateral-insurance', 'Collateral Insurance Expiries'),
  ('fixed-asset-register', 'Fixed Asset Register'),
  ('fixed-asset-acquisitions', 'Asset Acquisitions'),
  ('fixed-asset-depreciation', 'Asset Depreciation'),
  ('fixed-asset-disposals', 'Asset Disposals'),
  ('staff-directory', 'Staff Directory'),
  ('payroll-summary', 'Payroll Summary'),
  ('staff-leave-balances', 'Leave Balances'),
  ('staff-contract-expiries', 'Contract Expiries')
ON CONFLICT (report_key) DO NOTHING;

-- ===== reporting-modules-seed.sql =====
BEGIN;
CREATE TABLE IF NOT EXISTS reporting_modules (
  module_key text PRIMARY KEY,
  display_name text NOT NULL,
  active boolean NOT NULL DEFAULT true
);
ALTER TABLE reporting_reports ADD COLUMN IF NOT EXISTS module_key text REFERENCES reporting_modules(module_key);
INSERT INTO reporting_modules (module_key, display_name) VALUES ('loans', 'Loans') ON CONFLICT (module_key) DO NOTHING;
UPDATE reporting_reports SET module_key = 'loans' WHERE report_key = 'loan-outstanding' AND module_key IS DISTINCT FROM 'loans';
UPDATE reporting_reports SET module_key = 'loans' WHERE report_key = 'loan-disbursements' AND module_key IS DISTINCT FROM 'loans';
UPDATE reporting_reports SET module_key = 'loans' WHERE report_key = 'loan-collections' AND module_key IS DISTINCT FROM 'loans';
UPDATE reporting_reports SET module_key = 'loans' WHERE report_key = 'loan-portfolio-at-risk' AND module_key IS DISTINCT FROM 'loans';
UPDATE reporting_reports SET module_key = 'loans' WHERE report_key = 'credit-management' AND module_key IS DISTINCT FROM 'loans';
INSERT INTO reporting_modules (module_key, display_name) VALUES ('accounts', 'Accounts and deposits') ON CONFLICT (module_key) DO NOTHING;
UPDATE reporting_reports SET module_key = 'accounts' WHERE report_key = 'account-statements' AND module_key IS DISTINCT FROM 'accounts';
UPDATE reporting_reports SET module_key = 'accounts' WHERE report_key = 'deposit-balances' AND module_key IS DISTINCT FROM 'accounts';
UPDATE reporting_reports SET module_key = 'accounts' WHERE report_key = 'fixed-deposit-maturities' AND module_key IS DISTINCT FROM 'accounts';
UPDATE reporting_reports SET module_key = 'accounts' WHERE report_key = 'dormant-accounts' AND module_key IS DISTINCT FROM 'accounts';
INSERT INTO reporting_modules (module_key, display_name) VALUES ('transactions', 'Transactions') ON CONFLICT (module_key) DO NOTHING;
UPDATE reporting_reports SET module_key = 'transactions' WHERE report_key = 'transaction-summary' AND module_key IS DISTINCT FROM 'transactions';
UPDATE reporting_reports SET module_key = 'transactions' WHERE report_key = 'transaction-detail' AND module_key IS DISTINCT FROM 'transactions';
UPDATE reporting_reports SET module_key = 'transactions' WHERE report_key = 'cash-movements' AND module_key IS DISTINCT FROM 'transactions';
UPDATE reporting_reports SET module_key = 'transactions' WHERE report_key = 'transaction-reversals' AND module_key IS DISTINCT FROM 'transactions';
INSERT INTO reporting_modules (module_key, display_name) VALUES ('finance', 'Accounting and finance') ON CONFLICT (module_key) DO NOTHING;
UPDATE reporting_reports SET module_key = 'finance' WHERE report_key = 'trial-balance' AND module_key IS DISTINCT FROM 'finance';
UPDATE reporting_reports SET module_key = 'finance' WHERE report_key = 'general-ledger' AND module_key IS DISTINCT FROM 'finance';
UPDATE reporting_reports SET module_key = 'finance' WHERE report_key = 'balance-sheet' AND module_key IS DISTINCT FROM 'finance';
UPDATE reporting_reports SET module_key = 'finance' WHERE report_key = 'income-statement' AND module_key IS DISTINCT FROM 'finance';
UPDATE reporting_reports SET module_key = 'finance' WHERE report_key = 'balance-sheet-details' AND module_key IS DISTINCT FROM 'finance';
UPDATE reporting_reports SET module_key = 'finance' WHERE report_key = 'income-statement-details' AND module_key IS DISTINCT FROM 'finance';
UPDATE reporting_reports SET module_key = 'finance' WHERE report_key = 'general-journal' AND module_key IS DISTINCT FROM 'finance';
UPDATE reporting_reports SET module_key = 'finance' WHERE report_key = 'trial-balance-details' AND module_key IS DISTINCT FROM 'finance';
UPDATE reporting_reports SET module_key = 'finance' WHERE report_key = 'cash-flow' AND module_key IS DISTINCT FROM 'finance';
UPDATE reporting_reports SET module_key = 'finance' WHERE report_key = 'trial-balance-oce' AND module_key IS DISTINCT FROM 'finance';
UPDATE reporting_reports SET module_key = 'finance' WHERE report_key = 'trial-balance-up-to-date' AND module_key IS DISTINCT FROM 'finance';
UPDATE reporting_reports SET module_key = 'finance' WHERE report_key = 'gl-balance' AND module_key IS DISTINCT FROM 'finance';
INSERT INTO reporting_modules (module_key, display_name) VALUES ('customers', 'Customers') ON CONFLICT (module_key) DO NOTHING;
UPDATE reporting_reports SET module_key = 'customers' WHERE report_key = 'customer-preview' AND module_key IS DISTINCT FROM 'customers';
UPDATE reporting_reports SET module_key = 'customers' WHERE report_key = 'customer-enquiry' AND module_key IS DISTINCT FROM 'customers';
UPDATE reporting_reports SET module_key = 'customers' WHERE report_key = 'active-customers' AND module_key IS DISTINCT FROM 'customers';
UPDATE reporting_reports SET module_key = 'customers' WHERE report_key = 'customer-onboarding' AND module_key IS DISTINCT FROM 'customers';
INSERT INTO reporting_modules (module_key, display_name) VALUES ('collateral', 'Collateral') ON CONFLICT (module_key) DO NOTHING;
UPDATE reporting_reports SET module_key = 'collateral' WHERE report_key = 'collateral-outstanding' AND module_key IS DISTINCT FROM 'collateral';
UPDATE reporting_reports SET module_key = 'collateral' WHERE report_key = 'collateral-valuation' AND module_key IS DISTINCT FROM 'collateral';
UPDATE reporting_reports SET module_key = 'collateral' WHERE report_key = 'collateral-releases' AND module_key IS DISTINCT FROM 'collateral';
UPDATE reporting_reports SET module_key = 'collateral' WHERE report_key = 'collateral-insurance' AND module_key IS DISTINCT FROM 'collateral';
INSERT INTO reporting_modules (module_key, display_name) VALUES ('assets', 'Fixed assets') ON CONFLICT (module_key) DO NOTHING;
UPDATE reporting_reports SET module_key = 'assets' WHERE report_key = 'fixed-asset-register' AND module_key IS DISTINCT FROM 'assets';
UPDATE reporting_reports SET module_key = 'assets' WHERE report_key = 'fixed-asset-acquisitions' AND module_key IS DISTINCT FROM 'assets';
UPDATE reporting_reports SET module_key = 'assets' WHERE report_key = 'fixed-asset-depreciation' AND module_key IS DISTINCT FROM 'assets';
UPDATE reporting_reports SET module_key = 'assets' WHERE report_key = 'fixed-asset-disposals' AND module_key IS DISTINCT FROM 'assets';
INSERT INTO reporting_modules (module_key, display_name) VALUES ('payroll', 'HR and payroll') ON CONFLICT (module_key) DO NOTHING;
UPDATE reporting_reports SET module_key = 'payroll' WHERE report_key = 'staff-directory' AND module_key IS DISTINCT FROM 'payroll';
UPDATE reporting_reports SET module_key = 'payroll' WHERE report_key = 'payroll-summary' AND module_key IS DISTINCT FROM 'payroll';
UPDATE reporting_reports SET module_key = 'payroll' WHERE report_key = 'staff-leave-balances' AND module_key IS DISTINCT FROM 'payroll';
UPDATE reporting_reports SET module_key = 'payroll' WHERE report_key = 'staff-contract-expiries' AND module_key IS DISTINCT FROM 'payroll';
COMMIT;

-- ===== reporting-role-access.sql =====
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

-- ===== reporting-role-databases.sql =====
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

-- ===== reporting-catalog.sql =====
BEGIN;
ALTER TABLE reporting_reports ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '';
UPDATE reporting_reports SET description = 'Outstanding principal by loan, branch, and product.' WHERE report_key = 'loan-outstanding' AND description = '';
UPDATE reporting_reports SET description = 'Loans disbursed during the selected period.' WHERE report_key = 'loan-disbursements' AND description = '';
UPDATE reporting_reports SET description = 'Repayments by date, loan, and branch.' WHERE report_key = 'loan-collections' AND description = '';
UPDATE reporting_reports SET description = 'Overdue balances by aging band.' WHERE report_key = 'loan-portfolio-at-risk' AND description = '';
UPDATE reporting_reports SET description = 'Credit portfolio and activity by branch and period.' WHERE report_key = 'credit-management' AND description = '';
UPDATE reporting_reports SET description = 'Opening balance, activity, and closing balance for an account.' WHERE report_key = 'account-statements' AND description = '';
UPDATE reporting_reports SET description = 'Deposit balances by branch, product, and currency.' WHERE report_key = 'deposit-balances' AND description = '';
UPDATE reporting_reports SET description = 'Fixed deposits due to mature during the selected period.' WHERE report_key = 'fixed-deposit-maturities' AND description = '';
UPDATE reporting_reports SET description = 'Accounts marked dormant, with their last activity date.' WHERE report_key = 'dormant-accounts' AND description = '';
UPDATE reporting_reports SET description = 'Transaction counts and amounts by date and branch.' WHERE report_key = 'transaction-summary' AND description = '';
UPDATE reporting_reports SET description = 'Posted transactions for the selected filters.' WHERE report_key = 'transaction-detail' AND description = '';
UPDATE reporting_reports SET description = 'Cash receipts and payments by branch.' WHERE report_key = 'cash-movements' AND description = '';
UPDATE reporting_reports SET description = 'Reversals with their original transaction references.' WHERE report_key = 'transaction-reversals' AND description = '';
UPDATE reporting_reports SET description = 'Debit and credit balances by general ledger account.' WHERE report_key = 'trial-balance' AND description = '';
UPDATE reporting_reports SET description = 'Journal postings for the selected ledger accounts.' WHERE report_key = 'general-ledger' AND description = '';
UPDATE reporting_reports SET description = 'Assets, liabilities, and equity as of a reporting date.' WHERE report_key = 'balance-sheet' AND description = '';
UPDATE reporting_reports SET description = 'Income and expenses for the selected reporting period.' WHERE report_key = 'income-statement' AND description = '';
UPDATE reporting_reports SET description = 'Detailed balance sheet accounts and balances.' WHERE report_key = 'balance-sheet-details' AND description = '';
UPDATE reporting_reports SET description = 'Detailed income and expense accounts.' WHERE report_key = 'income-statement-details' AND description = '';
UPDATE reporting_reports SET description = 'Journal entries for the selected reporting period.' WHERE report_key = 'general-journal' AND description = '';
UPDATE reporting_reports SET description = 'Detailed debit and credit balances by account.' WHERE report_key = 'trial-balance-details' AND description = '';
UPDATE reporting_reports SET description = 'Cash flow for the selected reporting period.' WHERE report_key = 'cash-flow' AND description = '';
UPDATE reporting_reports SET description = 'Trial balance detail in the existing O.C.E report format.' WHERE report_key = 'trial-balance-oce' AND description = '';
UPDATE reporting_reports SET description = 'The existing up-to-date trial balance detail report.' WHERE report_key = 'trial-balance-up-to-date' AND description = '';
UPDATE reporting_reports SET description = 'General ledger balances.' WHERE report_key = 'gl-balance' AND description = '';
UPDATE reporting_reports SET description = 'Preview up to 10 rows from the current customer query.' WHERE report_key = 'customer-preview' AND description = '';
UPDATE reporting_reports SET description = 'Search customer details and view matching loan and account rows.' WHERE report_key = 'customer-enquiry' AND description = '';
UPDATE reporting_reports SET description = 'Customers with active accounts or loans.' WHERE report_key = 'active-customers' AND description = '';
UPDATE reporting_reports SET description = 'New customers by onboarding date and branch.' WHERE report_key = 'customer-onboarding' AND description = '';
UPDATE reporting_reports SET description = 'Collateral currently pledged against loans.' WHERE report_key = 'collateral-outstanding' AND description = '';
UPDATE reporting_reports SET description = 'Recorded values and valuation dates for pledged assets.' WHERE report_key = 'collateral-valuation' AND description = '';
UPDATE reporting_reports SET description = 'Collateral released during the selected period.' WHERE report_key = 'collateral-releases' AND description = '';
UPDATE reporting_reports SET description = 'Insurance policies for pledged assets approaching expiry.' WHERE report_key = 'collateral-insurance' AND description = '';
UPDATE reporting_reports SET description = 'Asset inventory by location, class, and status.' WHERE report_key = 'fixed-asset-register' AND description = '';
UPDATE reporting_reports SET description = 'Assets placed in service during the selected period.' WHERE report_key = 'fixed-asset-acquisitions' AND description = '';
UPDATE reporting_reports SET description = 'Period depreciation, accumulated depreciation, and book value.' WHERE report_key = 'fixed-asset-depreciation' AND description = '';
UPDATE reporting_reports SET description = 'Assets sold, retired, or written off during the period.' WHERE report_key = 'fixed-asset-disposals' AND description = '';
UPDATE reporting_reports SET description = 'Staff assignments by branch and department.' WHERE report_key = 'staff-directory' AND description = '';
UPDATE reporting_reports SET description = 'Earnings and deductions by payroll period.' WHERE report_key = 'payroll-summary' AND description = '';
UPDATE reporting_reports SET description = 'Leave earned, taken, and remaining by type.' WHERE report_key = 'staff-leave-balances' AND description = '';
UPDATE reporting_reports SET description = 'Employment contracts approaching their end date.' WHERE report_key = 'staff-contract-expiries' AND description = '';
COMMIT;

-- ===== reporting-custom-reports.sql =====
CREATE TABLE IF NOT EXISTS reporting_custom_reports (
  report_key text NOT NULL REFERENCES reporting_reports(report_key),
  database_id text NOT NULL,
  procedure_name text NOT NULL,
  filters jsonb NOT NULL DEFAULT '[]'::jsonb,
  PRIMARY KEY (report_key, database_id)
);

-- ===== reporting-report-archive.sql =====
ALTER TABLE reporting_reports ADD COLUMN IF NOT EXISTS removed_at timestamptz;
ALTER TABLE reporting_reports ADD COLUMN IF NOT EXISTS active_before_removal boolean;

-- ===== reporting-audit-logs.sql =====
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

-- ===== reporting-export-history.sql =====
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
CREATE TABLE IF NOT EXISTS reporting_filter_preferences (
  user_id bigint NOT NULL REFERENCES reporting_users(id) ON DELETE CASCADE,
  database_id text NOT NULL,
  report_key text NOT NULL REFERENCES reporting_reports(report_key) ON DELETE CASCADE,
  filters jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, database_id, report_key)
);


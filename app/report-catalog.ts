export type ReportEntry = {
  id: string
  name: string
  description: string
  preview?: boolean
  path?: string
  localOnly?: boolean
}

export type ReportCategory = {
  id: string
  name: string
  reports: ReportEntry[]
}

export const reportCategories: ReportCategory[] = [
  {
    id: 'loans',
    name: 'Loans',
    reports: [
      { id: 'loan-outstanding', name: 'Loan Outstanding', description: 'Outstanding principal by loan, branch, and product.', path: '/loan-outstanding', localOnly: true },
      { id: 'loan-disbursements', name: 'Loan Disbursements', description: 'Loans disbursed during the selected period.', path: '/loan-disbursements', localOnly: true },
      { id: 'loan-collections', name: 'Loan Collection Detail', description: 'Repayments by date, loan, and branch.' },
      { id: 'loan-portfolio-at-risk', name: 'Portfolio at Risk', description: 'Overdue balances by aging band.'},
      { id: 'credit-management', name: 'Credit Management', description: 'Credit portfolio and activity by branch and period.', path: '/credit-management', localOnly: true }

    ]
  },
  {
    id: 'accounts',
    name: 'Accounts and deposits',
    reports: [
      { id: 'account-statements', name: 'Account Statements', description: 'Opening balance, activity, and closing balance for an account.', path: '/account-statement', localOnly: true  },
      { id: 'deposit-balances', name: 'Deposit Balances', description: 'Deposit balances by branch, product, and currency.' },
      { id: 'fixed-deposit-maturities', name: 'Fixed Deposit Maturities', description: 'Fixed deposits due to mature during the selected period.' },
      { id: 'dormant-accounts', name: 'Dormant Accounts', description: 'Accounts marked dormant, with their last activity date.' }
    ]
  },
  {
    id: 'transactions',
    name: 'Transactions',
    reports: [
      { id: 'transaction-summary', name: 'Transaction Summary', description: 'Transaction counts and amounts by date and branch.' },
      { id: 'transaction-detail', name: 'Transaction Detail', description: 'Posted transactions for the selected filters.' },
      { id: 'cash-movements', name: 'Cash Movements', description: 'Cash receipts and payments by branch.' },
      { id: 'transaction-reversals', name: 'Transaction Reversals', description: 'Reversals with their original transaction references.' }
    ]
  },
  {
    id: 'finance',
    name: 'Accounting and finance',
    reports: [
      { id: 'trial-balance', name: 'Trial Balance', description: 'Debit and credit balances by general ledger account.' },
      { id: 'general-ledger', name: 'General Ledger Detail', description: 'Journal postings for the selected ledger accounts.' },
      { id: 'balance-sheet', name: 'Balance Sheet', description: 'Assets, liabilities, and equity as of a reporting date.' },
      { id: 'income-statement', name: 'Income Statement', description: 'Income and expenses for the selected reporting period.' },
      { id: 'balance-sheet-details', name: 'Balance Sheet Details', description: 'Detailed balance sheet accounts and balances.', path: '/balance-sheet-details', localOnly: true },
      { id: 'income-statement-details', name: 'Income Statement Details', description: 'Detailed income and expense accounts.' },
      { id: 'general-journal', name: 'General Journal', description: 'Journal entries for the selected reporting period.' },
      { id: 'trial-balance-details', name: 'Trial Balance Details', description: 'Detailed debit and credit balances by account.' },
      { id: 'cash-flow', name: 'Cash Flow', description: 'Cash flow for the selected reporting period.' },
      { id: 'trial-balance-oce', name: 'Trial Balance Detail (O.C.E)', description: 'Trial balance detail in the existing O.C.E report format.' },
      { id: 'trial-balance-up-to-date', name: 'Trial Balance Details (Up to Date)', description: 'The existing up-to-date trial balance detail report.' },
      { id: 'gl-balance', name: 'GL Balance', description: 'General ledger balances.' }
    ]
  },
  {
    id: 'customers',
    name: 'Customers',
    reports: [
      { id: 'customer-preview', name: 'Customer Data Preview', description: 'Preview up to 10 rows from the current customer query.', preview: true, path: '/customer-preview' },
      { id: 'customer-enquiry', name: 'Customer Enquiry', description: 'Search customer details and view matching loan and account rows.', path: '/customer-enquiry', localOnly: true },
      { id: 'active-customers', name: 'Active Client List', description: 'Customers with active accounts or loans.' },
      { id: 'customer-onboarding', name: 'Customer Onboarding', description: 'New customers by onboarding date and branch.' }
    ]
  },
  {
    id: 'collateral',
    name: 'Collateral',
    reports: [
      { id: 'collateral-outstanding', name: 'Collateral Outstanding', description: 'Collateral currently pledged against loans.' },
      { id: 'collateral-valuation', name: 'Collateral Valuation', description: 'Recorded values and valuation dates for pledged assets.' },
      { id: 'collateral-releases', name: 'Collateral Releases', description: 'Collateral released during the selected period.' },
      { id: 'collateral-insurance', name: 'Collateral Insurance Expiries', description: 'Insurance policies for pledged assets approaching expiry.' }
    ]
  },
  {
    id: 'assets',
    name: 'Fixed assets',
    reports: [
      { id: 'fixed-asset-register', name: 'Fixed Asset Register', description: 'Asset inventory by location, class, and status.' },
      { id: 'fixed-asset-acquisitions', name: 'Asset Acquisitions', description: 'Assets placed in service during the selected period.' },
      { id: 'fixed-asset-depreciation', name: 'Asset Depreciation', description: 'Period depreciation, accumulated depreciation, and book value.' },
      { id: 'fixed-asset-disposals', name: 'Asset Disposals', description: 'Assets sold, retired, or written off during the period.' }
    ]
  },
  {
    id: 'payroll',
    name: 'HR and payroll',
    reports: [
      { id: 'staff-directory', name: 'Staff Directory', description: 'Staff assignments by branch and department.' },
      { id: 'payroll-summary', name: 'Payroll Summary', description: 'Earnings and deductions by payroll period.' },
      { id: 'staff-leave-balances', name: 'Leave Balances', description: 'Leave earned, taken, and remaining by type.' },
      { id: 'staff-contract-expiries', name: 'Contract Expiries', description: 'Employment contracts approaching their end date.' }
    ]
  }
]

export const administrationItems: { name: string; description: string }[] = [
  { name: 'Create User', description: 'Create and view reporting users.' },
  { name: 'Roles', description: 'Create and view named roles.' },
  { name: 'Report access / roles', description: 'Assign named roles to reporting users.' },
  { name: 'Active logins', description: 'Review users with active sessions.' },
  { name: 'Results font size', description: 'Adjust report result text size.' },
  { name: 'Export history', description: 'Review export jobs and their status.' },
  { name: 'Audit logs', description: 'Review report access and export activity.' },
  { name: 'Report catalog management', description: 'Maintain report names, categories, and availability.' }
]

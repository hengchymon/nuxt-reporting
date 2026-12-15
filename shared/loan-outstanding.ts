export const enquiryFilters = [
  { key: 'branchCode', label: 'Branch code', parameter: 'pBranchCode', maxLength: 10 },
  { key: 'post', label: 'Post', parameter: 'pPost', maxLength: 3 },
  { key: 'dateTo', label: 'Date to', parameter: 'pDateTo', maxLength: 10 },
  { key: 'currencyCode', label: 'Currency code', parameter: 'pCurrencyCode', maxLength: 3 },
  { key: 'officer', label: 'Officer', parameter: 'pOfficer', maxLength: 15 },
  { key: 'category', label: 'Category', parameter: 'pCategory', maxLength: 10 },
  { key: 'LoanType', label: 'Loan Type', parameter: 'pLoanType', maxLength: 3 }
] as const

export const enquiryColumns = [
    { key: 'No', label: 'No', primary: true },
    { key: 'Loan ID', label: 'Loan ID', primary: true },
    { key: 'Loan Cycle', label: 'Loan Cycle', primary: true },
    { key: 'Client Name', label: 'Client Name', primary: true },
    { key: 'Installment_TYPE', label: 'Installment Type', primary: true  },
    { key: 'AccountID', label: 'Account ID', primary: true  },
    { key: 'Disburse', label: 'Disburse', primary: false },
    { key: 'Location', label: 'Location', primary: false },
    { key: 'Category', label: 'Category', primary: false },
    { key: 'Loan Rate', label: 'Loan Rate', primary: false },
    { key: 'Prn.Disb', label: 'Principal Disbursed', primary: false },
    { key: 'Int.Charge', label: 'Interest Charged', primary: false },
    { key: 'Prn OS', label: 'Principal Outstanding', primary: false },
    { key: 'Int OS', label: 'Interest Outstanding', primary: false },
    { key: 'Total OS', label: 'Total Outstanding', primary: false }
] as const

export type EnquiryRow = Record<string, string | number | null>
export type EnquiryResult = { rows: EnquiryRow[]; truncated: boolean }

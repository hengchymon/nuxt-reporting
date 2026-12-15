export const enquiryFilters = [
  { key: 'branchCode', label: 'Branch code', parameter: 'pBranchCode', maxLength: 10 },
  { key: 'post', label: 'Post (optional)', parameter: 'pPost', maxLength: 6 },
  { key: 'dateFrom', label: 'Date from', parameter: 'pDateFrom', maxLength: 10 },
  { key: 'dateTo', label: 'Date to', parameter: 'pDateTo', maxLength: 10 },
  { key: 'currencyCode', label: 'Currency code', parameter: 'pCurrencyCode', maxLength: 3 },
  { key: 'officer', label: 'Officer (optional)', parameter: 'pOfficer', maxLength: 10 },
  { key: 'category', label: 'Category (optional)', parameter: 'pCategory', maxLength: 10 }
] as const
export type EnquiryRow = Record<string, string | number | null>
export type EnquiryResult = { rows: EnquiryRow[]; columns: string[]; truncated: boolean }

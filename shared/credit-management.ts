export const enquiryFilters = [
  { key: 'branchCode', label: 'Branch code', parameter: 'pBranchCode', maxLength: 6 },
  { key: 'post', label: 'Post (optional)', parameter: 'pPost', maxLength: 2 },
  { key: 'dateFrom', label: 'Date from', parameter: 'pDateFrm', maxLength: 10 },
  { key: 'dateTo', label: 'Date to', parameter: 'pDateTo', maxLength: 10 },
  { key: 'currencyCode', label: 'Currency code', parameter: 'pCurrencyCode', maxLength: 3 }
] as const

export type EnquiryRow = Record<string, string | number | null>
export type EnquiryResult = { rows: EnquiryRow[]; columns: string[]; truncated: boolean }

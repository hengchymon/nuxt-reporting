import sql from 'mssql'
import { enquiryColumns, enquiryFilters, type EnquiryResult, type EnquiryRow } from '#shared/loan-outstanding'
import { getReportingPool } from '../../utils/database'
import { scopedLoanOutstanding } from '../../utils/loan-outstanding-scoped'

const loopbackHost = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i
// Set to a positive number to limit results, or null for unlimited results.
const rowLimit: number | null = null
type BoundFilter = (typeof enquiryFilters)[number] & { value: string }

function badFilter(label: string, detail: string): never {
  throw createError({ statusCode: 400, statusMessage: `${label}: ${detail}` })
}

function sqlDateTo(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  const date = new Date(`${value}T00:00:00.000Z`)
  if (!match || value < '1753-01-01' || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    badFilter('Date to', 'Enter a valid date.')
  }
  return value
}

function reportCell(value: unknown): string | number | null {
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  return typeof value === 'string' || typeof value === 'number' ? value : null
}

export default defineEventHandler(async (event): Promise<EnquiryResult> => {
  setResponseHeader(event, 'Cache-Control', 'no-store')

  if (!import.meta.dev || !loopbackHost.test(getRequestHost(event))) {
    throw createError({ statusCode: 403, statusMessage: 'Local development access required.' })
  }

  const contentType = getRequestHeader(event, 'content-type')?.split(';')[0]?.trim().toLowerCase()
  if (contentType !== 'application/json') {
    throw createError({ statusCode: 415, statusMessage: 'Expected a JSON request.' })
  }

  const body = await readBody<unknown>(event)
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw createError({ statusCode: 400, statusMessage: 'Expected a report filter object.' })
  }

  const fields = body as Record<string, unknown>
  // Validate supplied filters before binding them to the stored procedure.
  const filters = enquiryFilters.flatMap<BoundFilter>((field) => {
    const raw = fields[field.key]
    if (raw === undefined || raw === null) return []
    if (typeof raw !== 'string') badFilter(field.label, 'Enter a text value.')

    const value = raw.trim()
    if (!value) return []
    if (field.key === 'dateTo') return [{ ...field, value: sqlDateTo(value) }]
    if (value.length > field.maxLength) badFilter(field.label, `Use at most ${field.maxLength} characters.`)
    if (/[%_\[\]]/.test(value) && !(field.key === 'currencyCode' && value === '%')) badFilter(field.label, 'Wildcards are not supported.')
    return [{ ...field, value }]
  })
  for (const required of ['branchCode', 'dateTo', 'currencyCode'] as const) {
    if (!filters.some(field => field.key === required)) {
      const label = enquiryFilters.find(field => field.key === required)?.label ?? required
      badFilter(label, 'This filter is required.')
    }
  }
  try {
    const pool = await getReportingPool(getRequestHeader(event, 'x-report-database'))
    const request = pool.request()
    const scopedDefinition = event.context.loanOutstandingDefinition as string | undefined
    const fieldsToBind = scopedDefinition ? enquiryFilters : filters
    // The procedure requires @pPost even when no post filter is selected.
    if (!scopedDefinition && !filters.some(field => field.key === 'post')) request.input('pPost', sql.NVarChar(3), '')
    for (const field of fieldsToBind) {
      const value = filters.find(item => item.key === field.key)?.value ?? ''
      if (field.key === 'dateTo') {
        request.input(field.parameter, sql.DateTime, new Date(`${value}T00:00:00.000Z`))
      } else {
        request.input(field.parameter, sql.NVarChar(field.maxLength), value)
      }
    }

    if (scopedDefinition) {
      // Only return the final reviewed report result set. The encrypted helper
      // must not be able to expose additional result sets through streaming.
      const result = await request.query(scopedLoanOutstanding(scopedDefinition))
      const sets = result.recordsets as sql.IRecordSet<Record<string, unknown>>[]
      const report = sets[sets.length - 1]
      if (!report || !['Loan ID', 'Client Name', 'AccountID', 'Prn OS'].every(key => Object.hasOwn(report.columns ?? {}, key))) throw new Error('Loan report result set missing')
      const output = rowLimit === null ? report : report.slice(0, rowLimit)
      return { rows: output.map(row => Object.fromEntries(enquiryColumns.map(({ key }) => [key, reportCell(row[key])]))), truncated: rowLimit !== null && report.length > rowLimit }
    }

    const stream = request.toReadableStream()
    const completion = request.execute('dbo.fi_ld_rpt_loan_outstanding').catch((error: Error) => {
      stream.destroy(error)
    })
    const rows: EnquiryRow[] = []
    let truncated = false

    try {
      for await (const row of stream as AsyncIterable<Record<string, unknown>>) {
        if (rowLimit !== null && rows.length === rowLimit) {
          truncated = true
          request.cancel()
          break
        }
        rows.push(Object.fromEntries(enquiryColumns.map(({ key }) => [key, reportCell(row[key])])))
      }
    } finally {
      await completion
    }

    return { rows, truncated }
  } catch (error) {
    const sqlError = error as { code?: string; number?: number }
    console.error('Loan outstanding failed', { code: sqlError?.code, number: sqlError?.number })
    throw createError({ statusCode: 503, statusMessage: 'Loan outstanding is temporarily unavailable.' })
  }
})

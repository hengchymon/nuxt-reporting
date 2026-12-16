import sql from 'mssql'
import { getReportingPool } from '../../utils/database'

const loopbackHost = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i
function validDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '1753-01-01') return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  if (!import.meta.dev || !loopbackHost.test(getRequestHost(event))) throw createError({ statusCode: 403, statusMessage: 'Local development access required.' })
  if (getRequestHeader(event, 'content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') throw createError({ statusCode: 415, statusMessage: 'Expected JSON.' })
  const body = await readBody<unknown>(event)
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw createError({ statusCode: 400, statusMessage: 'Expected a filter object.' })
  const fields = body as Record<string, unknown>
  const textFilter = (key: string, max: number, optional = false) => {
    const raw = fields[key]
    if ((raw === undefined || raw === null || raw === '') && optional) return ''
    if (typeof raw !== 'string' || !raw.trim() || raw.trim().length > max || (/[%_\[\]]/.test(raw) && !(key === 'currencyCode' && raw.trim() === '%'))) throw createError({ statusCode: 400, statusMessage: `Invalid ${key}.` })
    return raw.trim()
  }
  const branch = textFilter('branchCode', 10)
  const post = textFilter('post', 6, true)
  const currency = textFilter('currencyCode', 3)
  const officer = textFilter('officer', 10, true)
  const category = textFilter('category', 10, true)
  const { dateFrom, dateTo } = fields
  if (!validDate(dateFrom) || !validDate(dateTo) || dateFrom > dateTo) throw createError({ statusCode: 400, statusMessage: 'Enter a valid date range.' })
  const databaseId = getRequestHeader(event, 'x-report-database')
  if (!databaseId) throw createError({ statusCode: 400, statusMessage: 'Select a database.' })
  try {
    const pool = await getReportingPool(databaseId)
    const result = await pool.request()
      .input('pBranchCode', sql.NVarChar(10), branch)
      .input('pPost', sql.NVarChar(6), post)
      .input('pDateFrom', sql.DateTime, new Date(`${dateFrom}T00:00:00.000Z`))
      .input('pDateTo', sql.DateTime, new Date(`${dateTo}T00:00:00.000Z`))
      .input('pCurrencyCode', sql.NVarChar(3), currency)
      .input('pOfficer', sql.NVarChar(10), officer)
      .input('pCategory', sql.NVarChar(10), category)
      .execute('dbo.fi_ld_rpt_disbursement')
    const sets = result.recordsets as sql.IRecordSet<Record<string, unknown>>[]
    const report = [...sets].reverse().find(set => Object.keys(set.columns ?? {}).some(key => key.toLowerCase() === 'ldid'))
    if (!report) throw new Error('Disbursement result set missing')
    if (event.context.allowedReportBranches) {
      const allowed = new Set<string>(event.context.allowedReportBranches)
      for (const row of report) {
        const code = String(row.BranchCode ?? '').trim()
        if (code && code !== 'BranchCode' && !allowed.has(code)) throw createError({ statusCode: 403, statusMessage: 'The report returned an unassigned branch.' })
      }
    }
    // The legacy cashout subquery filters by customer/date rather than branch.
    // Omit it for branch-restricted users until the SQL is branch-scoped.
    const columns = Object.keys(report.columns).filter(key => !event.context.allowedReportBranches || key.toLowerCase() !== 'cashout')
    const rows = report.map(row => Object.fromEntries(columns.map(key => {
      const value = row[key]
      return [key, value instanceof Date ? value.toISOString() : typeof value === 'string' || typeof value === 'number' ? value : null]
    })))
    return { columns, rows, truncated: false }
  } catch (error) {
    if ((error as { statusCode?: number }).statusCode === 403) throw error
    const e = error as { code?: string; number?: number }
    console.error('Loan disbursements failed', { code: e?.code, number: e?.number })
    throw createError({ statusCode: 503, statusMessage: e?.code === 'ETIMEOUT' ? 'The report timed out. Try a narrower date range or branch.' : 'Loan Disbursements failed. Check the server log for the error code.' })
  }
})

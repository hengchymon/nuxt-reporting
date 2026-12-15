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
  const branch = textFilter('branchCode', 6)
  const post = textFilter('post', 2, true)
  const currency = textFilter('currencyCode', 3)
  const { dateFrom, dateTo } = fields
  if (!validDate(dateFrom) || !validDate(dateTo) || dateFrom > dateTo) throw createError({ statusCode: 400, statusMessage: 'Enter a valid date range.' })
  try {
    const pool = await getReportingPool(getRequestHeader(event, 'x-report-database'))
    // The legacy procedure adds its Total column only if a branch matches.
    // Reject unmatched branches before calling it to avoid SQL error 207.
    const branchMatch = await pool.request()
      .input('branch', sql.NVarChar(6), branch)
      .query("SELECT TOP (1) 1 AS matched FROM dbo.sysBranches WHERE @branch = N'ALL' OR BranchCode LIKE @branch + N'%'")
    if (!branchMatch.recordset.length) {
      throw createError({ statusCode: 400, statusMessage: 'No branch matches this code in the selected database.' })
    }
    const result = await pool.request()
      .input('pBranchCode', sql.NVarChar(6), branch)
      .input('pPost', sql.NVarChar(2), post)
      .input('pDateFrm', sql.DateTime, new Date(`${dateFrom}T00:00:00.000Z`))
      .input('pDateTo', sql.DateTime, new Date(`${dateTo}T00:00:00.000Z`))
      .input('pCurrencyCode', sql.NVarChar(3), currency)
      .execute('dbo.fi_ld_rpt_creditmanagement')
    // Branch names are dynamic; use the procedure's final RowName result set.
    const sets = result.recordsets as sql.IRecordSet<Record<string, unknown>>[]
    const report = [...sets].reverse().find(set => Object.keys(set.columns ?? {}).some(key => key.toLowerCase() === 'rowname'))
    if (!report) {
      console.error('Credit management returned no expected RowName result set')
      throw new Error('Credit management result set missing')
    }
    const columns = Object.keys(report.columns)
    const rows = report.map(row => Object.fromEntries(columns.map(key => {
      const value = row[key]
      return [key, value instanceof Date ? value.toISOString() : typeof value === 'string' || typeof value === 'number' ? value : null]
    })))
    return { columns, rows, truncated: false }
  } catch (error) {
    if ((error as { statusCode?: number })?.statusCode === 400) throw error
    const sqlError = error as { code?: string; number?: number; originalError?: { info?: { number?: number } } }
    const code = typeof sqlError?.code === 'string' ? sqlError.code : 'UNKNOWN'
    const number = sqlError?.number ?? sqlError?.originalError?.info?.number
    console.error('Credit management failed', { code, number })
    const message = code === 'ETIMEOUT'
      ? 'The report timed out. Try a narrower date range or branch.'
      : ['ELOGIN', 'ECONNCLOSED', 'ECONNREFUSED', 'ESOCKET'].includes(code)
        ? 'Database connection failed. Check the selected database and server logs.'
        : 'Credit Management failed. Check the server log for the error code.'
    throw createError({ statusCode: 503, statusMessage: message })
  }
})

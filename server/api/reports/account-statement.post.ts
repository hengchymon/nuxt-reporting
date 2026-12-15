import sql from 'mssql'
import { getReportingPool } from '../../utils/database'

const localHost = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i
function validDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '1753-01-01') return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  if (!import.meta.dev || !localHost.test(getRequestHost(event))) throw createError({ statusCode: 403, statusMessage: 'Local development access required.' })
  if (getRequestHeader(event, 'content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') throw createError({ statusCode: 415, statusMessage: 'Expected JSON.' })
  const input = await readBody<unknown>(event)
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw createError({ statusCode: 400, statusMessage: 'Expected a filter object.' })
  const { accountId, dateFrom, dateTo, currency } = input as Record<string, unknown>
  if (typeof accountId !== 'string' || !accountId.trim() || accountId.trim().length > 20) throw createError({ statusCode: 400, statusMessage: 'Enter an account ID of at most 20 characters.' })
  if (typeof currency !== 'string' || currency.trim().length > 3) throw createError({ statusCode: 400, statusMessage: 'Currency must be at most three characters.' })
  if (!validDate(dateFrom) || !validDate(dateTo) || dateFrom > dateTo) throw createError({ statusCode: 400, statusMessage: 'Enter a valid date range.' })
  const databaseId = getRequestHeader(event, 'x-report-database')
  if (!databaseId) throw createError({ statusCode: 400, statusMessage: 'Select a database.' })
  try {
    const pool = await getReportingPool(databaseId)
    // This procedure can call fi_sv_refresh_bal, which may modify database data.
    const result = await pool.request()
      .input('pAccountID', sql.NVarChar(20), accountId.trim())
      .input('pDateFrm', sql.DateTime, new Date(`${dateFrom}T00:00:00.000Z`))
      .input('pDateTo', sql.DateTime, new Date(`${dateTo}T00:00:00.000Z`))
      .input('pCurrencyCode', sql.NVarChar(3), currency.trim())
      .execute('dbo.fi_sv_acc_statement')
    const sets = result.recordsets as sql.IRecordSet<Record<string, unknown>>[]
    const statement = [...sets].reverse().find(set => Object.keys(set.columns ?? {}).some(key => key.toLowerCase() === 'runningbalance' || key.toLowerCase() === 'runingbalance'))
    if (!statement) throw new Error('Statement result set missing')
    const rows = statement.map(row => Object.fromEntries(Object.entries(row).map(([key, value]) => [key, value instanceof Date ? value.toISOString() : typeof value === 'string' || typeof value === 'number' ? value : null])))
    return { rows }
  } catch (error) {
    const sqlError = error as { code?: string; number?: number }
    console.error('Account statement failed', { code: sqlError?.code, number: sqlError?.number })
    throw createError({ statusCode: 503, statusMessage: 'Account statement is temporarily unavailable.' })
  }
})

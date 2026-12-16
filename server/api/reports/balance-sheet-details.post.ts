import sql from 'mssql'
import { getReportingPool } from '../../utils/database'

const loopbackHost = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  if (!import.meta.dev || !loopbackHost.test(getRequestHost(event))) throw createError({ statusCode: 403, statusMessage: 'Local development access required.' })
  if (getRequestHeader(event, 'content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') throw createError({ statusCode: 415, statusMessage: 'Expected JSON.' })
  const body = await readBody<unknown>(event)
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw createError({ statusCode: 400, statusMessage: 'Expected a filter object.' })
  const fields = body as Record<string, unknown>
  const text = (key: string, max: number) => {
    const value = fields[key]
    if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw createError({ statusCode: 400, statusMessage: `Invalid ${key}.` })
    return value.trim()
  }
  const columnStyle = text('columnStyle', 1).toUpperCase()
  const branchCode = text('branchCode', 10)
  const adjustment = text('adjustment', 1).toUpperCase()
  const amountType = text('amountType', 1).toUpperCase()
  const basedCurrency = text('basedCurrency', 1)
  const currencyCode = text('currencyCode', 10)
  const entryDate = text('entryDate', 1)
  const dateTo = text('dateTo', 10)
  const date = new Date(`${dateTo}T00:00:00.000Z`)
  if (!['S', 'A'].includes(columnStyle) || !['A', 'J', 'N'].includes(adjustment) || !['0', '1'].includes(basedCurrency) || !['0', '1'].includes(entryDate) || !/^[A-Z0-9]$/.test(amountType) || !/^[\w-]+$/.test(branchCode) || !(currencyCode === '%' || /^[\w-]+$/.test(currencyCode)) || !/^\d{4}-\d{2}-\d{2}$/.test(dateTo) || dateTo < '1753-01-01' || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== dateTo) {
    throw createError({ statusCode: 400, statusMessage: 'Check the report filters and date.' })
  }
  try {
    const pool = await getReportingPool(getRequestHeader(event, 'x-report-database'))
    const result = await pool.request()
      .input('Column_Style', sql.NChar(1), columnStyle)
      .input('BranchCode', sql.NVarChar(10), branchCode)
      .input('IsAdj', sql.NChar(1), adjustment)
      .input('Amount_Type', sql.NChar(1), amountType)
      .input('Based_Currency', sql.NChar(1), basedCurrency)
      .input('CCY', sql.NVarChar(10), currencyCode)
      .input('Is_Entry_Date', sql.Bit, entryDate === '1')
      .input('Date_To', sql.Date, date)
      .execute('dbo.ACC_RptBalanceSheetDetail')
    const sets = result.recordsets as sql.IRecordSet<Record<string, unknown>>[]
    const report = [...sets].reverse().find(set => Object.keys(set.columns ?? {}).some(key => key.toLowerCase() === 'accidaccname'))
    if (!report) throw new Error('Expected balance sheet result set missing')
    const columns = columnStyle === 'S' ? ['AccIDAccName', 'CCY', 'Balance'] : ['AccIDAccName', 'CCY', 'Debit', 'Credit', 'Total Balance']
    const titles = sets.find(set => ['Branch', 'CCY', 'Period'].every(key => Object.hasOwn(set.columns ?? {}, key)))
    return { columns, rows: report.map(row => Object.fromEntries(columns.map(key => [key, row[key] ?? null]))), title: titles?.[0] ?? null }
  } catch (error) {
    const sqlError = error as { code?: string; number?: number }
    console.error('Balance Sheet Details failed', { code: sqlError?.code, number: sqlError?.number })
    throw createError({ statusCode: 503, statusMessage: 'Balance Sheet Details failed. Check the server log for the database error code.' })
  }
})

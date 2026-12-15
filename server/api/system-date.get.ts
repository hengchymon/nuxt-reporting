import { getReportingPool } from '../utils/database'

const loopbackHost = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  if (!import.meta.dev || !loopbackHost.test(getRequestHost(event))) throw createError({ statusCode: 403, statusMessage: 'Local development access required.' })
  const databaseId = getRequestHeader(event, 'x-report-database')
  if (!databaseId) throw createError({ statusCode: 400, statusMessage: 'Select a database.' })
  try {
    const pool = await getReportingPool(databaseId)
    const result = await pool.request().query('SELECT TOP (2) CONVERT(char(10), sys_date, 23) AS systemDate FROM dbo.systemdate')
    if (result.recordset.length !== 1 || !result.recordset[0]?.systemDate) {
      throw new Error('Expected exactly one non-null system date')
    }
    return { date: result.recordset[0].systemDate as string }
  } catch (error) {
    const sqlError = error as { code?: string; number?: number }
    console.error('Database system date unavailable', { code: sqlError?.code, number: sqlError?.number })
    throw createError({ statusCode: 503, statusMessage: 'Database system date unavailable.' })
  }
})

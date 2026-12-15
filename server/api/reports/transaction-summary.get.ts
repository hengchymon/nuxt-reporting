import { getReportingPool } from '../../utils/database'

export default defineEventHandler(async (event) => {
  const poolPromise = getReportingPool(getRequestHeader(event, 'x-report-database'))
  try {
    const pool = await poolPromise

    // Replace these with your actual, approved schema and table.
    const result = await pool.request().query(`
      SELECT TOP (100) *
      FROM tblCustomers
    `)

    return { data: result.recordset }
  } catch (error) {
    const sqlError = error as { code?: string; number?: number }
    console.error('Transaction query failed', { code: sqlError?.code, number: sqlError?.number })

    throw createError({
      statusCode: 503,
      statusMessage: 'Unable to load transactions.'
    })
  }
})

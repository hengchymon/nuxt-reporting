import { getReportingPool } from '../../utils/database'
import sql from 'mssql'

export default defineEventHandler(async (event) => {
  const poolPromise = getReportingPool(getRequestHeader(event, 'x-report-database'))
  try {
    const pool = await poolPromise

    // Replace these with your actual, approved schema and table.
    const request = pool.request()
    const branches = event.context.customerEnquiryBranches as string[] | undefined
    let query = 'SELECT TOP (100) * FROM dbo.tblCustomers'
    if (branches) {
      if (branches.length > 500) throw createError({ statusCode: 403, statusMessage: 'Too many assigned branches.' })
      branches.forEach((branch, index) => request.input('scopeBranch' + index, sql.NVarChar(50), branch))
      const params = branches.map((_, index) => '@scopeBranch' + index).join(', ')
      query = 'SELECT TOP (10) * FROM dbo.tblCustomers WHERE branchcode IN (' + params + ')'
    }
    const result = await request.query(query)

    return { data: result.recordset }
  } catch (error) {
    if ((error as { statusCode?: number }).statusCode === 403) throw error
    const sqlError = error as { code?: string; number?: number }
    console.error('Transaction query failed', { code: sqlError?.code, number: sqlError?.number })

    throw createError({
      statusCode: 503,
      statusMessage: 'Unable to load transactions.'
    })
  }
})

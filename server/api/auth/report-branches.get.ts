import { authPool } from '../../utils/auth'
export default defineEventHandler(async (event) => {
  const user = event.context.reportUser
  if (!user) throw createError({ statusCode: 401, statusMessage: 'Sign in required.' })
  const databaseId = getRequestHeader(event, 'x-report-database')
  const report = getQuery(event).report
  if (!databaseId) throw createError({ statusCode: 400, statusMessage: 'Select a database.' })
  if (typeof report !== 'string' || !/^[a-z0-9-]{1,80}$/.test(report)) throw createError({ statusCode: 400, statusMessage: 'Select a report.' })
  if (user.isAdmin) return { isAdmin: true, branches: [] }
  try {
    const result = await authPool().query(
      `SELECT rb.branch_code, b.branch_name
       FROM reporting_users u
       JOIN reporting_role_databases rd ON rd.role_id = u.role_id
       JOIN reporting_role_reports rr ON rr.role_id = u.role_id AND rr.database_id = rd.database_id
       JOIN reporting_role_branches rb ON rb.role_id = u.role_id AND rb.database_id = rd.database_id
       JOIN reporting_branches b ON b.database_id = rb.database_id AND b.branch_code = rb.branch_code AND b.active
       WHERE u.id = $1 AND u.active AND rd.database_id = $2 AND rr.report_key = $3
       ORDER BY b.branch_name, rb.branch_code`,
      [user.id, databaseId, report]
    )
    return { isAdmin: false, branches: result.rows.map(row => ({ code: row.branch_code as string, name: row.branch_name as string })) }
  } catch (error) {
    console.error('Report branches failed', { code: (error as { code?: string }).code })
    throw createError({ statusCode: 503, statusMessage: 'Unable to load assigned branches.' })
  }
})

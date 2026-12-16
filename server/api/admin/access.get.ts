import { authPool } from '../../utils/auth'
import { getReportingPool } from '../../utils/database'

export default defineEventHandler(async (event) => {
  if (!event.context.reportUser?.isAdmin) throw createError({ statusCode: 403, statusMessage: 'Administrator access required.' })
  const databaseId = getRequestHeader(event, 'x-report-database')
  if (!databaseId) throw createError({ statusCode: 400, statusMessage: 'Select a database.' })
  try {
    const sqlPool = await getReportingPool(databaseId)
    const [users, reports, grants, branches, roles] = await Promise.all([
      authPool().query('SELECT id::text, username, active, is_admin, role_id::text FROM reporting_users ORDER BY username'),
      authPool().query('SELECT report_key, display_name FROM reporting_reports WHERE active ORDER BY display_name'),
      authPool().query('SELECT user_id::text, report_key, branch_code FROM reporting_user_report_branches WHERE database_id = $1 ORDER BY user_id, report_key, branch_code', [databaseId]),
      sqlPool.request().query('SELECT BranchCode, BranchName FROM dbo.sysBranches ORDER BY BranchName'),
      authPool().query('SELECT id::text, name FROM reporting_roles ORDER BY name')
    ])
    return { users: users.rows, reports: reports.rows, grants: grants.rows, roles: roles.rows, branches: branches.recordset.map(row => ({ code: String(row.BranchCode).trim(), name: String(row.BranchName ?? row.BranchCode).trim() })).filter(row => row.code) }
  } catch (error) {
    console.error('Access administration load failed', { code: (error as { code?: string }).code })
    throw createError({ statusCode: 503, statusMessage: 'Could not load access data for the selected database.' })
  }
})

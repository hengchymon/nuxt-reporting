import { authPool } from '../../utils/auth'
import { getReportingPool } from '../../utils/database'
export default defineEventHandler(async (event) => {
  if (!event.context.reportUser?.isAdmin) throw createError({ statusCode: 403, statusMessage: 'Administrator access required.' })
  const databaseId = getRequestHeader(event, 'x-report-database')
  const { roleId } = getQuery(event)
  if (!databaseId || typeof roleId !== 'string' || !/^[1-9]\d{0,17}$/.test(roleId)) throw createError({ statusCode: 400, statusMessage: 'Select a database and role.' })
  try {
    const pool = await getReportingPool(databaseId)
    const [reports, selectedReports, selectedBranches, branches] = await Promise.all([
      authPool().query('SELECT r.report_key, r.display_name, COALESCE(m.display_name, $1) AS module_name FROM reporting_reports r LEFT JOIN reporting_modules m ON m.module_key = r.module_key WHERE r.active ORDER BY module_name, r.display_name', ['Other']),
      authPool().query('SELECT report_key FROM reporting_role_reports WHERE role_id = $1 AND database_id = $2', [roleId, databaseId]),
      authPool().query('SELECT branch_code FROM reporting_role_branches WHERE role_id = $1 AND database_id = $2', [roleId, databaseId]),
      pool.request().query('SELECT BranchCode, BranchName FROM dbo.sysBranches ORDER BY BranchName')
    ])
    return { reports: reports.rows, selectedReports: selectedReports.rows.map(row => row.report_key), selectedBranches: selectedBranches.rows.map(row => row.branch_code), branches: branches.recordset.map(row => ({ code: String(row.BranchCode ?? '').trim(), name: String(row.BranchName ?? row.BranchCode ?? '').trim() })).filter(row => row.code) }
  } catch (error) {
    console.error('Role access load failed', { code: (error as { code?: string }).code })
    throw createError({ statusCode: 503, statusMessage: 'Unable to load reports and branches for the selected database.' })
  }
})

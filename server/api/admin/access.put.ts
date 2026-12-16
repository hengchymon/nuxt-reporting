import { authPool } from '../../utils/auth'
import { getReportingPool } from '../../utils/database'

export default defineEventHandler(async (event) => {
  if (!event.context.reportUser?.isAdmin) throw createError({ statusCode: 403, statusMessage: 'Administrator access required.' })
  const databaseId = getRequestHeader(event, 'x-report-database')
  const body = await readBody<unknown>(event)
  if (!databaseId || !body || typeof body !== 'object' || Array.isArray(body)) throw createError({ statusCode: 400, statusMessage: 'Invalid access request.' })
  const { userId, reportKey, branches } = body as Record<string, unknown>
  if (typeof userId !== 'string' || !/^[1-9]\d{0,17}$/.test(userId) || typeof reportKey !== 'string' || !/^[a-z0-9-]{1,80}$/.test(reportKey) || !Array.isArray(branches) || branches.length > 500 || branches.some(code => typeof code !== 'string' || !code || code.length > 50) || new Set(branches).size !== branches.length) throw createError({ statusCode: 400, statusMessage: 'Invalid user, report, or branches.' })
  event.context.auditTarget = 'user:' + userId + '; report:' + reportKey
  const sqlPool = await getReportingPool(databaseId)
  const source = await sqlPool.request().query('SELECT BranchCode, BranchName FROM dbo.sysBranches')
  const available = new Map<string, string>(source.recordset.map(row => [String(row.BranchCode).trim(), String(row.BranchName ?? row.BranchCode).trim()]))
  if (branches.some(code => !available.has(code))) throw createError({ statusCode: 400, statusMessage: 'A selected branch is no longer available.' })
  const client = await authPool().connect()
  try {
    await client.query('BEGIN')
    const exists = await client.query('SELECT 1 FROM reporting_users WHERE id = $1 AND active', [userId])
    const report = await client.query('SELECT 1 FROM reporting_reports WHERE report_key = $1 AND active', [reportKey])
    if (!exists.rowCount || !report.rowCount) throw createError({ statusCode: 400, statusMessage: 'User or report is unavailable.' })
    await client.query('DELETE FROM reporting_user_reports WHERE user_id = $1 AND report_key = $2 AND database_id = $3', [userId, reportKey, databaseId])
    if (branches.length) {
      await client.query('INSERT INTO reporting_user_reports (user_id, report_key, database_id) VALUES ($1,$2,$3)', [userId, reportKey, databaseId])
      for (const code of branches as string[]) {
        await client.query('INSERT INTO reporting_branches (database_id, branch_code, branch_name) VALUES ($1,$2,$3) ON CONFLICT (database_id, branch_code) DO UPDATE SET branch_name = EXCLUDED.branch_name', [databaseId, code, available.get(code)])
        await client.query('INSERT INTO reporting_user_report_branches (user_id, report_key, database_id, branch_code) VALUES ($1,$2,$3,$4)', [userId, reportKey, databaseId, code])
      }
    }
    await client.query('COMMIT')
    return { ok: true }
  } catch (error) {
    await client.query('ROLLBACK')
    if ((error as { statusCode?: number }).statusCode === 400) throw error
    console.error('Access administration save failed', { code: (error as { code?: string }).code })
    throw createError({ statusCode: 503, statusMessage: 'Could not save report access.' })
  } finally { client.release() }
})

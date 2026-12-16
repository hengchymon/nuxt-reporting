import { authPool } from '../../utils/auth'
import { getReportingPool } from '../../utils/database'
export default defineEventHandler(async (event) => {
  if (!event.context.reportUser?.isAdmin) throw createError({ statusCode: 403, statusMessage: 'Administrator access required.' })
  const databaseId = getRequestHeader(event, 'x-report-database')
  const body = await readBody<unknown>(event)
  if (!databaseId || !body || typeof body !== 'object' || Array.isArray(body)) throw createError({ statusCode: 400, statusMessage: 'Invalid assignment.' })
  const { roleId, reports, branches } = body as Record<string, unknown>
  const listValid = (value: unknown): value is string[] => Array.isArray(value) && value.length <= 500 && value.every(item => typeof item === 'string' && item.length > 0 && item.length <= 80) && new Set(value).size === value.length
  if (typeof roleId !== 'string' || !/^[1-9]\d{0,17}$/.test(roleId) || !listValid(reports) || !listValid(branches)) throw createError({ statusCode: 400, statusMessage: 'Invalid role, reports, or branches.' })
  event.context.auditTarget = 'role:' + roleId
  const pool = await getReportingPool(databaseId)
  const source = await pool.request().query('SELECT BranchCode, BranchName FROM dbo.sysBranches')
  const available = new Map<string, string>(source.recordset.map(row => [String(row.BranchCode ?? '').trim(), String(row.BranchName ?? row.BranchCode ?? '').trim()]))
  if (branches.some(code => !available.has(code))) throw createError({ statusCode: 400, statusMessage: 'A selected branch is no longer available.' })
  const client = await authPool().connect()
  try {
    await client.query('BEGIN')
    const role = await client.query('SELECT id FROM reporting_roles WHERE id = $1 FOR UPDATE', [roleId])
    const validReports = await client.query('SELECT report_key FROM reporting_reports WHERE active AND report_key = ANY($1::text[])', [reports])
    if (!role.rowCount || validReports.rowCount !== reports.length) throw createError({ statusCode: 400, statusMessage: 'Role or report is no longer available.' })
    // Preserve assignments to removed reports, which are hidden until restored.
    await client.query('DELETE FROM reporting_role_reports rr WHERE rr.role_id = $1 AND rr.database_id = $2 AND NOT EXISTS (SELECT 1 FROM reporting_reports r WHERE r.report_key = rr.report_key AND r.removed_at IS NOT NULL)', [roleId, databaseId])
    await client.query('DELETE FROM reporting_role_branches WHERE role_id = $1 AND database_id = $2', [roleId, databaseId])
    for (const key of reports) await client.query('INSERT INTO reporting_role_reports (role_id, database_id, report_key) VALUES ($1,$2,$3)', [roleId, databaseId, key])
    for (const code of branches) {
      await client.query('INSERT INTO reporting_branches (database_id, branch_code, branch_name) VALUES ($1,$2,$3) ON CONFLICT (database_id, branch_code) DO UPDATE SET branch_name = EXCLUDED.branch_name', [databaseId, code, available.get(code)])
      await client.query('INSERT INTO reporting_role_branches (role_id, database_id, branch_code) VALUES ($1,$2,$3)', [roleId, databaseId, code])
    }
    await client.query('COMMIT')
    return { ok: true }
  } catch (error) {
    await client.query('ROLLBACK')
    if ((error as { statusCode?: number }).statusCode === 400) throw error
    console.error('Role access save failed', { code: (error as { code?: string }).code })
    throw createError({ statusCode: 503, statusMessage: 'Unable to save role assignments.' })
  } finally { client.release() }
})

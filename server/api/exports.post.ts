import { authPool } from '../utils/auth'
import { configuredDatabases } from '../utils/database'

const files: Record<string, string> = {
  'customer-enquiry': 'customer-enquiry.xlsx',
  'loan-outstanding': 'loan-outstanding.xlsx',
  'credit-management': 'credit-management.xlsx',
  'loan-disbursements': 'loan-disbursements.xlsx',
  'balance-sheet-details': 'balance-sheet-details.xlsx'
}

export default defineEventHandler(async (event) => {
  const user = event.context.reportUser
  if (!user) throw createError({ statusCode: 401, statusMessage: 'Sign in required.' })
  const database = getRequestHeader(event, 'x-report-database')
  if (!database || !configuredDatabases().some(item => item.id === database)) throw createError({ statusCode: 400, statusMessage: 'Select a reporting database.' })
  const body = await readBody<unknown>(event)
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw createError({ statusCode: 400, statusMessage: 'Invalid export details.' })
  const { reportKey, rowCount } = body as Record<string, unknown>
  if (typeof reportKey !== 'string' || reportKey.length > 80 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(reportKey) || typeof rowCount !== 'number' || !Number.isSafeInteger(rowCount) || rowCount < 1) throw createError({ statusCode: 400, statusMessage: 'Invalid export details.' })
  event.context.auditTarget = `report:${reportKey}`
  try {
    const result = await authPool().query(
      `INSERT INTO reporting_export_history (user_id, username, report_key, report_name, database_id, row_count, file_name)
       SELECT $1, $2, r.report_key, r.display_name, $3, $5, $6
       FROM reporting_reports r JOIN reporting_modules m ON m.module_key = r.module_key AND m.active
       WHERE r.report_key = $4 AND r.active
       AND ($8::boolean OR ($7::boolean AND EXISTS (SELECT 1 FROM reporting_custom_reports c WHERE c.report_key = r.report_key AND c.database_id IN ($3, '*'))))
       AND ($7::boolean OR EXISTS (
         SELECT 1 FROM reporting_users u JOIN reporting_role_databases rd ON rd.role_id = u.role_id
         JOIN reporting_role_reports rr ON rr.role_id = u.role_id AND rr.database_id = rd.database_id
         WHERE u.id = $1 AND u.active AND rd.database_id = $3 AND rr.report_key = r.report_key
       )) RETURNING id`,
      [user.id, user.username, database, reportKey, rowCount, Object.hasOwn(files, reportKey) ? files[reportKey] : `${reportKey}.xlsx`, user.isAdmin, Object.hasOwn(files, reportKey)]
    )
    if (!result.rowCount) throw createError({ statusCode: 403, statusMessage: 'Report access denied.' })
    return { recorded: true }
  } catch (error) {
    if ((error as { statusCode?: number }).statusCode === 403) throw error
    console.error('Export history write failed', { code: (error as { code?: string }).code })
    throw createError({ statusCode: 503, statusMessage: 'Unable to record export history.' })
  }
})

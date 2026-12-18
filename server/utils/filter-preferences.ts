import type { H3Event } from 'h3'
import { authPool } from './auth'
import { configuredDatabases } from './database'
export async function filterPreferenceScope(event: H3Event, reportKey: unknown) {
  const user = event.context.reportUser
  if (!user) throw createError({ statusCode: 401, statusMessage: 'Sign in required.' })
  const database = getRequestHeader(event, 'x-report-database')
  if (!database || !configuredDatabases().some(item => item.id === database) || typeof reportKey !== 'string' || reportKey.length > 80 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(reportKey)) throw createError({ statusCode: 400, statusMessage: 'Invalid database or report.' })
  const allowed = await authPool().query(`SELECT 1 FROM reporting_reports r JOIN reporting_modules m ON m.module_key=r.module_key AND m.active
    WHERE r.report_key=$1 AND r.active AND ($4::boolean OR EXISTS (
      SELECT 1 FROM reporting_users u JOIN reporting_role_databases rd ON rd.role_id=u.role_id
      JOIN reporting_role_reports rr ON rr.role_id=u.role_id AND rr.database_id=rd.database_id
      WHERE u.id=$2 AND u.active AND rd.database_id=$3 AND rr.report_key=r.report_key
    ))`, [reportKey, user.id, database, user.isAdmin])
  if (!allowed.rowCount) throw createError({ statusCode: 403, statusMessage: 'Report access denied.' })
  return { userId: user.id as string, database, reportKey }
}

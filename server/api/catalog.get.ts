import { authPool } from '../utils/auth'
import { configuredDatabases } from '../utils/database'
export default defineEventHandler(async (event) => {
  const user = event.context.reportUser
  if (!user) throw createError({ statusCode: 401, statusMessage: 'Sign in required.' })
  const databaseId = getRequestHeader(event, 'x-report-database')
  if (!databaseId || !configuredDatabases().some(database => database.id === databaseId)) throw createError({ statusCode: 400, statusMessage: 'Select a reporting database.' })
  try {
    const result = await authPool().query(
      `SELECT m.module_key, m.display_name AS module_name, r.report_key, r.display_name, r.description, ($1::boolean AND EXISTS (SELECT 1 FROM reporting_custom_reports c WHERE c.report_key=r.report_key AND c.database_id IN ($3, '*'))) AS custom
       FROM reporting_reports r JOIN reporting_modules m ON m.module_key=r.module_key AND m.active
       WHERE r.active AND ($1::boolean OR EXISTS (
         SELECT 1 FROM reporting_users u
         JOIN reporting_role_databases rd ON rd.role_id=u.role_id
         JOIN reporting_role_reports rr ON rr.role_id=u.role_id AND rr.database_id=rd.database_id
         WHERE u.id=$2 AND u.active AND rd.database_id=$3 AND rr.report_key=r.report_key
       ))
       ORDER BY m.display_name,r.display_name`,
      [user.isAdmin, user.id, databaseId]
    )
    return { reports: result.rows }
  } catch (error) {
    console.error('Catalog load failed', { code: (error as { code?: string }).code })
    throw createError({ statusCode: 503, statusMessage: 'Unable to load report catalog.' })
  }
})

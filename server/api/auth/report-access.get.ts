import { authPool } from '../../utils/auth'
import { configuredDatabases } from '../../utils/database'
export default defineEventHandler(async (event) => {
  const user = event.context.reportUser
  if (!user) throw createError({ statusCode: 401, statusMessage: 'Sign in required.' })
  const databaseId = getRequestHeader(event, 'x-report-database')
  if (!databaseId || !configuredDatabases().some(database => database.id === databaseId)) throw createError({ statusCode: 400, statusMessage: 'Select a reporting database.' })
  if (user.isAdmin) return { isAdmin: true, reports: [] }
  try {
    const result = await authPool().query(
      'SELECT rr.report_key FROM reporting_users u JOIN reporting_role_reports rr ON rr.role_id = u.role_id JOIN reporting_role_databases rd ON rd.role_id = rr.role_id AND rd.database_id = rr.database_id JOIN reporting_reports r ON r.report_key = rr.report_key WHERE u.id = $1 AND u.active AND rr.database_id = $2 AND r.active ORDER BY rr.report_key',
      [user.id, databaseId]
    )
    return { isAdmin: false, reports: result.rows.map(row => row.report_key as string) }
  } catch (error) {
    console.error('Role report list failed', { code: (error as { code?: string }).code })
    throw createError({ statusCode: 503, statusMessage: 'Unable to load role access.' })
  }
})

import { authPool } from '../../utils/auth'
export default defineEventHandler(async event => {
  if (!event.context.reportUser?.isAdmin) throw createError({ statusCode: 403, statusMessage: 'Administrator access required.' })
  const { reportKey, databaseId } = getQuery(event)
  if (typeof reportKey !== 'string' || typeof databaseId !== 'string') throw createError({ statusCode: 400, statusMessage: 'Select a report and database.' })
  const result = await authPool().query("SELECT procedure_name, filters FROM reporting_custom_reports WHERE report_key=$1 AND database_id IN ($2, '*') ORDER BY (database_id=$2) DESC LIMIT 1", [reportKey, databaseId])
  return { definition: result.rows[0] ?? null }
})

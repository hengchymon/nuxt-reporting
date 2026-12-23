import { authPool } from '../../utils/auth'
import { configuredDatabases } from '../../utils/database'
import { validateCustomDefinition } from '../../utils/custom-report'
export default defineEventHandler(async event => {
  if (!event.context.reportUser?.isAdmin) throw createError({ statusCode: 403, statusMessage: 'Administrator access required.' })
  const body = await readBody<unknown>(event)
  const input = validateCustomDefinition(body)
  const applyToAll = (body as Record<string, unknown>).applyToAll
  if (applyToAll !== undefined && typeof applyToAll !== 'boolean') throw createError({ statusCode: 400, statusMessage: 'Invalid database scope.' })
  const databases = configuredDatabases()
  if (!databases.some(db => db.id === input.databaseId)) throw createError({ statusCode: 400, statusMessage: 'Unknown database.' })
  const targets = applyToAll ? [...new Set([...databases.map(db => db.id), '*'])] : [input.databaseId]
  event.context.auditTarget = 'report:' + input.reportKey
  try {
    const result = await authPool().query(`INSERT INTO reporting_custom_reports (report_key,database_id,procedure_name,filters)
      SELECT r.report_key, target.database_id, $3, $4::jsonb FROM reporting_reports r CROSS JOIN unnest($2::text[]) AS target(database_id) WHERE r.report_key=$1 AND r.removed_at IS NULL
      ON CONFLICT (report_key,database_id) DO UPDATE SET procedure_name=EXCLUDED.procedure_name, filters=EXCLUDED.filters RETURNING report_key`, [input.reportKey,targets,input.procedureName,JSON.stringify(input.filters)])
    if (!result.rowCount) throw createError({ statusCode: 404, statusMessage: 'Report not found.' })
    return { saved: true, databaseCount: applyToAll ? databases.length : 1 }
  } catch (error) {
    if ((error as {statusCode?: number}).statusCode === 404) throw error
    console.error('Custom report definition save failed', { code: (error as {code?: string}).code })
    throw createError({ statusCode: 503, statusMessage: 'Could not save report definition.' })
  }
})

import { authPool } from '../../utils/auth'
import { configuredDatabases } from '../../utils/database'
import { validateCustomDefinition } from '../../utils/custom-report'
export default defineEventHandler(async event => {
  if (!event.context.reportUser?.isAdmin) throw createError({ statusCode: 403, statusMessage: 'Administrator access required.' })
  const input = validateCustomDefinition(await readBody(event))
  if (!configuredDatabases().some(db => db.id === input.databaseId)) throw createError({ statusCode: 400, statusMessage: 'Unknown database.' })
  event.context.auditTarget = 'report:' + input.reportKey
  try {
    const result = await authPool().query(`INSERT INTO reporting_custom_reports (report_key,database_id,procedure_name,filters)
      SELECT report_key,$2,$3,$4::jsonb FROM reporting_reports WHERE report_key=$1
      ON CONFLICT (report_key,database_id) DO UPDATE SET procedure_name=EXCLUDED.procedure_name, filters=EXCLUDED.filters RETURNING report_key`, [input.reportKey,input.databaseId,input.procedureName,JSON.stringify(input.filters)])
    if (!result.rowCount) throw createError({ statusCode: 404, statusMessage: 'Report not found.' })
    return { saved: true }
  } catch (error) {
    if ((error as {statusCode?: number}).statusCode === 404) throw error
    console.error('Custom report definition save failed', { code: (error as {code?: string}).code })
    throw createError({ statusCode: 503, statusMessage: 'Could not save report definition.' })
  }
})

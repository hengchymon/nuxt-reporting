import { authPool } from '../utils/auth'
import { filterPreferenceScope } from '../utils/filter-preferences'
export default defineEventHandler(async event => {
  const body = await readBody<unknown>(event)
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw createError({ statusCode: 400, statusMessage: 'Invalid filter preferences.' })
  const { reportKey, userId, filters } = body as Record<string, unknown>
  const scope = await filterPreferenceScope(event, reportKey)
  if (userId !== scope.userId) throw createError({ statusCode: 403, statusMessage: 'Session changed.' })
  if (!filters || typeof filters !== 'object' || Array.isArray(filters) || Object.keys(filters).length > 50 || Object.entries(filters).some(([key,value]) => !/^[a-zA-Z][a-zA-Z0-9_]{0,79}$/.test(key) || typeof value !== 'string' || value.length > 1024)) throw createError({ statusCode: 400, statusMessage: 'Invalid filter preferences.' })
  await authPool().query(`INSERT INTO reporting_filter_preferences (user_id,database_id,report_key,filters)
    VALUES ($1,$2,$3,$4::jsonb) ON CONFLICT (user_id,database_id,report_key)
    DO UPDATE SET filters=EXCLUDED.filters,updated_at=now()`, [scope.userId, scope.database, scope.reportKey, JSON.stringify(filters)])
  return { saved: true }
})

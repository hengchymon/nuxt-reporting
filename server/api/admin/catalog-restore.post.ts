import { authPool } from '../../utils/auth'
export default defineEventHandler(async event => {
  if (!event.context.reportUser?.isAdmin) throw createError({ statusCode: 403, statusMessage: 'Administrator access required.' })
  const body = await readBody<unknown>(event)
  const key = body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>).reportKey : undefined
  if (typeof key !== 'string' || key.length > 80 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key)) throw createError({ statusCode: 400, statusMessage: 'Invalid report key.' })
  event.context.auditTarget = 'report:' + key
  try {
    const result = await authPool().query('UPDATE reporting_reports SET active=COALESCE(active_before_removal,false), active_before_removal=NULL, removed_at=NULL WHERE report_key=$1 AND removed_at IS NOT NULL RETURNING report_key,display_name,description,module_key,active,removed_at', [key])
    if (!result.rowCount) throw createError({ statusCode: 404, statusMessage: 'Removed report not found.' })
    return { report: result.rows[0] }
  } catch (error) {
    if ((error as {statusCode?: number}).statusCode === 404) throw error
    console.error('Catalog restore failed', { code: (error as {code?: string}).code })
    throw createError({ statusCode: 503, statusMessage: 'Unable to restore report.' })
  }
})

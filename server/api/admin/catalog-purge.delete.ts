import { authPool } from '../../utils/auth'
export default defineEventHandler(async event => {
  if (!event.context.reportUser?.isAdmin) throw createError({ statusCode: 403, statusMessage: 'Administrator access required.' })
  const body = await readBody<unknown>(event)
  const key = body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>).reportKey : undefined
  if (typeof key !== 'string' || key.length > 80 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key)) throw createError({ statusCode: 400, statusMessage: 'Invalid report key.' })
  event.context.auditTarget = 'report:' + key
  const client = await authPool().connect()
  try {
    await client.query('BEGIN')
    const found = await client.query('SELECT report_key FROM reporting_reports WHERE report_key=$1 AND removed_at IS NOT NULL FOR UPDATE', [key])
    if (!found.rowCount) throw createError({ statusCode: 404, statusMessage: 'Report not found in Trash.' })
    await client.query('DELETE FROM reporting_custom_reports WHERE report_key=$1', [key])
    await client.query('DELETE FROM reporting_role_reports WHERE report_key=$1', [key])
    await client.query('DELETE FROM reporting_user_reports WHERE report_key=$1', [key])
    await client.query('DELETE FROM reporting_reports WHERE report_key=$1 AND removed_at IS NOT NULL', [key])
    await client.query('COMMIT')
    return { deleted: true }
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    if ((error as { statusCode?: number }).statusCode === 404) throw error
    console.error('Report deletion failed', { code: (error as { code?: string }).code })
    throw createError({ statusCode: 503, statusMessage: 'Unable to delete report.' })
  } finally { client.release() }
})

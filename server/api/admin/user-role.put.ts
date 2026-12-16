import { authPool } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  if (!event.context.reportUser?.isAdmin) throw createError({ statusCode: 403, statusMessage: 'Administrator access required.' })
  const body = await readBody<unknown>(event)
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw createError({ statusCode: 400, statusMessage: 'Invalid role request.' })
  const { userId, role } = body as Record<string, unknown>
  if (typeof userId !== 'string' || !/^[1-9]\d{0,17}$/.test(userId) || (role !== 'administrator' && role !== 'user')) throw createError({ statusCode: 400, statusMessage: 'Invalid user or role.' })
  event.context.auditTarget = 'user:' + userId + '; level:' + role
  const client = await authPool().connect()
  try {
    await client.query('BEGIN')
    await client.query('LOCK TABLE reporting_users IN SHARE ROW EXCLUSIVE MODE')
    const target = await client.query('SELECT id, active, is_admin FROM reporting_users WHERE id = $1', [userId])
    if (!target.rowCount) throw createError({ statusCode: 404, statusMessage: 'User not found.' })
    if (role === 'administrator' && !target.rows[0].active) throw createError({ statusCode: 400, statusMessage: 'Activate the user before granting administrator access.' })
    if (role === 'user' && target.rows[0].is_admin && target.rows[0].active) {
      const count = await client.query('SELECT count(*)::int AS total FROM reporting_users WHERE is_admin AND active')
      if (count.rows[0].total <= 1) throw createError({ statusCode: 400, statusMessage: 'At least one active administrator is required.' })
    }
    await client.query('UPDATE reporting_users SET is_admin = $1 WHERE id = $2', [role === 'administrator', userId])
    await client.query('COMMIT')
    return { ok: true, role }
  } catch (error) {
    await client.query('ROLLBACK')
    if ([400, 404].includes((error as { statusCode?: number }).statusCode ?? 0)) throw error
    console.error('User role update failed', { code: (error as { code?: string }).code })
    throw createError({ statusCode: 503, statusMessage: 'Unable to update user role.' })
  } finally { client.release() }
})

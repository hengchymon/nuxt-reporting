import { authPool } from '../../utils/auth'
export default defineEventHandler(async (event) => {
  if (!event.context.reportUser?.isAdmin) throw createError({ statusCode: 403, statusMessage: 'Administrator access required.' })
  const body = await readBody<unknown>(event)
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw createError({ statusCode: 400, statusMessage: 'Invalid request.' })
  const { userId, roleId } = body as Record<string, unknown>
  if (typeof userId !== 'string' || !/^[1-9]\d{0,17}$/.test(userId) || !(roleId === null || typeof roleId === 'string' && /^[1-9]\d{0,17}$/.test(roleId))) throw createError({ statusCode: 400, statusMessage: 'Invalid user or role.' })
  event.context.auditTarget = 'user:' + userId + '; role:' + (roleId ?? 'none')
  try {
    const result = await authPool().query('UPDATE reporting_users SET role_id = $1 WHERE id = $2 RETURNING id', [roleId, userId])
    if (!result.rowCount) throw createError({ statusCode: 404, statusMessage: 'User not found.' })
    return { ok: true }
  } catch (error) {
    if ((error as { statusCode?: number }).statusCode === 404) throw error
    if ((error as { code?: string }).code === '23503') throw createError({ statusCode: 400, statusMessage: 'Role not found.' })
    console.error('Named role assignment failed', { code: (error as { code?: string }).code })
    throw createError({ statusCode: 503, statusMessage: 'Unable to assign role.' })
  }
})

import { authPool } from '../../utils/auth'
export default defineEventHandler(async (event) => {
  if (!event.context.reportUser?.isAdmin) throw createError({ statusCode: 403, statusMessage: 'Administrator access required.' })
  try {
    const result = await authPool().query('SELECT id::text, username, active, is_admin, role_id::text FROM reporting_users ORDER BY username')
    return { users: result.rows }
  } catch (error) {
    console.error('User list failed', { code: (error as { code?: string }).code })
    throw createError({ statusCode: 503, statusMessage: 'Unable to load users.' })
  }
})

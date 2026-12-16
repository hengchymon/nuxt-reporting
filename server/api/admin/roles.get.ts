import { authPool } from '../../utils/auth'
export default defineEventHandler(async (event) => {
  if (!event.context.reportUser?.isAdmin) throw createError({ statusCode: 403, statusMessage: 'Administrator access required.' })
  try {
    const result = await authPool().query('SELECT id::text, name FROM reporting_roles ORDER BY name')
    return { roles: result.rows }
  } catch (error) {
    console.error('Role list failed', { code: (error as { code?: string }).code })
    throw createError({ statusCode: 503, statusMessage: 'Unable to load roles.' })
  }
})

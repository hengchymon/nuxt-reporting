import { configuredDatabases } from '../utils/database'
import { authPool } from '../utils/auth'
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const user = event.context.reportUser
  if (!user) throw createError({ statusCode: 401, statusMessage: 'Sign in required.' })
  const databases = configuredDatabases().map(({ id, label }) => ({ id, label }))
  if (user.isAdmin) return databases
  try {
    const result = await authPool().query('SELECT rd.database_id FROM reporting_users u JOIN reporting_role_databases rd ON rd.role_id = u.role_id WHERE u.id = $1 AND u.active', [user.id])
    const allowed = new Set(result.rows.map(row => row.database_id))
    return databases.filter(database => allowed.has(database.id))
  } catch (error) {
    console.error('Database access list failed', { code: (error as { code?: string }).code })
    throw createError({ statusCode: 503, statusMessage: 'Unable to load assigned databases.' })
  }
})

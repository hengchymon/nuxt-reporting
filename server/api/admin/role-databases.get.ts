import { authPool } from '../../utils/auth'
import { configuredDatabases } from '../../utils/database'
export default defineEventHandler(async (event) => {
  if (!event.context.reportUser?.isAdmin) throw createError({ statusCode: 403, statusMessage: 'Administrator access required.' })
  const { roleId } = getQuery(event)
  if (typeof roleId !== 'string' || !/^[1-9]\d{0,17}$/.test(roleId)) throw createError({ statusCode: 400, statusMessage: 'Select a role.' })
  try {
    const result = await authPool().query('SELECT database_id FROM reporting_role_databases WHERE role_id = $1', [roleId])
    return { databases: configuredDatabases().map(({ id, label }) => ({ id, label })), selected: result.rows.map(row => row.database_id as string) }
  } catch (error) {
    console.error('Role database list failed', { code: (error as { code?: string }).code })
    throw createError({ statusCode: 503, statusMessage: 'Unable to load database assignments.' })
  }
})

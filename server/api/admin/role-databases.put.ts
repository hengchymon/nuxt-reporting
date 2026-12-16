import { authPool } from '../../utils/auth'
import { configuredDatabases } from '../../utils/database'
export default defineEventHandler(async (event) => {
  if (!event.context.reportUser?.isAdmin) throw createError({ statusCode: 403, statusMessage: 'Administrator access required.' })
  const body = await readBody<unknown>(event)
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw createError({ statusCode: 400, statusMessage: 'Invalid request.' })
  const { roleId, databases } = body as Record<string, unknown>
  const available = new Set(configuredDatabases().map(database => database.id))
  if (typeof roleId !== 'string' || !/^[1-9]\d{0,17}$/.test(roleId) || !Array.isArray(databases) || databases.length > 500 || databases.some(id => typeof id !== 'string' || !available.has(id)) || new Set(databases).size !== databases.length) throw createError({ statusCode: 400, statusMessage: 'Invalid role or database selection.' })
  event.context.auditTarget = 'role:' + roleId
  const client = await authPool().connect()
  try {
    await client.query('BEGIN')
    const role = await client.query('SELECT id FROM reporting_roles WHERE id = $1 FOR UPDATE', [roleId])
    if (!role.rowCount) throw createError({ statusCode: 400, statusMessage: 'Role not found.' })
    await client.query('DELETE FROM reporting_role_databases WHERE role_id = $1', [roleId])
    for (const id of databases) await client.query('INSERT INTO reporting_role_databases (role_id, database_id) VALUES ($1,$2)', [roleId, id])
    await client.query('COMMIT')
    return { ok: true }
  } catch (error) {
    await client.query('ROLLBACK')
    if ((error as { statusCode?: number }).statusCode === 400) throw error
    console.error('Role database save failed', { code: (error as { code?: string }).code })
    throw createError({ statusCode: 503, statusMessage: 'Unable to save database assignments.' })
  } finally { client.release() }
})

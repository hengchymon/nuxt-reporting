import { authPool } from '../../utils/auth'
export default defineEventHandler(async (event) => {
  if (!event.context.reportUser?.isAdmin) throw createError({ statusCode: 403, statusMessage: 'Administrator access required.' })
  const body = await readBody<unknown>(event)
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw createError({ statusCode: 400, statusMessage: 'Invalid module.' })
  const { moduleKey, name } = body as Record<string, unknown>
  if (typeof moduleKey !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(moduleKey) || moduleKey.length > 80 || typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 120) throw createError({ statusCode: 400, statusMessage: 'Check the module fields.' })
  event.context.auditTarget = 'module:' + moduleKey
  try {
    const result = await authPool().query('INSERT INTO reporting_modules (module_key,display_name) VALUES ($1,$2) RETURNING module_key,display_name', [moduleKey, name.trim()])
    return { module: result.rows[0] }
  } catch (error) {
    if ((error as { code?: string }).code === '23505') throw createError({ statusCode: 409, statusMessage: 'Module key already exists.' })
    console.error('Catalog module create failed', { code: (error as { code?: string }).code })
    throw createError({ statusCode: 503, statusMessage: 'Unable to create module.' })
  }
})

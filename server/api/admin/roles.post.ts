import { authPool } from '../../utils/auth'
export default defineEventHandler(async (event) => {
  if (!event.context.reportUser?.isAdmin) throw createError({ statusCode: 403, statusMessage: 'Administrator access required.' })
  const body = await readBody<unknown>(event)
  const name = body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>).name : undefined
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) throw createError({ statusCode: 400, statusMessage: 'Role name must contain 2–80 characters.' })
  try {
    const result = await authPool().query('INSERT INTO reporting_roles (name) VALUES ($1) RETURNING id::text, name', [name.trim()])
    event.context.auditTarget = 'role:' + result.rows[0].id
    return { role: result.rows[0] }
  } catch (error) {
    if ((error as { code?: string }).code === '23505') throw createError({ statusCode: 409, statusMessage: 'This role name already exists.' })
    console.error('Role creation failed', { code: (error as { code?: string }).code })
    throw createError({ statusCode: 503, statusMessage: 'Unable to create role.' })
  }
})

import { randomBytes, scrypt as scryptCallback } from 'node:crypto'
import { promisify } from 'node:util'
import { authPool } from '../../utils/auth'

const scrypt = promisify(scryptCallback)
export default defineEventHandler(async event => {
  if (!event.context.reportUser?.isAdmin) throw createError({ statusCode: 403, statusMessage: 'Administrator access required.' })
  const body = await readBody<unknown>(event)
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw createError({ statusCode: 400, statusMessage: 'Invalid user details.' })
  const { userId, username: rawUsername, password, active } = body as Record<string, unknown>
  if (typeof userId !== 'string' || !/^[1-9]\d{0,17}$/.test(userId) || typeof rawUsername !== 'string' || !/^[a-z0-9._-]{3,64}$/.test(rawUsername.trim().toLowerCase()) || typeof password !== 'string' || (password.length > 0 && (password.length < 4 || password.length > 1024)) || typeof active !== 'boolean') throw createError({ statusCode: 400, statusMessage: 'Check the username and password requirements.' })
  const username = rawUsername.trim().toLowerCase()
  event.context.auditTarget = 'user:' + userId
  let encoded: string | null = null
  if (password) { const salt = randomBytes(16); const hash = await scrypt(password, salt, 64) as Buffer; encoded = `scrypt:${salt.toString('hex')}:${hash.toString('hex')}` }
  const client = await authPool().connect()
  try {
    await client.query('BEGIN')
    await client.query('LOCK TABLE reporting_users IN SHARE ROW EXCLUSIVE MODE')
    const existing = await client.query('SELECT id, active, is_admin FROM reporting_users WHERE id=$1', [userId])
    if (!existing.rowCount) throw createError({ statusCode: 404, statusMessage: 'User not found.' })
    if (!active && existing.rows[0].active && existing.rows[0].is_admin) {
      const count = await client.query('SELECT count(*)::int AS total FROM reporting_users WHERE active AND is_admin')
      if (count.rows[0].total <= 1) throw createError({ statusCode: 400, statusMessage: 'At least one active administrator is required.' })
    }
    const result = await client.query('UPDATE reporting_users SET username=$2,active=$3,password_hash=COALESCE($4,password_hash) WHERE id=$1 RETURNING id::text,username,active,is_admin', [userId, username, active, encoded])
    if (!active || encoded) await client.query('DELETE FROM reporting_sessions WHERE user_id=$1', [userId])
    await client.query('COMMIT')
    return { user: result.rows[0] }
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    if ([400,404].includes((error as {statusCode?: number}).statusCode ?? 0)) throw error
    if ((error as {code?: string}).code === '23505') throw createError({ statusCode: 409, statusMessage: 'Username already exists.' })
    console.error('Reporting user update failed', { code: (error as {code?: string}).code })
    throw createError({ statusCode: 503, statusMessage: 'Unable to update user.' })
  } finally { client.release() }
})

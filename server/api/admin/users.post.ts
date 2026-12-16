import { randomBytes, scrypt as scryptCallback } from 'node:crypto'
import { promisify } from 'node:util'
import { authPool } from '../../utils/auth'

const scrypt = promisify(scryptCallback)
export default defineEventHandler(async (event) => {
  if (!event.context.reportUser?.isAdmin) throw createError({ statusCode: 403, statusMessage: 'Administrator access required.' })
  const body = await readBody<unknown>(event)
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw createError({ statusCode: 400, statusMessage: 'Enter a username and password.' })
  const input = body as Record<string, unknown>
  if (typeof input.username !== 'string' || typeof input.password !== 'string') throw createError({ statusCode: 400, statusMessage: 'Enter a username and password.' })
  const username = input.username.trim().toLowerCase()
  if (/^[a-z0-9._-]{3,64}$/.test(username)) event.context.auditTarget = 'user:' + username
  if (!/^[a-z0-9._-]{3,64}$/.test(username) || input.password.length < 4 || input.password.length > 1024) throw createError({ statusCode: 400, statusMessage: 'Username must be 3–64 letters, numbers, dots, underscores or hyphens; password must be at least 4 characters.' })
  const salt = randomBytes(16)
  const hash = await scrypt(input.password, salt, 64) as Buffer
  const encoded = `scrypt:${salt.toString('hex')}:${hash.toString('hex')}`
  try {
    const result = await authPool().query('INSERT INTO reporting_users (username, password_hash) VALUES ($1, $2) RETURNING id::text, username, active, is_admin', [username, encoded])
    return { user: result.rows[0] }
  } catch (error) {
    if ((error as { code?: string }).code === '23505') throw createError({ statusCode: 409, statusMessage: 'Username already exists.' })
    console.error('Reporting user creation failed', { code: (error as { code?: string }).code })
    throw createError({ statusCode: 503, statusMessage: 'Unable to create user.' })
  }
})

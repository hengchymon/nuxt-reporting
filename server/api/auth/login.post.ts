import { authPool, createSession, verifyPassword } from '../../utils/auth'

const attempts = new Map<string, { count: number; until: number }>()
export default defineEventHandler(async (event) => {
  const address = getRequestIP(event) ?? 'unknown'
  const now = Date.now()
  for (const [key, value] of attempts) if (value.until <= now) attempts.delete(key)
  const current = attempts.get(address)
  if (current && current.count >= 10 && current.until > now) throw createError({ statusCode: 429, statusMessage: 'Too many attempts. Try again later.' })
  const body = await readBody<unknown>(event)
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw createError({ statusCode: 400, statusMessage: 'Enter your username and password.' })
  const { username, password } = body as Record<string, unknown>
  if (typeof username !== 'string' || typeof password !== 'string' || username.length > 64 || password.length > 1024 || !username.trim() || !password) throw createError({ statusCode: 400, statusMessage: 'Enter your username and password.' })
  const attemptedUsername = username.trim().toLowerCase()
  if (/^[a-z0-9._-]{3,64}$/.test(attemptedUsername)) event.context.auditUsername = attemptedUsername
  try {
    const users = await authPool().query('SELECT id, username, password_hash, active FROM reporting_users WHERE username = $1', [username.trim().toLowerCase()])
    const user = users.rows[0]
    // Always run scrypt, including for unknown users.
    const dummy = 'scrypt:' + '00'.repeat(16) + ':' + '00'.repeat(64)
    const valid = await verifyPassword(password, user?.password_hash ?? dummy)
    if (!user || !user.active || !valid) {
      attempts.set(address, { count: (current?.count ?? 0) + 1, until: current?.until ?? now + 15 * 60 * 1000 })
      throw createError({ statusCode: 401, statusMessage: 'Invalid username or password.' })
    }
    attempts.delete(address)
    await createSession(event, String(user.id))
    event.context.reportUser = { id: String(user.id), username: user.username }
    return { username: user.username }
  } catch (error) {
    if ((error as { statusCode?: number }).statusCode === 401) throw error
    const code = (error as { code?: unknown })?.code
    console.error('Login database unavailable', { code: typeof code === 'string' ? code : 'UNKNOWN' })
    const reason = !process.env.AUTH_DATABASE_URL ? 'CONFIG_MISSING' : typeof code === 'string' && /^[A-Z0-9_]{1,32}$/.test(code) ? code : 'UNKNOWN'
    throw createError({ statusCode: 503, statusMessage: import.meta.dev ? `Authentication service unavailable (${reason}).` : 'Authentication service unavailable.' })
  }
})

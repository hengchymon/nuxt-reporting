import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import pg from 'pg'
import type { H3Event } from 'h3'

const scrypt = promisify(scryptCallback)
const cookieName = 'report_session'
let pool: pg.Pool | undefined
export function authPool() {
  if (!process.env.AUTH_DATABASE_URL) throw new Error('AUTH_DATABASE_URL is not configured')
  return pool ??= new pg.Pool({ connectionString: process.env.AUTH_DATABASE_URL, max: 5, connectionTimeoutMillis: 5000 })
}
function hashToken(token: string) { return createHash('sha256').update(token).digest('hex') }
export async function verifyPassword(password: string, encoded: string) {
  const [algorithm, saltHex, hashHex] = encoded.split(':')
  if (algorithm !== 'scrypt' || !/^[0-9a-f]{32}$/.test(saltHex ?? '') || !/^[0-9a-f]{128}$/.test(hashHex ?? '')) return false
  const expected = Buffer.from(hashHex, 'hex')
  const actual = await scrypt(password, Buffer.from(saltHex, 'hex'), 64) as Buffer
  return timingSafeEqual(actual, expected)
}
export async function sessionUser(event: H3Event) {
  const token = getCookie(event, cookieName)
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return null
  const result = await authPool().query(
    'SELECT u.id, u.username, u.is_admin, r.name AS role_name FROM reporting_sessions s JOIN reporting_users u ON u.id = s.user_id LEFT JOIN reporting_roles r ON r.id = u.role_id WHERE s.token_hash = $1 AND s.expires_at > now() AND u.active = true',
    [hashToken(token)]
  )
  return result.rows[0] ? { id: String(result.rows[0].id), username: result.rows[0].username as string, isAdmin: result.rows[0].is_admin === true, roleName: result.rows[0].role_name as string | null } : null
}
export async function createSession(event: H3Event, userId: string) {
  const old = getCookie(event, cookieName)
  if (old && /^[0-9a-f]{64}$/.test(old)) await authPool().query('DELETE FROM reporting_sessions WHERE token_hash = $1', [hashToken(old)])
  const token = randomBytes(32).toString('hex')
  await authPool().query("INSERT INTO reporting_sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + interval '8 hours')", [hashToken(token), userId])
  setCookie(event, cookieName, token, { httpOnly: true, secure: !import.meta.dev, sameSite: 'strict', path: '/', maxAge: 8 * 60 * 60 })
}
export async function deleteSession(event: H3Event) {
  const token = getCookie(event, cookieName)
  if (token && /^[0-9a-f]{64}$/.test(token)) await authPool().query('DELETE FROM reporting_sessions WHERE token_hash = $1', [hashToken(token)])
  deleteCookie(event, cookieName, { path: '/' })
}

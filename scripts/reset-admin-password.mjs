import { randomBytes, scryptSync } from 'node:crypto'
import { createInterface } from 'node:readline/promises'
import pg from 'pg'

if (!process.env.AUTH_DATABASE_URL) {
  try { process.loadEnvFile('.env') } catch {}
}
if (!process.env.AUTH_DATABASE_URL) throw new Error('Set AUTH_DATABASE_URL in .env or the environment.')
if (!process.stdin.isTTY) throw new Error('Run this script in an interactive terminal.')
const reader = createInterface({ input: process.stdin, output: process.stdout })
const username = (await reader.question('Username: ')).trim().toLowerCase()
reader.close()
if (!/^[a-z0-9._-]{3,64}$/.test(username)) throw new Error('Invalid username.')
process.stdout.write('New password (input hidden): ')
process.stdin.setRawMode(true)
process.stdin.resume()
const password = await new Promise((resolve, reject) => {
  let value = ''
  function cleanup() { process.stdin.off('data', onData); process.stdin.setRawMode(false); process.stdin.pause(); process.stdout.write('\n') }
  function onData(data) {
    const text = data.toString('utf8')
    if (text === '\u0003') { cleanup(); reject(new Error('Cancelled.')); return }
    if (text === '\r' || text === '\n') { cleanup(); resolve(value); return }
    if (text === '\u007f' || text === '\b') { value = value.slice(0, -1); return }
    value += text
  }
  process.stdin.on('data', onData)
})
if (password.length < 4 || password.length > 1024) throw new Error('Password must contain 4–1024 characters.')
const salt = randomBytes(16)
const encoded = `scrypt:${salt.toString('hex')}:${scryptSync(password, salt, 64).toString('hex')}`
const pool = new pg.Pool({ connectionString: process.env.AUTH_DATABASE_URL, connectionTimeoutMillis: 5000 })
const client = await pool.connect()
try {
  await client.query('BEGIN')
  const result = await client.query('UPDATE reporting_users SET password_hash = $1 WHERE username = $2 RETURNING id', [encoded, username])
  if (!result.rowCount) throw new Error('User not found.')
  await client.query('DELETE FROM reporting_sessions WHERE user_id = $1', [result.rows[0].id])
  await client.query('COMMIT')
  console.log('Password updated; existing sessions were signed out.')
} catch (error) {
  await client.query('ROLLBACK')
  throw error
} finally { client.release(); await pool.end() }

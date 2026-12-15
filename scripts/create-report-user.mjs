import { randomBytes, scryptSync } from 'node:crypto'
import { createInterface } from 'node:readline/promises'
import pg from 'pg'

if (!process.env.AUTH_DATABASE_URL) throw new Error('Set AUTH_DATABASE_URL before running this script.')
if (!process.stdin.isTTY) throw new Error('Run this script in an interactive terminal.')
const reader = createInterface({ input: process.stdin, output: process.stdout })
const username = (await reader.question('Username: ')).trim().toLowerCase()
if (!/^[a-z0-9._-]{3,64}$/.test(username)) { reader.close(); throw new Error('Use 3–64 letters, numbers, dots, underscores, or hyphens.') }
reader.close()
process.stdout.write('Password (input hidden): ')
process.stdin.setRawMode(true)
process.stdin.resume()
const password = await new Promise((resolve, reject) => {
  let value = ''
  function onData(data) {
    const text = data.toString('utf8')
    if (text === '\u0003') { cleanup(); reject(new Error('Cancelled.')); return }
    if (text === '\r' || text === '\n') { cleanup(); resolve(value); return }
    if (text === '\u007f' || text === '\b') { value = value.slice(0, -1); return }
    value += text
  }
  function cleanup() { process.stdin.off('data', onData); process.stdin.setRawMode(false); process.stdin.pause(); process.stdout.write('\n') }
  process.stdin.on('data', onData)
})
if (password.length < 12 || password.length > 1024) throw new Error('Password must contain 12–1024 characters.')
const salt = randomBytes(16)
const hash = scryptSync(password, salt, 64)
const encoded = `scrypt:${salt.toString('hex')}:${hash.toString('hex')}`
const pool = new pg.Pool({ connectionString: process.env.AUTH_DATABASE_URL })
try {
  await pool.query('INSERT INTO reporting_users (username, password_hash) VALUES ($1, $2)', [username, encoded])
  console.log('Reporting user created.')
} finally { await pool.end() }

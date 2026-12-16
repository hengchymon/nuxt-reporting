import sql from 'mssql'
import pg from 'pg'
import { readFile } from 'node:fs/promises'

try { process.loadEnvFile('.env') } catch {}
const databaseId = process.argv[2]
if (!databaseId) throw new Error('Usage: node scripts/import-branches.mjs DATABASE_ID')
if (!process.env.AUTH_DATABASE_URL || !process.env.REPORT_DATABASES) throw new Error('Configure AUTH_DATABASE_URL and REPORT_DATABASES in .env.')
const databases = JSON.parse(process.env.REPORT_DATABASES)
if (!Array.isArray(databases)) throw new Error('Invalid REPORT_DATABASES.')
const matches = databases.filter(database => database.id === databaseId)
if (matches.length !== 1) throw new Error('Database ID must match exactly one configured reporting database.')
const database = matches[0]
const options = { encrypt: true, trustServerCertificate: database.trustServerCertificate === true }
if (database.caFile) options.cryptoCredentialsDetails = { ca: await readFile(database.caFile, 'utf8') }
const pool = new sql.ConnectionPool({ server: database.server, port: database.port, database: database.database, user: database.user, password: database.password, options, connectionTimeout: 10000, requestTimeout: 30000 })
const postgres = new pg.Pool({ connectionString: process.env.AUTH_DATABASE_URL, connectionTimeoutMillis: 5000 })
try {
  await pool.connect()
  const { recordset } = await pool.request().query('SELECT BranchCode, BranchName FROM dbo.sysBranches')
  const branches = recordset.map(row => ({ code: String(row.BranchCode ?? '').trim(), name: String(row.BranchName ?? '').trim() }))
  if (branches.some(branch => !branch.code || !branch.name) || new Set(branches.map(branch => branch.code)).size !== branches.length) throw new Error('Source branches have empty or duplicate codes or names; nothing was imported.')
  const client = await postgres.connect()
  try {
    await client.query('BEGIN')
    for (const branch of branches) {
      await client.query('INSERT INTO reporting_branches (database_id, branch_code, branch_name) VALUES ($1, $2, $3) ON CONFLICT (database_id, branch_code) DO UPDATE SET branch_name = EXCLUDED.branch_name', [databaseId, branch.code, branch.name])
    }
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally { client.release() }
  console.log(`Imported ${branches.length} branches for ${databaseId}.`)
} catch (error) {
  console.error('Branch import failed:', error.code ?? error.message)
  process.exitCode = 1
} finally {
  await pool.close()
  await postgres.end()
}

import { readFile } from 'node:fs/promises'
import sql from 'mssql'

type Database = { id: string; label: string; server: string; port: number; database: string; user: string; password: string; caFile?: string; trustServerCertificate?: boolean }
const pools = new Map<string, Promise<sql.ConnectionPool>>()
export function configuredDatabases(): Database[] {
  const config = useRuntimeConfig()
  const raw = process.env.REPORT_DATABASES
  if (!raw) return [
    { id: 'lives-cf', label: 'Lives CF', server: '192.168.1.131', port: 1433, database: 'lives.cf', user: config.sqlUser, password: config.sqlPassword, caFile: config.sqlCaFile },
    { id: 'cred', label: 'Cred', server: '192.168.1.135', port: 1433, database: 'cred', user: config.sqlUser, password: config.sqlPassword, caFile: config.sqlCaFile },
    { id: 'live', label: 'Live', server: '192.168.1.135', port: 1433, database: 'live', user: config.sqlUser, password: config.sqlPassword, caFile: config.sqlCaFile },
    { id: 'live', label: 'Live', server: '192.168.1.135', port: 1433, database: 'live', user: config.sqlUser, password: config.sqlPassword, caFile: config.sqlCaFile },
    { id: 'live', label: 'Live', server: '192.168.1.135', port: 1433, database: 'live', user: config.sqlUser, password: config.sqlPassword, caFile: config.sqlCaFile }
  ]
  let databases: Database[]
  try { databases = JSON.parse(raw) } catch { throw new Error('Invalid REPORT_DATABASES configuration') }
  if (!Array.isArray(databases) || !databases.length || databases.some(d => !d || !/^[a-zA-Z0-9_-]{1,40}$/.test(d.id) || typeof d.label !== 'string' || !d.label || typeof d.server !== 'string' || !d.server || typeof d.database !== 'string' || !d.database || typeof d.user !== 'string' || !d.user || typeof d.password !== 'string' || !d.password || !Number.isInteger(d.port) || d.port < 1 || d.port > 65535) || new Set(databases.map(d => d.id)).size !== databases.length) throw new Error('Invalid REPORT_DATABASES configuration')
  
  console.log('Configured reporting databases:', databases.map(d => ({ id: d.id, label: d.label, server: d.server, port: d.port, database: d.database })))
  return databases
}
export function getReportingPool(id?: string): Promise<sql.ConnectionPool> {
  const databases = configuredDatabases()
  const database = databases.find(d => d.id === (id || databases[0]?.id))
  if (!database) throw createError({ statusCode: 400, statusMessage: 'Unknown reporting database.' })
  let pool = pools.get(database.id)
  if (!pool) { pool = connect(database).catch(error => { pools.delete(database.id); throw error }); pools.set(database.id, pool) }
  return pool
}
async function connect(database: Database): Promise<sql.ConnectionPool> {
  const options: sql.IOptions = { encrypt: true, trustServerCertificate: database.trustServerCertificate === true }
  if (database.caFile) options.cryptoCredentialsDetails = { ca: await readFile(database.caFile, 'utf8') }
  const pool = new sql.ConnectionPool({ server: database.server, port: database.port, database: database.database, user: database.user, password: database.password, options, pool: { min: 0, max: 10, idleTimeoutMillis: 30000 }, requestTimeout: 60000 })
  pool.on('error', () => console.error('SQL reporting pool error'))
  return pool.connect()
}

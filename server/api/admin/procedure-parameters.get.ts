import sql from 'mssql'
import { getReportingPool, configuredDatabases } from '../../utils/database'

// Read metadata only. Loading filters never executes the procedure.
export default defineEventHandler(async (event) => {
  if (!event.context.reportUser?.isAdmin) throw createError({ statusCode: 403, statusMessage: 'Administrator access required.' })
  const { procedure } = getQuery(event)
  const databaseId = getRequestHeader(event, 'x-report-database')
  if (!databaseId || !configuredDatabases().some(database => database.id === databaseId) || typeof procedure !== 'string' || !/^[a-zA-Z_][a-zA-Z0-9_]{0,127}\.[a-zA-Z_][a-zA-Z0-9_]{0,127}$/.test(procedure)) throw createError({ statusCode: 400, statusMessage: 'Select a database and enter a procedure as schema.name.' })
  try {
    const pool = await getReportingPool(databaseId)
    const result = await pool.request().input('name', sql.NVarChar(257), procedure).query(`
      SELECT p.object_id, p.name, s.name AS schema_name
      FROM sys.procedures p JOIN sys.schemas s ON s.schema_id = p.schema_id
      WHERE p.object_id = OBJECT_ID(@name, 'P');
      SELECT p.name, TYPE_NAME(p.system_type_id) AS type_name, p.is_output, p.parameter_id
      FROM sys.parameters p WHERE p.object_id = OBJECT_ID(@name, 'P') AND p.parameter_id > 0
      ORDER BY p.parameter_id;
    `)
    const sets = result.recordsets as sql.IRecordSet<Record<string, unknown>>[]
    if (!sets[0]?.length) throw createError({ statusCode: 404, statusMessage: 'Procedure not found or metadata access denied.' })
    const parameters = sets[1] ?? []
    const unsupported: string[] = []
    const filters = parameters.flatMap((parameter) => {
      const name = String(parameter.name ?? '').replace(/^@/, '')
      const sqlType = String(parameter.type_name ?? '').toLowerCase()
      let type: 'text' | 'date' | 'integer' | undefined
      if (['nvarchar', 'varchar', 'nchar', 'char'].includes(sqlType)) type = 'text'
      else if (['date', 'datetime', 'datetime2', 'smalldatetime'].includes(sqlType)) type = 'date'
      else if (['int', 'smallint', 'tinyint'].includes(sqlType)) type = 'integer'
      if (!type || parameter.is_output || !/^[a-zA-Z_][a-zA-Z0-9_]{0,127}$/.test(name)) { unsupported.push(`@${name} (${sqlType || 'unknown'}${parameter.is_output ? ', output' : ''})`); return [] }
      const base = name.replace(/^p(?=[A-Z_])_?/, '') || name
      const key = base.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 40)
      if (!/^[a-zA-Z]/.test(key)) { unsupported.push(`@${name} (unsupported name)`); return [] }
      const label = base.replace(/_/g, ' ').replace(/([a-z0-9])([A-Z])/g, '$1 $2').trim()
      return [{ key, label, parameter: name, type, required: false, defaultValue: '' }]
    })
    if (parameters.length > 30 || unsupported.length) throw createError({ statusCode: 422, statusMessage: unsupported.length ? `Unsupported parameters: ${unsupported.join(', ')}.` : 'This procedure has more than 30 parameters.' })
    return { filters }
  } catch (error) {
    if ([400, 404, 422].includes((error as { statusCode?: number }).statusCode ?? 0)) throw error
    const code = (error as { code?: string }).code
    console.error('Procedure metadata lookup failed', { databaseId, code })
    const message = code === 'ELOGIN' ? 'The selected database rejected its SQL Server login. Check its username and password.'
      : code === 'ETIMEOUT' || code === 'ESOCKET' || code === 'ECONNCLOSED' ? 'Cannot reach the selected database. Check the server, port, and network connection.'
        : 'Unable to read procedure parameters. Check the selected database connection and metadata permissions.'
    throw createError({ statusCode: 503, statusMessage: message })
  }
})

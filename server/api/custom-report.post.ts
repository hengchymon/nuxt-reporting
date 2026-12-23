import sql from 'mssql'
import { authPool } from '../utils/auth'
import { getReportingPool } from '../utils/database'
import { validateCustomDefinition } from '../utils/custom-report'
export default defineEventHandler(async event => {
  if (!event.context.reportUser?.isAdmin) throw createError({ statusCode: 403, statusMessage: 'Administrator access required for configured reports.' })
  const body = await readBody<unknown>(event)
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw createError({ statusCode: 400, statusMessage: 'Invalid request.' })
  const { reportKey, values } = body as Record<string, unknown>
  const databaseId = getRequestHeader(event, 'x-report-database')
  if (typeof reportKey !== 'string' || !databaseId || !values || typeof values !== 'object' || Array.isArray(values)) throw createError({ statusCode: 400, statusMessage: 'Select a report and database.' })
  const result = await authPool().query(`SELECT c.procedure_name,c.filters FROM reporting_custom_reports c JOIN reporting_reports r ON r.report_key=c.report_key AND r.active JOIN reporting_modules m ON m.module_key=r.module_key AND m.active WHERE c.report_key=$1 AND c.database_id IN ($2, '*') ORDER BY (c.database_id=$2) DESC LIMIT 1`, [reportKey, databaseId])
  if (!result.rowCount) throw createError({ statusCode: 404, statusMessage: 'Report definition not found.' })
  const definition = validateCustomDefinition({ reportKey, databaseId, procedureName: result.rows[0].procedure_name, filters: result.rows[0].filters })
  event.context.auditTarget = 'report:' + reportKey
  const fields = values as Record<string, unknown>
  const inputs = definition.filters.map(f => {
    const raw = fields[f.key]
    if (typeof raw !== 'string' || raw.length > 255 || (f.required && !raw.trim())) throw createError({ statusCode: 400, statusMessage: `Enter a valid ${f.label}.` })
    if (f.type === 'date' && raw && (!/^\d{4}-\d{2}-\d{2}$/.test(raw) || Number.isNaN(Date.parse(raw)) || new Date(raw).toISOString().slice(0,10) !== raw)) throw createError({ statusCode: 400, statusMessage: `Enter a valid ${f.label}.` })
    if (f.type === 'integer' && raw && (!/^-?\d+$/.test(raw) || Number(raw) < -2147483648 || Number(raw) > 2147483647)) throw createError({ statusCode: 400, statusMessage: `Enter a valid ${f.label}.` })
    return { ...f, value: raw }
  })
  try {
    const pool = await getReportingPool(databaseId)
    const request = pool.request()
    for (const f of inputs) {
      if (f.type === 'date') request.input(f.parameter, sql.Date, f.value ? new Date(f.value + 'T00:00:00.000Z') : null)
      else if (f.type === 'integer') request.input(f.parameter, sql.Int, f.value ? Number(f.value) : null)
      else request.input(f.parameter, sql.NVarChar(255), f.value)
    }
    const output = await request.execute(definition.procedureName)
    const rows = output.recordset ?? []
    const columns = Object.keys(rows.columns ?? {})
    const dateColumns = columns.filter(key => rows.some(row => row[key] instanceof Date))
    return { columns, dateColumns, rows: rows.map(row => Object.fromEntries(columns.map(key => { const value = row[key]; return [key, value instanceof Date ? value.toISOString() : typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? value : null] }))) }
  } catch (error) {
    console.error('Configured report failed', { code: (error as {code?: string}).code, number: (error as {number?: number}).number })
    throw createError({ statusCode: 503, statusMessage: 'Report execution failed. Check the procedure and its parameters in the server log.' })
  }
})

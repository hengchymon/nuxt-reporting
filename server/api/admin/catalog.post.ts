import { authPool } from '../../utils/auth'
import { catalogInput } from '../../utils/catalog-validation'
export default defineEventHandler(async (event) => {
  if (!event.context.reportUser?.isAdmin) throw createError({ statusCode: 403, statusMessage: 'Administrator access required.' })
  const input = catalogInput(await readBody<unknown>(event))
  event.context.auditTarget = 'report:' + input.key
  try {
    const result = await authPool().query(
      'INSERT INTO reporting_reports (report_key, display_name, description, module_key, active) SELECT $1,$2,$3,module_key,$5 FROM reporting_modules WHERE module_key=$4 AND active RETURNING report_key,display_name,description,module_key,active',
      [input.key, input.name, input.description, input.module, input.active]
    )
    if (!result.rowCount) throw createError({ statusCode: 400, statusMessage: 'Module is not available.' })
    return { report: result.rows[0] }
  } catch (error) {
    if ((error as { statusCode?: number }).statusCode === 400) throw error
    if ((error as { code?: string }).code === '23505') throw createError({ statusCode: 409, statusMessage: 'Report key already exists.' })
    console.error('Catalog create failed', { code: (error as { code?: string }).code })
    throw createError({ statusCode: 503, statusMessage: 'Unable to create report.' })
  }
})

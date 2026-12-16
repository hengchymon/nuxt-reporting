import { authPool } from '../../utils/auth'
import { catalogInput } from '../../utils/catalog-validation'
export default defineEventHandler(async (event) => {
  if (!event.context.reportUser?.isAdmin) throw createError({ statusCode: 403, statusMessage: 'Administrator access required.' })
  const input = catalogInput(await readBody<unknown>(event))
  event.context.auditTarget = 'report:' + input.key
  try {
    const result = await authPool().query(
      'UPDATE reporting_reports r SET display_name=$2, description=$3, module_key=m.module_key, active=$5 FROM reporting_modules m WHERE r.report_key=$1 AND r.removed_at IS NULL AND m.module_key=$4 AND m.active RETURNING r.report_key,r.display_name,r.description,r.module_key,r.active,r.removed_at',
      [input.key, input.name, input.description, input.module, input.active]
    )
    if (!result.rowCount) throw createError({ statusCode: 404, statusMessage: 'Report or module not found.' })
    return { report: result.rows[0] }
  } catch (error) {
    if ((error as { statusCode?: number }).statusCode === 404) throw error
    console.error('Catalog update failed', { code: (error as { code?: string }).code })
    throw createError({ statusCode: 503, statusMessage: 'Unable to update report.' })
  }
})

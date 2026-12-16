import { authPool } from '../../utils/auth'
export default defineEventHandler(async (event) => {
  if (!event.context.reportUser?.isAdmin) throw createError({ statusCode: 403, statusMessage: 'Administrator access required.' })
  try {
    const [modules, reports] = await Promise.all([
      authPool().query('SELECT module_key, display_name FROM reporting_modules WHERE active ORDER BY display_name'),
      authPool().query('SELECT report_key, display_name, description, module_key, active, removed_at FROM reporting_reports ORDER BY display_name')
    ])
    return { modules: modules.rows, reports: reports.rows }
  } catch (error) {
    console.error('Catalog administration load failed', { code: (error as { code?: string }).code })
    throw createError({ statusCode: 503, statusMessage: 'Unable to load the report catalog.' })
  }
})

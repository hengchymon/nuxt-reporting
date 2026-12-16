import { authPool } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  if (!event.context.reportUser?.isAdmin) throw createError({ statusCode: 403, statusMessage: 'Administrator access required.' })
  const query = getQuery(event)
  const page = query.page ?? '1'
  const username = query.username ?? ''
  const report = query.report ?? ''
  if (typeof page !== 'string' || !/^[1-9]\d{0,4}$/.test(page) || typeof username !== 'string' || username.length > 64 || typeof report !== 'string' || report.length > 100) throw createError({ statusCode: 400, statusMessage: 'Invalid export history filters.' })
  const size = 50
  try {
    const result = await authPool().query(
      `SELECT id::text, prepared_at, username, report_key, report_name, database_id, row_count::text, file_name
       FROM reporting_export_history
       WHERE ($1::text = '' OR strpos(lower(username), lower($1)) > 0)
         AND ($2::text = '' OR strpos(lower(report_name), lower($2)) > 0 OR strpos(lower(report_key), lower($2)) > 0)
       ORDER BY prepared_at DESC, id DESC LIMIT $3 OFFSET $4`,
      [username.trim(), report.trim(), size + 1, (Number(page) - 1) * size]
    )
    return { rows: result.rows.slice(0, size), page: Number(page), hasMore: result.rows.length > size }
  } catch (error) {
    console.error('Export history query failed', { code: (error as { code?: string }).code })
    throw createError({ statusCode: 503, statusMessage: 'Unable to load export history.' })
  }
})

import { authPool } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  if (!event.context.reportUser?.isAdmin) throw createError({ statusCode: 403, statusMessage: 'Administrator access required.' })
  const query = getQuery(event)
  const pageText = query.page === undefined ? '1' : query.page
  const action = query.action === undefined ? '' : query.action
  const username = query.username === undefined ? '' : query.username
  if (typeof pageText !== 'string' || !/^[1-9]\d{0,4}$/.test(pageText) || typeof action !== 'string' || !['', 'login', 'logout', 'report', 'export', 'admin_change'].includes(action) || typeof username !== 'string' || username.length > 64) throw createError({ statusCode: 400, statusMessage: 'Invalid audit filters.' })
  const page = Number(pageText)
  const size = 50
  try {
    // Fetch one extra row so browsing does not require an expensive full count.
    const result = await authPool().query(
      `SELECT id::text, occurred_at, username, action, resource, target, database_id, http_status, outcome, client_address
       FROM reporting_audit_logs
       WHERE ($1::text = '' OR action = $1) AND ($2::text = '' OR strpos(lower(COALESCE(username,'')), lower($2)) > 0)
       ORDER BY occurred_at DESC, id DESC LIMIT $3 OFFSET $4`,
      [action, username.trim(), size + 1, (page - 1) * size]
    )
    return { rows: result.rows.slice(0, size), page, hasMore: result.rows.length > size }
  } catch (error) {
    console.error('Audit log query failed', { code: (error as { code?: string }).code })
    throw createError({ statusCode: 503, statusMessage: 'Unable to load audit logs.' })
  }
})

import { authPool } from '../utils/auth'

// Capture only fixed route names and outcomes. Never persist bodies, query
// strings, session cookies, passwords, or report rows.
export default defineEventHandler((event) => {
  const path = getRequestURL(event).pathname
  const method = event.method.toUpperCase()
  let action = ''
  if (path === '/api/auth/login' && method === 'POST') action = 'login'
  else if (path === '/api/auth/logout' && method === 'POST') action = 'logout'
  else if (path === '/api/exports' && method === 'POST') action = 'export'
  else if (path === '/api/custom-report' && method === 'POST') action = 'report'
  else if (/^\/api\/reports\/[a-z0-9-]+$/.test(path) && ['GET', 'POST'].includes(method)) action = 'report'
  else if (/^\/api\/admin\/[a-z0-9-]+$/.test(path) && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) action = 'admin_change'
  if (!action) return
  const rawDatabase = getRequestHeader(event, 'x-report-database')
  const databaseId = rawDatabase && /^[a-zA-Z0-9_-]{1,40}$/.test(rawDatabase) ? rawDatabase : null
  const clientAddress = event.node.req.socket.remoteAddress?.slice(0, 64) ?? null
  event.node.res.once('finish', () => {
    const status = event.node.res.statusCode
    const actor = event.context.reportUser as { id?: string; username?: string } | null | undefined
    const attempted = event.context.auditUsername as string | undefined
    const target = typeof event.context.auditTarget === 'string' ? event.context.auditTarget.slice(0, 160) : null
    const outcome = status >= 200 && status < 400 ? 'success' : status === 401 || status === 403 ? 'denied' : status >= 500 ? 'error' : 'invalid'
    try {
      void authPool().query(
        'INSERT INTO reporting_audit_logs (user_id, username, action, resource, target, database_id, http_status, outcome, client_address) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)',
        [actor?.id ?? null, actor?.username ?? attempted ?? null, action, path, target, databaseId, status, outcome, clientAddress]
      ).catch(() => console.error('Audit log write failed'))
    } catch { console.error('Audit log write failed') }
  })
})

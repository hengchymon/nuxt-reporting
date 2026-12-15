import { sessionUser } from '../utils/auth'

export default defineEventHandler(async (event) => {
  const path = getRequestURL(event).pathname
  if (!path.startsWith('/api/')) return
  setResponseHeader(event, 'Cache-Control', 'no-store')
  if (!['GET', 'HEAD', 'OPTIONS'].includes(event.method)) {
    const origin = getRequestHeader(event, 'origin')
    if (origin) {
      try {
        if (new URL(origin).host !== getRequestHost(event)) throw new Error('origin mismatch')
      } catch { throw createError({ statusCode: 403, statusMessage: 'Invalid request origin.' }) }
    }
  }
  if (path === '/api/auth/login' || path === '/api/health') return
  try {
    const user = await sessionUser(event)
    if (path === '/api/auth/session') { event.context.reportUser = user; return }
    if (!user) throw createError({ statusCode: 401, statusMessage: 'Sign in required.' })
    event.context.reportUser = user
  } catch (error) {
    if ((error as { statusCode?: number }).statusCode === 401) throw error
    console.error('Authentication service unavailable')
    throw createError({ statusCode: 503, statusMessage: 'Authentication service unavailable.' })
  }
})

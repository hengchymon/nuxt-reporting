import { authPool } from '../../utils/auth'
export default defineEventHandler(async event => {
  if (!event.context.reportUser?.isAdmin) throw createError({ statusCode: 403, statusMessage: 'Administrator access required.' })
  const query = getQuery(event)
  const page = query.page ?? '1'
  const username = query.username ?? ''
  if (typeof page !== 'string' || !/^[1-9]\d{0,4}$/.test(page) || typeof username !== 'string' || username.length > 64) throw createError({ statusCode: 400, statusMessage: 'Invalid filters.' })
  const size = 50
  try {
    const result = await authPool().query(`SELECT u.id::text AS user_id,u.username,u.is_admin,r.name AS role_name,
      count(*)::int AS session_count,min(s.created_at) AS first_login,max(s.created_at) AS latest_login,max(s.expires_at) AS latest_expiry
      FROM reporting_sessions s JOIN reporting_users u ON u.id=s.user_id AND u.active
      LEFT JOIN reporting_roles r ON r.id=u.role_id
      WHERE s.expires_at > now() AND ($1::text = '' OR strpos(lower(u.username),lower($1)) > 0)
      GROUP BY u.id,u.username,u.is_admin,r.name ORDER BY max(s.created_at) DESC,u.id
      LIMIT $2 OFFSET $3`, [username.trim(),size+1,(Number(page)-1)*size])
    return { users: result.rows.slice(0,size), hasMore: result.rows.length > size }
  } catch (error) {
    console.error('Active login list failed', {code:(error as {code?:string}).code})
    throw createError({statusCode:503,statusMessage:'Unable to load active logins.'})
  }
})

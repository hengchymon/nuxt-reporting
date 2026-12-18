import { authPool } from '../utils/auth'
import { filterPreferenceScope } from '../utils/filter-preferences'
export default defineEventHandler(async event => {
  const scope = await filterPreferenceScope(event, getQuery(event).reportKey)
  const result = await authPool().query('SELECT filters FROM reporting_filter_preferences WHERE user_id=$1 AND database_id=$2 AND report_key=$3', [scope.userId, scope.database, scope.reportKey])
  return { filters: result.rows[0]?.filters ?? null }
})

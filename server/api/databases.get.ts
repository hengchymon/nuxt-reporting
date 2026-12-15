import { configuredDatabases } from '../utils/database'
export default defineEventHandler((event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return configuredDatabases().map(({ id, label }) => ({ id, label }))
})

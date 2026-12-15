export default defineEventHandler((event) => ({ user: event.context.reportUser ?? null }))

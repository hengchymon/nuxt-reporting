export default defineNuxtRouteMiddleware(async (to) => {
  if (to.path === '/login') return
  const requestFetch = useRequestFetch()
  try {
    const session = await requestFetch<{ user: { username: string } | null }>('/api/auth/session')
    if (!session.user) return navigateTo('/login')
  } catch {
    return navigateTo('/login')
  }
})

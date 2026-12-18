import type { Ref } from 'vue'

export function useRememberReportFilters(reportKey: string, fields: Record<string, unknown>, ready?: Ref<boolean>, keys?: readonly string[]) {
  const database = useState('report-database', () => '')
  const initialized = ref(false)
  let disposed = false
  let stopWatching: (() => void) | undefined
  onBeforeUnmount(() => { disposed = true; stopWatching?.() })
  onMounted(async () => {
    try {
      const session = await $fetch<{ user: { id: string } | null }>('/api/auth/session', { retry: 0, cache: 'no-store' })
      if (!session.user || disposed) return
      const userId = session.user.id
      stopWatching = watch([database, () => ready?.value ?? true], ([databaseId, isReady], _old, onCleanup) => {
        initialized.value = false
        if (!databaseId || !isReady || disposed) return
        const storageKey = `report-filters:v1:${encodeURIComponent(userId)}:${encodeURIComponent(databaseId)}:${encodeURIComponent(reportKey)}`
        const controller = new AbortController()
        let suppress = false
        let revision = 0
        let timer: ReturnType<typeof setTimeout> | undefined
        let pending: Record<string, string> | null = null
        let chain: Promise<unknown> = Promise.resolve()
        function apply(saved: unknown) {
          if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return false
          suppress = true
          for (const key of keys ?? Object.keys(fields)) {
            const value = (saved as Record<string, unknown>)[key]
            if (typeof value === 'string' && value.length <= 1024) fields[key] = value
          }
          suppress = false
          return true
        }
        let cached: unknown = null
        try { const raw = localStorage.getItem(storageKey); cached = raw ? JSON.parse(raw) : null; apply(cached) } catch { /* Local cache is optional. */ }
        function snapshot() { return Object.fromEntries(Object.entries(fields).filter(([, value]) => typeof value === 'string')) as Record<string, string> }
        function flush() {
          if (timer) clearTimeout(timer)
          timer = undefined
          const values = pending
          pending = null
          if (!values) return
          chain = chain.catch(() => {}).then(() => $fetch('/api/filter-preferences', {
            method: 'PUT', headers: { 'x-report-database': databaseId },
            body: { reportKey, userId, filters: values }, retry: 0, keepalive: true
          })).catch(() => { /* Keep the browser cache when the server is unavailable. */ })
        }
        function schedule() {
          pending = snapshot()
          try { localStorage.setItem(storageKey, JSON.stringify(pending)) } catch { /* Storage is optional. */ }
          if (timer) clearTimeout(timer)
          timer = setTimeout(flush, 400)
        }
        const stopFields = watch(fields, () => { if (!suppress) { revision++; schedule() } }, { deep: true, flush: 'sync' })
        onCleanup(() => { controller.abort(); stopFields(); flush() })
        void $fetch<{filters: Record<string, string> | null}>('/api/filter-preferences', {
          query: { reportKey }, headers: { 'x-report-database': databaseId }, signal: controller.signal, retry: 0, cache: 'no-store'
        }).then(result => {
          if (controller.signal.aborted || revision !== 0) return
          if (result.filters) {
            apply(result.filters)
            try { localStorage.setItem(storageKey, JSON.stringify(result.filters)) } catch { /* Storage is optional. */ }
          } else if (cached && typeof cached === 'object' && !Array.isArray(cached)) schedule()
        }).catch(() => { /* Keep the existing browser cache. */ })
        initialized.value = true
      }, { immediate: true })
    } catch { /* Report filters remain usable when preferences cannot be loaded. */ }
  })
  return { initialized }
}

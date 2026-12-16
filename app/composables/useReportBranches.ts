export function useReportBranches(report: string) {
  const database = useState('report-database', () => '')
  const branchAccess = ref<{ isAdmin: boolean; branches: { code: string; name: string }[] } | null>(null)
  const branchError = ref('')
  onMounted(() => {
    watch(database, async (id, _old, onCleanup) => {
      branchAccess.value = null
      branchError.value = ''
      if (!id) return
      const controller = new AbortController()
      onCleanup(() => controller.abort())
      try {
        const access = await $fetch<{ isAdmin: boolean; branches: { code: string; name: string }[] }>('/api/auth/report-branches', { headers: { 'x-report-database': id }, query: { report }, signal: controller.signal, retry: 0 })
        if (!controller.signal.aborted) branchAccess.value = access
      } catch {
        if (!controller.signal.aborted) branchError.value = 'Unable to load assigned branches.'
      }
    }, { immediate: true })
  })
  const defaultBranch = computed(() => branchAccess.value?.isAdmin ? 'ALL' : branchAccess.value?.branches[0]?.code ?? '')
  return { branchAccess, branchError, defaultBranch }
}

<script setup lang="ts">
defineProps<{ embedded?: boolean }>()
useSeoMeta({ title: 'Audit logs | Master Tool Reports' })
type AuditRow = { id: string; occurred_at: string; username: string | null; action: string; resource: string; target: string | null; database_id: string | null; http_status: number; outcome: string; client_address: string | null }
type AuditResult = { rows: AuditRow[]; page: number; hasMore: boolean }
const username = ref('')
const action = ref('')
const appliedUsername = ref('')
const appliedAction = ref('')
const page = ref(1)
const result = shallowRef<AuditResult | null>(null)
const busy = ref(false)
const errorMessage = ref('')
async function load() {
  if (busy.value) return
  busy.value = true
  errorMessage.value = ''
  try {
    result.value = await $fetch<AuditResult>('/api/admin/audit-logs', { query: { page: page.value, username: appliedUsername.value, action: appliedAction.value }, retry: 0, cache: 'no-store' })
  } catch {
    result.value = null
    errorMessage.value = 'Unable to load audit logs. Administrator access is required.'
  } finally { busy.value = false }
}
function applyFilters() {
  appliedUsername.value = username.value.trim()
  appliedAction.value = action.value
  page.value = 1
  void load()
}
function goToPage(next: number) {
  if (busy.value || next < 1 || (next > page.value && !result.value?.hasMore)) return
  page.value = next
  void load()
}
function formatTime(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('en-GB', { dateStyle: 'short', timeStyle: 'medium' }).format(date)
}
const labels: Record<string, string> = { login: 'Sign in', logout: 'Sign out', report: 'Report', export: 'Excel export', admin_change: 'Administration' }
onMounted(load)
</script>
<template>
  <section class="audit">
    <header class="hero branded-header"><span class="banner-brand" aria-label="CRED Finance Ltd."><span class="banner-logo" aria-hidden="true"></span><span>CRED FINANCE LTD.</span></span><h1>Audit logs</h1><p>Review sign-ins, report requests, and administration changes.</p></header>
    <section class="panel">
      <form class="filters" @submit.prevent="applyFilters">
        <label>Username<input v-model="username" maxlength="64" placeholder="All users"></label>
        <label>Action<select v-model="action"><option value="">All actions</option><option value="login">Sign in</option><option value="logout">Sign out</option><option value="report">Report</option><option value="export">Excel export</option><option value="admin_change">Administration</option></select></label>
        <button type="submit" :disabled="busy">Search</button>
      </form>
      <p class="help">Times use your browser’s local time. Excel exports are recorded when the file is prepared.</p>
    </section>
    <section class="panel">
      <div class="heading"><h2>Activity</h2><button type="button" class="secondary" :disabled="busy" @click="load">Refresh</button></div>
      <p v-if="errorMessage" class="error" role="alert">{{ errorMessage }}</p>
      <p v-else-if="busy && !result" role="status">Loading audit logs…</p>
      <p v-else-if="result && !result.rows.length">No audit logs match these filters.</p>
      <div v-else-if="result" class="table-wrap">
        <table>
          <thead><tr><th>Time</th><th>User</th><th>Action</th><th>Resource</th><th>Target</th><th>Database</th><th>Outcome</th><th>IP address</th></tr></thead>
          <tbody><tr v-for="row in result.rows" :key="row.id">
            <td>{{ formatTime(row.occurred_at) }}</td><td>{{ row.username || '—' }}</td><td>{{ labels[row.action] || row.action }}</td>
            <td>{{ row.resource }}</td><td>{{ row.target || '—' }}</td><td>{{ row.database_id || '—' }}</td>
            <td>{{ row.outcome }} ({{ row.http_status }})</td><td>{{ row.client_address || '—' }}</td>
          </tr></tbody>
        </table>
      </div>
      <div v-if="result" class="paging"><button type="button" class="secondary" :disabled="busy || page <= 1" @click="goToPage(page - 1)">Previous</button><span>Page {{ page }}</span><button type="button" class="secondary" :disabled="busy || !result.hasMore" @click="goToPage(page + 1)">Next</button></div>
    </section>
  </section>
</template>
<style scoped>
.audit { display: grid; gap: 12px; }
.hero { padding: 22px 26px; border-radius: 12px; color: white; background: linear-gradient(110deg, #102a38, #13584f); }
h1 { margin: 0 0 8px; font-size: 1.6rem; } .hero p { margin: 0; }
.panel { padding: 18px; border: 1px solid #d8e2e7; border-radius: 10px; background: white; }
.filters { display: flex; align-items: end; flex-wrap: wrap; gap: 12px; }
label { display: grid; gap: 6px; flex: 1 1 180px; font-weight: 700; font-size: .85rem; }
input, select { min-height: 36px; width: 100%; padding: 6px 10px; border: 1px solid #8ca4ac; border-radius: 8px; background: white; color: #15283a; font: inherit; font-weight: 400; }
button { min-height: 36px; padding: 8px 14px; border: 1px solid #126457; border-radius: 8px; color: white; background: #126457; font: inherit; font-weight: 700; cursor: pointer; }
button:disabled { opacity: .55; cursor: default; } .secondary { color: #15283a; background: white; border-color: #8ca4ac; }
.help { margin: 12px 0 0; color: #526875; font-size: .8rem; } .error { color: #b42318; }
.heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; } h2 { margin: 0; font-size: 1rem; }
.table-wrap { overflow-x: auto; margin-top: 14px; } table { width: 100%; border-collapse: collapse; font-size: .85rem; }
th, td { padding: 9px; border-bottom: 1px solid #d8e2e7; text-align: left; vertical-align: top; } th { background: #eef5f4; white-space: nowrap; }
.paging { display: flex; justify-content: flex-end; align-items: center; gap: 10px; margin-top: 14px; }
</style>

<script setup lang="ts">
defineProps<{ embedded?: boolean }>()
useSeoMeta({ title: 'Export history | Master Tool Reports' })
type ExportRow = { id: string; prepared_at: string; username: string; report_name: string; database_id: string; row_count: string; file_name: string }
type ExportResult = { rows: ExportRow[]; hasMore: boolean }
const username = ref('')
const report = ref('')
const appliedUsername = ref('')
const appliedReport = ref('')
const page = ref(1)
const result = shallowRef<ExportResult | null>(null)
const busy = ref(false)
const errorMessage = ref('')
async function load() {
  if (busy.value) return
  busy.value = true
  errorMessage.value = ''
  try {
    result.value = await $fetch<ExportResult>('/api/admin/export-history', { query: { page: page.value, username: appliedUsername.value, report: appliedReport.value }, retry: 0, cache: 'no-store' })
  } catch {
    result.value = null
    errorMessage.value = 'Unable to load export history. Administrator access is required.'
  } finally { busy.value = false }
}
function applyFilters() { appliedUsername.value = username.value.trim(); appliedReport.value = report.value.trim(); page.value = 1; void load() }
function goToPage(next: number) { if (busy.value || next < 1 || (next > page.value && !result.value?.hasMore)) return; page.value = next; void load() }
function formatTime(value: string) { const date = new Date(value); return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('en-GB', { dateStyle: 'short', timeStyle: 'medium' }).format(date) }
onMounted(load)
</script>
<template>
  <section class="history">
    <header class="hero branded-header"><span class="banner-brand" aria-label="CRED Finance Ltd."><span class="banner-logo" aria-hidden="true"></span><span>CRED FINANCE LTD.</span></span><h1>Export history</h1><p>Review Excel files prepared by users.</p></header>
    <section class="panel">
      <form class="filters" @submit.prevent="applyFilters">
        <label>Username<input v-model="username" maxlength="64" placeholder="All users"></label>
        <label>Report<input v-model="report" maxlength="100" placeholder="All reports"></label>
        <button type="submit" :disabled="busy">Search</button>
      </form>
      <p class="help">Times use your browser’s local time. Prepared means the Excel file was generated; the browser cannot confirm whether it was saved. Row counts are reported by the browser.</p>
    </section>
    <section class="panel">
      <div class="heading"><h2>Prepared exports</h2><button type="button" class="secondary" :disabled="busy" @click="load">Refresh</button></div>
      <p v-if="errorMessage" class="error" role="alert">{{ errorMessage }}</p>
      <p v-else-if="busy && !result" role="status">Loading export history…</p>
      <p v-else-if="result && !result.rows.length">No exports match these filters.</p>
      <div v-else-if="result" class="table-wrap"><table>
        <thead><tr><th>Time</th><th>User</th><th>Report</th><th>Database</th><th>Rows</th><th>File</th><th>Status</th></tr></thead>
        <tbody><tr v-for="row in result.rows" :key="row.id"><td>{{ formatTime(row.prepared_at) }}</td><td>{{ row.username }}</td><td>{{ row.report_name }}</td><td>{{ row.database_id }}</td><td>{{ row.row_count }}</td><td>{{ row.file_name }}</td><td>Prepared</td></tr></tbody>
      </table></div>
      <div v-if="result" class="paging"><button type="button" class="secondary" :disabled="busy || page <= 1" @click="goToPage(page - 1)">Previous</button><span>Page {{ page }}</span><button type="button" class="secondary" :disabled="busy || !result.hasMore" @click="goToPage(page + 1)">Next</button></div>
    </section>
  </section>
</template>
<style scoped>
.history { display: grid; gap: 12px; }
.hero { padding: 22px 26px; border-radius: 12px; color: white; background: linear-gradient(110deg, #102a38, #13584f); }
h1 { margin: 0 0 8px; font-size: 1.6rem; } .hero p { margin: 0; }
.panel { padding: 18px; border: 1px solid #d8e2e7; border-radius: 10px; background: white; }
.filters { display: flex; align-items: end; flex-wrap: wrap; gap: 12px; }
label { display: grid; gap: 6px; flex: 1 1 180px; font-weight: 700; font-size: .85rem; }
input { min-height: 36px; width: 100%; padding: 6px 10px; border: 1px solid #8ca4ac; border-radius: 8px; color: #15283a; font: inherit; font-weight: 400; }
button { min-height: 36px; padding: 8px 14px; border: 1px solid #126457; border-radius: 8px; color: white; background: #126457; font: inherit; font-weight: 700; cursor: pointer; }
button:disabled { opacity: .55; cursor: default; } .secondary { color: #15283a; background: white; border-color: #8ca4ac; }
.help { margin: 12px 0 0; color: #526875; font-size: .8rem; } .error { color: #b42318; }
.heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; } h2 { margin: 0; font-size: 1rem; }
.table-wrap { overflow-x: auto; margin-top: 14px; } table { width: 100%; border-collapse: collapse; font-size: .85rem; }
th, td { padding: 9px; border-bottom: 1px solid #d8e2e7; text-align: left; vertical-align: top; } th { background: #eef5f4; white-space: nowrap; }
.paging { display: flex; justify-content: flex-end; align-items: center; gap: 10px; margin-top: 14px; }
</style>

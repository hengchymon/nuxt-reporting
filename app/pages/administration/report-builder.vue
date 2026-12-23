<script setup lang="ts">
type Filter = { key: string; label: string; parameter: string; type: 'text' | 'date' | 'integer'; required: boolean; defaultValue: string }
type Report = { report_key: string; display_name: string }
const emit = defineEmits<{ saved: [] }>()
const props = defineProps<{ reports: Report[] }>()
const selectedDatabase = useState('report-database', () => '')
const key = ref('')
const procedureName = ref('')
const filters = ref<Filter[]>([])
const applyToAll = ref(false)
const message = ref('')
const busy = ref(false)
const loadingParameters = ref(false)
async function load() {
  procedureName.value = ''; filters.value = []; message.value = ''
  if (!key.value || !selectedDatabase.value) return
  const reportKey = key.value
  const databaseId = selectedDatabase.value
  try {
    const result = await $fetch<{definition: {procedure_name: string; filters: Filter[]} | null}>('/api/admin/custom-report', { query: { reportKey, databaseId } })
    if (reportKey !== key.value || databaseId !== selectedDatabase.value) return
    if (result.definition) { procedureName.value = result.definition.procedure_name; filters.value = result.definition.filters }
  } catch { if (reportKey === key.value && databaseId === selectedDatabase.value) message.value = 'Unable to load the report definition.' }
}
watch([key, selectedDatabase], load)
function selectReport(reportKey: string) {
  if (key.value === reportKey) void load()
  else key.value = reportKey
}
function removeReport(reportKey: string) { if (key.value === reportKey) key.value = '' }
defineExpose({ selectReport, removeReport })
function addFilter() { filters.value.push({ key: '', label: '', parameter: '', type: 'text', required: false, defaultValue: '' }) }
async function loadParameters() {
  if (loadingParameters.value || !selectedDatabase.value || !procedureName.value.trim()) return
  loadingParameters.value = true
  message.value = ''
  const database = selectedDatabase.value
  const procedure = procedureName.value.trim()
  try {
    const result = await $fetch<{ filters: Filter[] }>('/api/admin/procedure-parameters', { query: { procedure }, headers: { 'x-report-database': database }, retry: 0 })
    if (database !== selectedDatabase.value || procedure !== procedureName.value.trim()) return
    const existing = new Map(filters.value.map(filter => [filter.parameter.toLowerCase(), filter]))
    const matched = new Set(result.filters.map(filter => filter.parameter.toLowerCase()))
    const extra = filters.value.filter(filter => !matched.has(filter.parameter.toLowerCase()))
    filters.value = [...result.filters.map(filter => existing.get(filter.parameter.toLowerCase()) ?? filter), ...extra]
    message.value = `Loaded ${result.filters.length} parameter(s). Review labels, required settings, and defaults before saving.${extra.length ? ' Existing unmatched filters were kept; remove any you no longer need.' : ''}`
  } catch (error) {
    const failure = error as { statusCode?: number; statusMessage?: string; data?: { statusMessage?: string; message?: string } }
    message.value = failure.data?.statusMessage || failure.statusMessage || failure.data?.message || 'Unable to load procedure parameters. Check the selected database and server log.'
  } finally { loadingParameters.value = false }
}
async function save() {
  if (busy.value) return
  if (applyToAll.value && !window.confirm('Apply this definition to every configured database? Existing definitions for this report will be replaced.')) return
  busy.value = true; message.value = ''
  try {
    const response = await $fetch<{ databaseCount: number }>('/api/admin/custom-report', { method: 'PUT', body: { reportKey: key.value, databaseId: selectedDatabase.value, procedureName: procedureName.value, filters: filters.value, applyToAll: applyToAll.value }, retry: 0 })
    emit('saved')
    message.value = applyToAll.value ? `Report definition saved for all ${response.databaseCount} configured databases.` : 'Report definition saved for the selected database.'
  } catch (error) { message.value = (error as {data?: {statusMessage?: string}}).data?.statusMessage || 'Unable to save the report definition.' }
  finally { busy.value = false }
}
</script>
<template>
  <section class="panel">
    <h2>Configure report procedure and filters</h2>
    <p>First add the report above, then select it here. Configured reports are available to administrators.</p>
    <form @submit.prevent="save">
      <div class="grid"><label>Report<select v-model="key" required><option value="">Select report</option><option v-for="item in props.reports" :key="item.report_key" :value="item.report_key">{{ item.display_name }}</option></select></label>
      <label>Procedure (schema.name)<input v-model="procedureName" placeholder="dbo.report_name" required></label></div>
      <div class="heading"><h3>Filters</h3><div><button type="button" class="secondary" :disabled="loadingParameters || !selectedDatabase || !procedureName.trim()" @click="loadParameters">{{ loadingParameters ? 'Loading…' : 'Load from procedure' }}</button> <button type="button" class="secondary" @click="addFilter">Add filter</button></div></div>
      <p>Loading reads procedure parameters without running it. Review required settings and defaults; SQL Server may not expose procedure defaults.</p>
      <div v-for="(filter, index) in filters" :key="index" class="filter">
        <label>Filter key<input v-model="filter.key" placeholder="branchCode" required></label><label>Label<input v-model="filter.label" placeholder="Branch code" required></label>
        <label>SQL parameter (without @)<input v-model="filter.parameter" placeholder="pBranchCode" required></label>
        <label>Type<select v-model="filter.type"><option value="text">Text</option><option value="date">Date</option><option value="integer">Integer</option></select></label>
        <label>Default value<input v-model="filter.defaultValue" :type="filter.type === 'date' ? 'date' : 'text'"></label>
        <label class="check"><input v-model="filter.required" type="checkbox"> Required</label><button type="button" class="secondary" @click="filters.splice(index, 1)">Remove</button>
      </div>
      <label class="check"><input v-model="applyToAll" type="checkbox"> Apply to all databases</label>
      <p v-if="applyToAll">The procedure and filters must be compatible with each database. Existing definitions will be replaced.</p>
      <button type="submit" :disabled="busy || !selectedDatabase">{{ busy ? 'Saving…' : 'Save definition' }}</button>
      <p v-if="message" role="status">{{ message }}</p>
    </form>
  </section>
</template>
<style scoped>
.panel, .grid, .filter, label { min-width: 0; }
.grid, .filter { grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr)) !important; }
input:not([type=checkbox]), select { box-sizing: border-box; max-width: 100%; }
.heading { flex-wrap: wrap; gap: 10px; } .heading > div { display: flex; flex-wrap: wrap; gap: 8px; }
@media (max-width: 480px) { .grid, .filter { grid-template-columns: minmax(0, 1fr) !important; } }
.panel { padding:18px; border:1px solid #d8e2e7; border-radius:10px; background:white; } h2,h3 { font-size:1rem; margin:0; } p { color:#526875; font-size:.85rem; } form { display:grid; gap:12px; } .grid,.filter { display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:10px; } .filter { padding:12px; background:#f4f8f8; align-items:end; } label { display:grid; gap:6px; font-size:.85rem; font-weight:700; } input:not([type=checkbox]),select { min-width:0; width:100%; min-height:36px; padding:7px; border:1px solid #8ca4ac; border-radius:7px; background:white; font:inherit; font-weight:400; } .check { display:flex; align-items:center; } .heading { display:flex; align-items:center; justify-content:space-between; } button { justify-self:start; min-height:36px; padding:8px 14px; border:1px solid #126457; border-radius:8px; background:#126457; color:white; font:inherit; cursor:pointer; } .secondary { color:#15283a; background:white; border-color:#8ca4ac; }
</style>

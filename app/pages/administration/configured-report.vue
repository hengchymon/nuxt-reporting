<script setup lang="ts">
import { formatReportDate, toIsoDate } from '#shared/report-dates'
import ReportDateInput from '../../components/ReportDateInput.vue'
type Filter = { key: string; label: string; type: 'text'|'date'|'integer'; required: boolean; defaultValue: string }
const props = defineProps<{ reportKey: string; reportName: string }>()
const database = useState('report-database', () => '')
const filters = ref<Filter[]>([])
const requiredFilters = computed(() => filters.value.filter(filter => filter.required))
const optionalFilters = computed(() => filters.value.filter(filter => !filter.required))
const values = reactive<Record<string,string>>({})
const filtersReady = ref(false)
useRememberReportFilters(props.reportKey, values, filtersReady)
const result = shallowRef<{ columns: string[]; dateColumns?: string[]; rows: Record<string, unknown>[] } | null>(null)
function formatCell(value: unknown, column: string, dateColumns: string[] = []) {
  if (dateColumns.includes(column) && typeof value === 'string') return formatReportDate(value)
  return value
}
const error = ref('')
const busy = ref(false)
const exporting = ref(false)
const exportError = ref('')
const page = ref(1)
const pageCount = computed(() => Math.max(1, Math.ceil((result.value?.rows.length ?? 0) / 100)))
const visible = computed(() => result.value?.rows.slice((page.value - 1) * 100, page.value * 100) ?? [])
onMounted(async () => {
  try {
    const response = await $fetch<{definition: {filters: Filter[]} | null}>('/api/admin/custom-report', { query: {reportKey: props.reportKey, databaseId: database.value} })
    if (!response.definition) throw new Error('Missing definition')
    filters.value = response.definition.filters
    for (const filter of filters.value) values[filter.key] = filter.defaultValue
    filtersReady.value = true
  } catch { error.value = 'Unable to load the report definition.' }
})
async function run() {
  if (busy.value || exporting.value) return
  for (const filter of filters.value) {
    if (filter.type !== 'date') continue
    const value = (values[filter.key] ?? '').trim()
    const iso = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : toIsoDate(value)
    if ((filter.required && !value) || (value && (!iso || !toIsoDate(String(formatReportDate(iso)))))) {
      error.value = `Enter a valid ${filter.label} in dd/mm/yyyy format.`
      return
    }
  }
  exportError.value = ''
  busy.value = true; error.value = ''; result.value = null; page.value = 1
  const requestValues = { ...values }
  for (const filter of filters.value) if (filter.type === 'date' && requestValues[filter.key] && !/^\d{4}-\d{2}-\d{2}$/.test(requestValues[filter.key]!)) requestValues[filter.key] = toIsoDate(requestValues[filter.key]!) ?? ''
  try { result.value = await $fetch('/api/custom-report', {method:'POST', headers:{'x-report-database': database.value}, body:{reportKey:props.reportKey,values:requestValues}, retry:0}) }
  catch (e) { error.value = (e as {data?: {statusMessage?: string}}).data?.statusMessage || 'Unable to run this report.' }
  finally { busy.value = false }
}
async function exportExcel() {
  const current = result.value
  const databaseId = database.value
  if (!current?.rows.length || !current.columns.length || exporting.value) return
  exporting.value = true
  exportError.value = ''
  try {
    const ExcelJS = await import('exceljs')
    const workbook = new ExcelJS.Workbook()
    const maxRows = 1_048_575
    for (let start = 0; start < current.rows.length; start += maxRows) {
      const sheet = workbook.addWorksheet(`Report ${Math.floor(start / maxRows) + 1}`)
      sheet.addRow(current.columns)
      sheet.getRow(1).font = { bold: true }
      sheet.views = [{ state: 'frozen', ySplit: 1 }]
      sheet.columns.forEach(column => { column.width = 20 })
      for (const row of current.rows.slice(start, start + maxRows)) {
        sheet.addRow(current.columns.map(column => {
          const value = formatCell(row[column], column, current.dateColumns)
          return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? value : null
        }))
      }
    }
    const bytes = await workbook.xlsx.writeBuffer()
    try { await recordExcelExport(props.reportKey, databaseId, current.rows.length) }
    catch { exportError.value = 'The Excel file was prepared, but export history could not be recorded. Please try again.'; return }
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `${props.reportKey}.xlsx`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch { exportError.value = 'Could not create the Excel file. Try a smaller report.' }
  finally { exporting.value = false }
}
</script>
<template>
  <section class="report"><header class="branded-header"><span class="banner-brand" aria-label="CRED Finance Ltd."><span class="banner-logo" aria-hidden="true"></span><span>CRED FINANCE LTD.</span></span><h1>{{ reportName }}</h1><p>Configured report</p></header>
    <form class="panel" @submit.prevent="run">
      <h2>Report filters</h2>
      <div v-if="requiredFilters.length" class="filters"><label v-for="filter in requiredFilters" :key="filter.key">{{ filter.label }}<ReportDateInput v-if="filter.type === 'date'" :model-value="String(formatReportDate(values[filter.key]) ?? '')" :name="filter.key" :label="filter.label" @update:model-value="values[filter.key] = $event" /><input v-else v-model="values[filter.key]" required :type="filter.type === 'integer' ? 'number' : 'text'" maxlength="255"></label></div>
      <details v-if="optionalFilters.length" class="more-filters"><summary>More filters</summary><div class="filters"><label v-for="filter in optionalFilters" :key="filter.key">{{ filter.label }}<ReportDateInput v-if="filter.type === 'date'" :model-value="String(formatReportDate(values[filter.key]) ?? '')" :name="filter.key" :label="filter.label" @update:model-value="values[filter.key] = $event" /><input v-else v-model="values[filter.key]" :type="filter.type === 'integer' ? 'number' : 'text'" maxlength="255"></label></div></details>
      <div class="actions"><button :disabled="busy || exporting">{{ busy ? 'Running…' : 'Run report' }}</button><button v-if="result?.rows.length" type="button" class="export" :disabled="busy || exporting" @click="exportExcel">{{ exporting ? 'Preparing Excel…' : 'Export to Excel' }}</button></div><p v-if="error" role="alert">{{ error }}</p><p v-if="exportError" role="alert">{{ exportError }}</p>
    </form>
    <section v-if="result" class="panel"><h2>Results</h2><p>{{ result.rows.length }} results</p><div class="paging"><button :disabled="page <= 1" @click="page--">Previous</button> Page {{ page }} of {{ pageCount }} <button :disabled="page >= pageCount" @click="page++">Next</button></div><div class="table" role="region" aria-label="Report results" tabindex="0"><table><thead><tr><th v-for="column in result.columns" :key="column">{{ column }}</th></tr></thead><tbody><tr v-for="(row,index) in visible" :key="index"><td v-for="column in result.columns" :key="column">{{ formatCell(row[column], column, result.dateColumns) ?? '—' }}</td></tr></tbody></table></div></section>
  </section>
</template>
<style scoped>
.actions { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; } .export { color:#15343c; background:white; border:1px solid #8ca4ac; }
.table { max-height: 65vh; overflow: auto; overscroll-behavior: contain; }
.table th { position: sticky; top: 0; z-index: 1; }
.report, .panel, .filters, .filters label { min-width: 0; }
.filters { grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)) !important; }
.filters input { box-sizing: border-box; width: 100%; min-width: 0; max-width: 100%; }
@media (max-width: 480px) { .panel { padding: 14px; } .filters { grid-template-columns: minmax(0, 1fr) !important; } }
.more-filters { margin: 0 0 12px; border-top: 1px solid #d8e2e7; padding-top: 10px; } .more-filters summary { color: #126457; font-size: .85rem; font-weight: 700; cursor: pointer; } .more-filters .filters { margin-top: 12px; }
.report { display:grid; gap:12px; } header { padding:22px; border-radius:12px; background:#123f43; color:white; } h1,h2,p { margin:0 0 10px; } h2 { font-size:1rem; } .panel { padding:18px; border:1px solid #d8e2e7; border-radius:10px; background:white; } .filters { display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:12px; margin-bottom:12px; } label { display:grid; gap:6px; font-size:.85rem; font-weight:bold; } input { min-height:36px; padding:7px; border:1px solid #8ca4ac; border-radius:7px; } button { padding:8px 14px; border:0; border-radius:7px; color:white; background:#126457; cursor:pointer; } button:disabled { opacity:.5; } .table { overflow:auto; } table { border-collapse:collapse; width:100%; } th,td { text-align:left; padding:8px; border-bottom:1px solid #d8e2e7; white-space:nowrap; } th { background:#eef5f4; } .paging { text-align:right; margin:10px 0; }
</style>

<script setup lang="ts">
import { todayReportDate, toIsoDate } from '#shared/report-dates'

defineProps<{ embedded?: boolean }>()
definePageMeta({ validate: () => import.meta.dev })
useSeoMeta({ title: 'Balance Sheet Details | Master Tool Reports' })

const branchCode = ref('ALL')
const { branchAccess, branchError, defaultBranch } = useReportBranches('balance-sheet-details')
watch([branchAccess, branchCode], ([access]) => { if (access && !(access.isAdmin && branchCode.value === 'ALL') && !access.branches.some(branch => branch.code === branchCode.value)) branchCode.value = defaultBranch.value })
const basedCurrency = ref('0')
const currencyCode = ref('%')
const dateTo = ref('')
const columnStyle = ref('S')
const adjustment = ref('A')
const amountType = ref('B')
const entryDate = ref('0')
// Move a key into or out of this set to change which filters appear first.
const primaryKeys = new Set(['branchCode', 'basedCurrency', 'currencyCode', 'dateTo'])
const filterKeys = ['columnStyle', 'branchCode', 'adjustment', 'amountType', 'basedCurrency', 'currencyCode', 'entryDate', 'dateTo'] as const
const primaryFilters = filterKeys.filter(key => primaryKeys.has(key))
const additionalFilters = filterKeys.filter(key => !primaryKeys.has(key))
const selectedDatabase = useState('report-database', () => '')
const busy = ref(false)
const exporting = ref(false)
const exportError = ref('')
const errorMessage = ref('')
const result = shallowRef<{ columns: string[]; rows: Record<string, unknown>[]; title: Record<string, unknown> | null } | null>(null)

async function runReport() {
  if (busy.value || exporting.value) return
  exportError.value = ''
  const date = toIsoDate(dateTo.value.trim())
  if (!date) { errorMessage.value = 'Enter a valid date in dd/mm/yyyy format.'; return }
  errorMessage.value = ''
  result.value = null
  busy.value = true
  try {
    result.value = await $fetch('/api/reports/balance-sheet-details', {
      method: 'POST', headers: { 'x-report-database': selectedDatabase.value }, retry: 0,
      body: { branchCode: branchCode.value, basedCurrency: basedCurrency.value, currencyCode: currencyCode.value, dateTo: date, columnStyle: columnStyle.value, adjustment: adjustment.value, amountType: amountType.value, entryDate: entryDate.value }
    })
  } catch (error) {
    const failure = error as { data?: { statusMessage?: string } }
    errorMessage.value = failure.data?.statusMessage || 'Unable to run Balance Sheet Details.'
  } finally { busy.value = false }
}
async function exportExcel() {
  const current = result.value
  const database = selectedDatabase.value
  if (!current?.rows.length || busy.value || exporting.value) return
  exporting.value = true
  exportError.value = ''
  try {
    const ExcelJS = await import('exceljs')
    const workbook = new ExcelJS.Workbook()
    const limit = 1_048_575
    for (let start = 0; start < current.rows.length; start += limit) {
      const sheet = workbook.addWorksheet(`Balance Sheet ${Math.floor(start / limit) + 1}`)
      sheet.addRow(current.columns.map(column => column === 'AccIDAccName' ? 'Item Name' : column))
      sheet.getRow(1).font = { bold: true }
      sheet.views = [{ state: 'frozen', ySplit: 1 }]
      sheet.columns.forEach(column => { column.width = 22 })
      for (const row of current.rows.slice(start, start + limit)) sheet.addRow(current.columns.map(column => {
        const value = row[column]
        return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? value : null
      }))
    }
    const bytes = await workbook.xlsx.writeBuffer()
    try { await recordExcelExport('balance-sheet-details', database, current.rows.length) }
    catch { exportError.value = 'The Excel file was prepared, but export history could not be recorded. Please try again.'; return }
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'balance-sheet-details.xlsx'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch { exportError.value = 'Could not create the Excel file. Try again.' }
  finally { exporting.value = false }
}
watch(selectedDatabase, () => { result.value = null; errorMessage.value = ''; exportError.value = '' })
onMounted(() => { dateTo.value = todayReportDate() })
useRememberReportFilters('balance-sheet-details', reactive({ branchCode, basedCurrency, currencyCode, dateTo, columnStyle, adjustment, amountType, entryDate }))
</script>

<template>
  <section class="balance-report">
    <header class="hero branded-header"><span class="banner-brand" aria-label="CRED Finance Ltd."><span class="banner-logo" aria-hidden="true"></span><span>CRED FINANCE LTD.</span></span>
      <h1>Balance Sheet Details</h1>
      <p>Review detailed account balances for a reporting date.</p>
    </header>
    <form class="panel" @submit.prevent="runReport">
      <h2>Report filters</h2>
      <div class="fields">
        <template v-for="key in primaryFilters" :key="key">
          <label v-if="key === 'branchCode'">Branch code<select v-if="!branchAccess?.isAdmin" v-model="branchCode" :disabled="!branchAccess"><option value="">{{ branchError || 'Select an assigned branch' }}</option><option v-for="branch in branchAccess?.branches ?? []" :key="branch.code" :value="branch.code">{{ branch.code }} — {{ branch.name }}</option></select><input v-else v-model="branchCode" maxlength="10"></label>
          <label v-else-if="key === 'basedCurrency'">Based currency<input v-model="basedCurrency" maxlength="1"></label>
          <label v-else-if="key === 'currencyCode'">Currency code<input v-model="currencyCode" maxlength="10"></label>
          <label v-else-if="key === 'dateTo'">Date to<input v-model="dateTo" maxlength="10" placeholder="dd/mm/yyyy"></label>
          <label v-else-if="key === 'columnStyle'">Column style<input v-model="columnStyle" maxlength="1"></label>
          <label v-else-if="key === 'adjustment'">IsAdj<input v-model="adjustment" maxlength="1"></label>
          <label v-else-if="key === 'amountType'">Amount type<input v-model="amountType" maxlength="1"></label>
          <label v-else>Is entry date<input v-model="entryDate" maxlength="1"></label>
        </template>
      </div>
      <details v-if="additionalFilters.length">
        <summary>More filters</summary>
        <div class="fields">
          <template v-for="key in additionalFilters" :key="key">
            <label v-if="key === 'branchCode'">Branch code<select v-if="!branchAccess?.isAdmin" v-model="branchCode" :disabled="!branchAccess"><option value="">{{ branchError || 'Select an assigned branch' }}</option><option v-for="branch in branchAccess?.branches ?? []" :key="branch.code" :value="branch.code">{{ branch.code }} — {{ branch.name }}</option></select><input v-else v-model="branchCode" maxlength="10"></label>
            <label v-else-if="key === 'basedCurrency'">Based currency<input v-model="basedCurrency" maxlength="1"></label>
            <label v-else-if="key === 'currencyCode'">Currency code<input v-model="currencyCode" maxlength="10"></label>
            <label v-else-if="key === 'dateTo'">Date to<input v-model="dateTo" maxlength="10" placeholder="dd/mm/yyyy"></label>
            <label v-else-if="key === 'columnStyle'">Column style<input v-model="columnStyle" maxlength="1"></label>
            <label v-else-if="key === 'adjustment'">IsAdj<input v-model="adjustment" maxlength="1"></label>
            <label v-else-if="key === 'amountType'">Amount type<input v-model="amountType" maxlength="1"></label>
            <label v-else>Is entry date<input v-model="entryDate" maxlength="1"></label>
          </template>
        </div>
      </details>
      <p v-if="errorMessage" class="notice" role="alert">{{ errorMessage }}</p>
      <div class="actions"><button type="submit" :disabled="busy || exporting">{{ busy ? 'Running report…' : 'Run report' }}</button><button v-if="result?.rows.length" type="button" class="export-button" :disabled="busy || exporting" @click="exportExcel">{{ exporting ? 'Preparing Excel…' : 'Export to Excel' }}</button></div>
      <p v-if="exportError" class="notice" role="alert">{{ exportError }}</p>
    </form>
    <section v-if="result" class="panel">
      <h2>Balance Sheet Details</h2>
      <template v-if="result.title">
        <p v-for="key in ['Branch', 'CCY', 'Period']" :key="key">{{ result.title[key] }}</p>
      </template>
      <p v-if="!result.rows.length">No results found.</p>
      <div v-else class="table-wrap">
        <table>
          <thead><tr><th v-for="column in result.columns" :key="column">{{ column === 'AccIDAccName' ? 'Item Name' : column }}</th></tr></thead>
          <tbody><tr v-for="(row, index) in result.rows" :key="index"><td v-for="column in result.columns" :key="column">{{ row[column] }}</td></tr></tbody>
        </table>
      </div>
    </section>
  </section>
</template>

<style scoped>
.balance-report { display: grid; gap: 12px; }
.hero { padding: 22px 26px; border-radius: 12px; color: white; background: linear-gradient(110deg, #102a38, #13584f); }
.hero h1 { margin: 0 0 6px; font-size: 1.7rem; }
.hero p { margin: 0; }
.panel { padding: 18px; border: 1px solid #d8e2e7; border-radius: 12px; background: white; }
.panel h2 { margin: 0 0 12px; font-size: 1rem; }
.fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; }
label { display: grid; gap: 5px; font-size: .85rem; font-weight: 700; }
input:not([type='checkbox']), select { width: 100%; min-height: 36px; padding: 6px 10px; border: 1px solid #8ca4ac; border-radius: 8px; background: white; color: #15283a; font: inherit; font-weight: 400; }
.check { display: flex; align-items: center; align-self: end; min-height: 36px; }
details { margin-top: 14px; }
summary { margin-bottom: 12px; color: #125f53; font-size: .875rem; font-weight: 700; cursor: pointer; }
.notice { color: #855017; font-size: .875rem; }
button { padding: 9px 13px; border: 0; border-radius: 8px; color: white; background: #729e96; }
.actions { display:flex; justify-content:space-between; flex-wrap:wrap; gap:10px; }
.export-button { color:#15343c; background:white; border:1px solid #8ca4ac; }
.table-wrap { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-size: .875rem; }
th, td { padding: 7px 8px; border-bottom: 1px solid #d8e2e7; text-align: left; white-space: pre-wrap; }
th { background: #eef5f4; }
th:nth-child(n+3), td:nth-child(n+3) { text-align: right; }
</style>

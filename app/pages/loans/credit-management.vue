<script setup lang="ts">
import { enquiryFilters, type EnquiryResult } from '#shared/credit-management'
import { toIsoDate, todayReportDate } from '#shared/report-dates'
import ReportDateInput from '../../components/ReportDateInput.vue'
defineProps<{ embedded?: boolean }>()
const selectedDatabase = useState('report-database', () => '')

definePageMeta({ validate: () => import.meta.dev })

useSeoMeta({
  title: 'Credit Management | Master Tool Reports',
  description: 'View credit management metrics by branch.'
})

type FilterKey = (typeof enquiryFilters)[number]['key']

const primaryKeys = new Set(['branchCode', 'dateFrom', 'dateTo', 'currencyCode'])
const primaryFilters = enquiryFilters.filter(filter => primaryKeys.has(filter.key))
const additionalFilters = enquiryFilters.filter(filter => !primaryKeys.has(filter.key))
const filters = reactive<Partial<Record<FilterKey, string>>>({ branchCode: 'ALL', currencyCode: '%' })
const { branchAccess, branchError, defaultBranch } = useReportBranches('credit-management')
watch([branchAccess, () => filters.branchCode], ([access]) => { if (access && !(access.isAdmin && filters.branchCode === 'ALL') && !access.branches.some(branch => branch.code === filters.branchCode)) filters.branchCode = defaultBranch.value })
onMounted(() => { filters.dateFrom = todayReportDate(); filters.dateTo = todayReportDate() })
useRememberReportFilters('credit-management', filters, undefined, enquiryFilters.map(filter => filter.key))
// Result rows are immutable: avoid creating a reactive proxy for every cell.
const result = shallowRef<EnquiryResult | null>(null)
const pageSize = 1000
const page = ref(1)
const pageCount = computed(() => Math.max(1, Math.ceil((result.value?.rows.length ?? 0) / pageSize)))
const visibleRows = computed(() => result.value?.rows.slice((page.value - 1) * pageSize, page.value * pageSize) ?? [])
const validationMessage = ref('')
const requestFailed = ref(false)
const requestError = ref('')
const busy = ref(false)
const exporting = ref(false)
const exportError = ref('')
const visibleColumns = computed(() => (result.value?.columns ?? []).map(key => ({ key, label: key })))
function clearResult() {
  result.value = null
  page.value = 1
  exportError.value = ''
  validationMessage.value = ''
  requestFailed.value = false
  requestError.value = ''
}

async function exportExcel() {
  const rows = result.value?.rows
  const exportDatabase = selectedDatabase.value
  if (!rows?.length || exporting.value) return
  exporting.value = true
  exportError.value = ''
  try {
    const ExcelJS = await import('exceljs')
    const workbook = new ExcelJS.Workbook()
    const maxRowsPerSheet = 1_048_575 // Excel's row limit, less the header.
    for (let start = 0; start < rows.length; start += maxRowsPerSheet) {
      const sheet = workbook.addWorksheet(`Credit ${Math.floor(start / maxRowsPerSheet) + 1}`)
      sheet.columns = visibleColumns.value.map(column => ({ header: column.label, key: column.key, width: 20 }))
      sheet.views = [{ state: 'frozen', ySplit: 1 }]
      sheet.getRow(1).font = { bold: true }
      const end = Math.min(start + maxRowsPerSheet, rows.length)
      for (let index = start; index < end; index++) sheet.addRow(rows[index])
    }
    const bytes = await workbook.xlsx.writeBuffer()
    try { await recordExcelExport('credit-management', exportDatabase, rows.length) } catch {
      exportError.value = 'The Excel file was prepared, but export history could not be recorded. Please try again.'
      return
    }
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'credit-management.xlsx'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch {
    exportError.value = 'Could not create the Excel file. Try a smaller search.'
  } finally {
    exporting.value = false
  }
}

function resetEnquiry() {
  for (const filter of enquiryFilters) {
    filters[filter.key] = ''
  }
  filters.branchCode = defaultBranch.value
  filters.currencyCode = '%'
  filters.dateFrom = todayReportDate()
  filters.dateTo = todayReportDate()
  clearResult()
}

async function runEnquiry() {
  if (busy.value) return
  clearResult()

  // Branch, both dates and currency are required; the procedure accepts a blank post.
  const body: Partial<Record<FilterKey, string>> = {}

  for (const filter of enquiryFilters) {
    const value = filters[filter.key]?.trim()
    if (!value) continue

    if (filter.key !== 'dateTo' && filter.key !== 'dateFrom' && value.length > filter.maxLength) {
      validationMessage.value = filter.label + ' must be at most ' + filter.maxLength + ' characters.'
      return
    }

    if (/[%_\[\]]/.test(value) && !(filter.key === 'currencyCode' && value === '%')) {
      validationMessage.value = 'Remove the wildcard characters from ' + filter.label + '.'
      return
    }
    if (filter.key === 'dateFrom' || filter.key === 'dateTo') {
      const iso = toIsoDate(value)
      if (!iso) {
        validationMessage.value = filter.label + ' must be a valid date in dd/mm/yyyy format.'
        return
      }
      body[filter.key] = iso
    } else {
      body[filter.key] = value
    }
  }

  for (const key of ['branchCode', 'dateFrom', 'dateTo', 'currencyCode'] as const) {
    if (!body[key]) {
      validationMessage.value = (enquiryFilters.find(filter => filter.key === key)?.label ?? key) + ' is required.'
      return
    }
  }
  if (body.dateFrom! > body.dateTo!) {
    validationMessage.value = 'Date from must be on or before date to.'
    return
  }

  busy.value = true
  try {
    result.value = await $fetch<EnquiryResult>('/api/reports/credit-management', {
      method: 'POST',
      headers: { 'x-report-database': selectedDatabase.value },
      body,
      retry: 0,
      cache: 'no-store'
    })
  } catch (error) {
    requestFailed.value = true
    const failure = error as { statusCode?: number; statusMessage?: string; data?: { statusMessage?: string } }
    const allowed = [
      'Branch-scoped access for this report is not yet available.',
      'Enter one assigned branch code; ALL is not permitted.',
      'Your role is not assigned this report and branch.',
      'This branch selection includes branches not assigned to your role.',
      'This report is not yet approved for branch-scoped access on this database.',
      'The report definition needs branch security review.',
      'This report is not assigned to your role.',
      'Database access denied.',
      'The report timed out. Try a narrower date range or branch.',
      'Database connection failed. Check the selected database and server logs.',
      'Credit Management failed. Check the server log for the error code.',
      'No branch matches this code in the selected database.',
      'Enter a valid date range.'
    ]
    const message = failure.data?.statusMessage ?? failure.statusMessage ?? ''
    requestError.value = allowed.includes(message) ? message : 'Unable to run Credit Management. Check the server log.'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div>
    <header v-if="!embedded" class="topbar">
      <div class="topbar-inner">
        <NuxtLink to="/" class="brand">
          <span class="brand-mark" aria-hidden="true">MT</span>
          Master Tool Reports
        </NuxtLink>
        <nav aria-label="Report navigation">
          <NuxtLink :to="{ path: '/', query: { module: 'loans' } }">Back to Loan</NuxtLink>
        </nav>
      </div>
    </header>

    <div class="main" :class="{ embedded }">
      <section class="intro branded-header" aria-labelledby="page-title"><span class="banner-brand" aria-label="CRED Finance Ltd."><span class="banner-logo" aria-hidden="true"></span><span>CRED FINANCE LTD.</span></span>
        <h1 id="page-title">Credit Management</h1>
        <p>Review credit management metrics by branch and period.</p>
      </section>

      <form class="card search-card" autocomplete="off" @submit.prevent="runEnquiry" @input="clearResult">
        <h2>Search filters</h2>

        <fieldset class="filter-set" :disabled="busy">
          <div class="filter-grid">
            <label v-for="filter in primaryFilters" :key="filter.key" class="field">
              <span>{{ filter.label }}</span>
              <ReportDateInput v-if="filter.key === 'dateTo' || filter.key === 'dateFrom'" v-model="filters[filter.key]" :name="filter.key" :label="filter.label" />
              <select v-else-if="filter.key === 'branchCode' && !branchAccess?.isAdmin" v-model="filters.branchCode" :disabled="!branchAccess">
                <option value="">{{ branchError || 'Select an assigned branch' }}</option>
                <option v-for="branch in branchAccess?.branches ?? []" :key="branch.code" :value="branch.code">{{ branch.code }} — {{ branch.name }}</option>
              </select>
              <input v-else
                      v-model="filters[filter.key]"
                      type="text"
                      :name="filter.key"
                      :maxlength="filter.maxLength"
                      :placeholder="filter.key === 'dateTo' || filter.key === 'dateFrom' ? 'dd/mm/yyyy' : undefined"
                    >
            </label>
          </div>

          <details class="more">
            <summary>More filters</summary>
            <div class="filter-grid">
              <label v-for="filter in additionalFilters" :key="filter.key" class="field">
                <span>{{ filter.label }}</span>
                <ReportDateInput v-if="filter.key === 'dateTo' || filter.key === 'dateFrom'" v-model="filters[filter.key]" :name="filter.key" :label="filter.label" />
                <select v-else-if="filter.key === 'branchCode' && !branchAccess?.isAdmin" v-model="filters.branchCode" :disabled="!branchAccess">
                  <option value="">{{ branchError || 'Select an assigned branch' }}</option>
                  <option v-for="branch in branchAccess?.branches ?? []" :key="branch.code" :value="branch.code">{{ branch.code }} — {{ branch.name }}</option>
                </select>
                <input v-else
                      v-model="filters[filter.key]"
                      type="text"
                      :name="filter.key"
                      :maxlength="filter.maxLength"
                      :placeholder="filter.key === 'dateTo' || filter.key === 'dateFrom' ? 'dd/mm/yyyy' : undefined"
                    >
              </label>
            </div>
          </details>

          <div class="actions">
            <button class="primary" type="submit">{{ busy ? 'Loading…' : 'Run report' }}</button>
            <button class="secondary" type="button" @click="resetEnquiry">Reset filters</button>
            <button v-if="result?.rows.length" class="secondary export-button" type="button" :disabled="exporting"
              @click="exportExcel">
              {{ exporting ? 'Preparing Excel…' : 'Export to Excel' }}
            </button>
          </div>

        </fieldset>
        <p v-if="filters.currencyCode === '%'" class="limit-note">This report's SQL uses exact currency matches in some calculations; choose a currency code for reliable totals.</p>
        <p v-if="validationMessage" class="error feedback" role="alert">{{ validationMessage }}</p>
      </form>

      <section class="card results" aria-labelledby="results-title" :aria-busy="busy">
        <header class="results-header">
          <h2 id="results-title">Results</h2>
        </header>

        <p v-if="exportError" class="error" role="alert">{{ exportError }}</p>

        <p v-if="busy" class="muted" role="status">Searching for matching records…</p>
        <p v-else-if="requestFailed" class="error" role="alert">{{ requestError }}</p>
        <p v-else-if="!result" class="muted">Enter branch, date range, and currency, then run the report.</p>
        <p v-else-if="!result.rows.length" class="muted" role="status">No records match those filters.</p>
        <template v-else>
          <p class="muted result-count" role="status">
            {{ result.rows.length === 1 ? '1 result' : result.rows.length + ' results' }}
          </p>
          <p v-if="result.truncated" class="limit-note" role="status">
            More records match. Add filters to narrow the results.
          </p>
          <nav class="pagination" aria-label="Result pages">
            <button class="secondary" type="button" :disabled="page === 1" @click="page--">Previous</button>
            <span aria-live="polite">Page {{ page }} of {{ pageCount }}</span>
            <button class="secondary" type="button" :disabled="page >= pageCount" @click="page++">Next</button>
          </nav>
          <div class="table-wrap" tabindex="0" role="region" aria-label="Credit Management results table">
            <table>
              <thead>
                <tr>
                  <th v-for="column in visibleColumns" :key="column.key" scope="col">{{ column.label }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, index) in visibleRows" :key="(page - 1) * pageSize + index">
                  <td v-for="column in visibleColumns" :key="column.key">
                    {{ row[column.key] ?? '—' }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
      </section>

    </div>
  </div>
</template>

<style scoped>
.topbar {
  border-bottom: 1px solid #dce5ea;
  background: #fff;
}

.topbar-inner,
.main {
  width: min(1260px, calc(100% - 64px));
  margin-inline: auto;
}

.topbar-inner {
  display: flex;
  min-height: 68px;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
}

.brand {
  display: flex;
  gap: 12px;
  align-items: center;
  color: #15283a;
  font-weight: 650;
  text-decoration: none;
}

.brand-mark {
  display: grid;
  width: 36px;
  flex: 0 0 auto;
  aspect-ratio: 1;
  place-items: center;
  border-radius: 9px;
  color: #fff;
  background: #116053;
  font-size: .75rem;
  letter-spacing: .04em;
}

nav a {
  color: #125f53;
  font-size: .875rem;
  font-weight: 600;
  text-underline-offset: 4px;
}

.main {
  padding-block: 40px 72px;
}

.main.embedded {
  width: 100%;
  padding-block: 0;
}

.intro {
  padding: 18px clamp(18px, 2vw, 26px);
  border-radius: 12px;
  color: #fff;
  background:
    radial-gradient(ellipse at 104% -20%, #227d6e 0%, transparent 62%),
    linear-gradient(115deg, #112938, #103e42);
}

h1,
h2,
p {
  margin: 0;
}

h1 {
  font-size: clamp(1.35rem, 2.5vw, 1.75rem);
  font-weight: 650;
  letter-spacing: -.035em;
}

.intro p {
  margin-top: 4px;
  font-size: .875rem;
  color: #d1e7e4;
  line-height: 1.5;
}

.card {
  min-width: 0;
  margin-top: 20px;
  padding: 22px clamp(16px, 4vw, 26px);
  border: 1px solid #dce5ea;
  border-radius: 12px;
  background: #fff;
}

.search-card {
  margin-top: 12px;
  padding: 14px 18px;
}

.search-card h2 {
  font-size: 1rem;
}

.search-card .filter-set {
  margin-top: 10px;
}

.search-card .filter-grid {
  gap: 8px 12px;
}

.search-card .field {
  gap: 4px;
  font-size: .8rem;
}

.search-card .field input {
  min-height: 36px;
  padding: 6px 10px;
}

.search-card .more {
  margin-top: 10px;
  padding-top: 9px;
}

.search-card .more .filter-grid {
  margin-top: 10px;
}

.search-card .actions {
  margin-top: 10px;
}

.search-card button {
  min-height: 36px;
  padding: 6px 12px;
}

h2 {
  font-size: 1.25rem;
}

.filter-set {
  min-width: 0;
  margin: 16px 0 0;
  padding: 0;
  border: 0;
}

.filter-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr));
  gap: 14px 16px;
}

.field {
  display: grid;
  min-width: 0;
  gap: 6px;
  font-size: .875rem;
  font-weight: 650;
}

.field input,
button {
  min-height: 44px;
  padding: 8px 12px;
  border: 1px solid transparent;
  border-radius: 8px;
  font: inherit;
}

.field select, .field input {
  width: 100%;
  min-width: 0;
  border-color: #8ca4ac;
  color: #15283a;
  background: #fff;
  font-weight: 400;
}
.field select { min-height: 36px; padding: 6px 10px; border: 1px solid #8ca4ac; border-radius: 8px; color: #15283a; background: white; font: inherit; }

.more {
  margin-top: 17px;
  padding-top: 14px;
  border-top: 1px solid #e1e7e9;
}

.more summary {
  width: fit-content;
  font-size: .875rem;
  font-weight: 650;
  color: #125f53;
  cursor: pointer;
}

.more .filter-grid {
  margin-top: 14px;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
}

.actions,
.results-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.actions {
  margin-top: 18px;
}

button {
  font-size: .875rem;
  font-weight: 650;
  cursor: pointer;
}

.primary {
  color: #fff;
  background: #116053;
}

.primary:hover:not(:disabled) {
  background: #0a4d42;
}

.secondary {
  border-color: #8ca4ac;
  color: #284652;
  background: #fff;
}

.secondary:hover:not(:disabled) {
  background: #eef5f4;
}

button:disabled {
  opacity: .75;
  cursor: wait;
}

a:focus-visible,
input:focus-visible,
select:focus-visible,
button:focus-visible,
summary:focus-visible,
.table-wrap:focus-visible {
  outline: 2px solid #178171;
  outline-offset: 3px;
}

.results-header {
  justify-content: space-between;
  margin-bottom: 12px;
}

.pagination {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 12px;
  font-size: .875rem;
}

.export-button {
  min-height: 36px;
  padding: 6px 12px;
  margin-left: auto;
}

.pagination button {
  min-height: 36px;
  padding: 6px 12px;
}

.pagination button:disabled {
  cursor: not-allowed;
}

.column-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: .875rem;
}

.column-toggle input {
  accent-color: #116053;
}

.muted,
.error,
.limit-note {
  color: #516474;
  font-size: .875rem;
  line-height: 1.5;
}

.error {
  color: #a82a2b;
}

.feedback {
  margin-top: 12px;
}

.limit-note {
  margin-top: 8px;
  padding: 8px 10px;
  border-radius: 6px;
  color: #704718;
  background: #fff4df;
}

.table-wrap {
  overflow-x: auto;
  margin-top: 12px;
  border: 1px solid #dce5ea;
  border-radius: 8px;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: .875rem;
  text-align: left;
}

th,
td {
  min-width: 95px;
  max-width: 18rem;
  padding: 10px 12px;
  border-bottom: 1px solid #e1e7e9;
  vertical-align: top;
  overflow-wrap: anywhere;
}

th {
  color: #284e49;
  background: #eef5f4;
  font-weight: 650;
  white-space: nowrap;
}

tbody tr:nth-child(even) {
  background: #f7f9fa;
}

tbody tr:last-child td {
  border-bottom: 0;
}

@media (max-width: 580px) {

  .topbar-inner,
  .main {
    width: calc(100% - 32px);
  }

  .topbar-inner {
    gap: 10px;
  }

  .main {
    padding-block-start: 24px;
  }
}
</style>

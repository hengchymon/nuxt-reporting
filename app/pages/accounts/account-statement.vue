<script setup lang="ts">
import ReportDateInput from '../../components/ReportDateInput.vue'
import { todayReportDate, toIsoDate, formatReportDate } from '#shared/report-dates'

defineProps<{ embedded?: boolean }>()
definePageMeta({ validate: () => import.meta.dev })

const accountId = ref('')
const dateFrom = ref('')
const dateTo = ref('')
const currency = ref('')
const selectedDatabase = useState('report-database', () => '')
type StatementRow = Record<string, string | number | null>
const rows = shallowRef<StatementRow[] | null>(null)
const busy = ref(false)
const errorMessage = ref('')
const firstRow = computed(() => rows.value?.[0])
const lastRow = computed(() => rows.value?.[rows.value.length - 1])
function field(row: StatementRow | undefined, key: string): string | number | null {
  if (!row) return null
  const found = Object.keys(row).find(item => item.toLowerCase() === key.toLowerCase())
  return found ? row[found] ?? null : null
}
async function runReport() {
  if (busy.value) return
  errorMessage.value = ''
  rows.value = null
  const from = toIsoDate(dateFrom.value)
  const to = toIsoDate(dateTo.value)
  if (!accountId.value.trim()) { errorMessage.value = 'Enter an account ID.'; return }
  if (!from || !to || from > to) { errorMessage.value = 'Enter a valid date range in dd/mm/yyyy format.'; return }
  busy.value = true
  try {
    const result = await $fetch<{ rows: StatementRow[] }>('/api/reports/account-statement', {
      method: 'POST', headers: { 'x-report-database': selectedDatabase.value },
      body: { accountId: accountId.value.trim(), dateFrom: from, dateTo: to, currency: currency.value.trim() }, retry: 0, cache: 'no-store'
    })
    rows.value = result.rows
    if (import.meta.dev) console.log('Account statement data:', result.rows)
  } catch (error) {
    const failure = error as { statusCode?: number; data?: { statusMessage?: string } }
    errorMessage.value = failure.statusCode === 403
      ? failure.data?.statusMessage || 'Your role does not have access to this report.'
      : 'Unable to load the statement. Check the server log.'
  } finally { busy.value = false }
}
function printStatement() {
  const statement = document.querySelector('.statement-sheet')
  if (!statement) return
  // Print an isolated copy so the app shell cannot create an extra blank page.
  const frame = document.createElement('iframe')
  frame.title = 'Account statement print preview'
  frame.style.cssText = 'position:fixed;width:186mm;height:273mm;right:0;bottom:0;border:0;opacity:0;pointer-events:none'
  document.body.appendChild(frame)
  const doc = frame.contentDocument
  const printWindow = frame.contentWindow
  if (!doc || !printWindow) { frame.remove(); return }
  doc.title = 'Account Statement'
  const style = doc.createElement('style')
  style.textContent = `
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; background: white; color: #17222c; font-family: "Segoe UI", sans-serif; }
    .statement-sheet { width: 100%; margin: 0; padding: 0; }
    .statement-heading { text-align: center; }
    .institution-kh { margin: 0; color: #009a49; font-family: "Khmer OS Muol Light", serif; font-size: 1.2rem; font-weight: 700; }
    .institution { margin: 0; color: #009a49; font-family: Georgia, serif; font-size: 1.2rem; font-weight: 700; }
    .statement-heading h2 { margin: 24px 0 0; padding-top: 14px; border-top: 1px solid #009a49; font-family: "Khmer OS Muol Light", serif; font-size: 1.1rem; }
    .account-details { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 24px; margin: 18px 0; font-size: .8rem; }
    .account-details div { display: flex; gap: 8px; min-width: 0; }
    .account-details dt { flex: 0 0 96px; color: #526370; }
    .account-details dd { margin: 0; overflow-wrap: anywhere; }
    .account-details .address { grid-column: 1 / -1; }
    table { width: 100%; border-collapse: collapse; font-size: 8pt; text-align: left; }
    th, td { padding: 7px 8px; border: 1px solid #b6c2c7; vertical-align: top; }
    thead { display: table-header-group; }
    thead th { background: #f2f7f4; font-size: .7rem; text-transform: uppercase; }
    td.amount { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
    .balance-row th, .balance-row td { font-weight: 700; background: #f8faf9; }
    tr, .signatures { break-inside: avoid; }
    .signatures { display: flex; justify-content: space-around; gap: 24px; margin-top: 34px; font-size: .8rem; font-weight: 650; text-align: center; }
    .signatures div { width: 180px; }
    .signatures span { display: block; margin-top: 62px; border-bottom: 1px dashed #71808a; }
  `
  doc.head.appendChild(style)
  const printSheet = statement.cloneNode(true) as HTMLElement
  doc.body.appendChild(printSheet)
  printWindow.addEventListener('afterprint', () => frame.remove(), { once: true })
  // Push signatures down only when the complete statement fits on one page.
  // Long statements keep normal flow so rows can continue on later pages.
  void doc.fonts.ready.then(() => {
    const printableHeight = 270 * 96 / 25.4
    if (printSheet.getBoundingClientRect().height < printableHeight) {
      printSheet.style.minHeight = '270mm'
      printSheet.style.display = 'flex'
      printSheet.style.flexDirection = 'column'
      const signatures = printSheet.querySelector<HTMLElement>('.signatures')
      if (signatures) signatures.style.marginTop = 'auto'
    }
    printWindow.focus()
    printWindow.print()
  })
}
onMounted(() => { dateFrom.value = todayReportDate(); dateTo.value = todayReportDate() })
useRememberReportFilters('account-statements', reactive({ accountId, dateFrom, dateTo, currency }))
</script>

<template>
  <section class="statement">
    <header class="intro branded-header"><span class="banner-brand" aria-label="CRED Finance Ltd."><span class="banner-logo" aria-hidden="true"></span><span>CRED FINANCE LTD.</span></span>
      <h1>Account Statement១</h1>
      <p>View account transactions and balances for a selected period.</p>
    </header>
    <form class="card" @submit.prevent="runReport">
      <h2>Report filters</h2>
      <div class="fields">
        <label>Account ID <input v-model="accountId" type="text" maxlength="20" autocomplete="off"></label>
        <label>Date from <ReportDateInput v-model="dateFrom" name="dateFrom" label="Date from" /></label>
        <label>Date to <ReportDateInput v-model="dateTo" name="dateTo" label="Date to" /></label>
        <label>Currency code <input v-model="currency" type="text" maxlength="3" autocomplete="off"></label>
      </div>
      <p class="notice">Running this report can call the database balance-refresh procedure.</p>
      <p v-if="errorMessage" class="error" role="alert">{{ errorMessage }}</p>
      <button type="submit" :disabled="busy">{{ busy ? 'Loading…' : 'Run report' }}</button>
    </form>
    <section v-if="rows" class="statement-results" aria-label="Statement results">
      <p v-if="!rows.length" class="card">No statement records were returned.</p>
      <div v-if="rows.length" class="print-actions"><button type="button" @click="printStatement">Print A4</button></div>
      <article v-if="rows.length" class="statement-sheet">
        <header class="statement-heading">
          <p class="institution-kh">ក្រេដ ហ្វាយនែន</p>
          <p class="institution">CRED FINANCE l</p>
          <h2>តារាងសមតុល្យគណនី</h2>
        </header>
        <dl class="account-details">
          <div><dt>Account name</dt><dd>{{ field(firstRow, 'acc_eng_name') || '—' }}</dd></div>
          <div><dt>Currency</dt><dd>{{ field(firstRow, 'CurrencyShortName') || '—' }}</dd></div>
          <div><dt>Account ID</dt><dd>{{ field(firstRow, 'AccountId') || '—' }}</dd></div>
          <div><dt>Statement date</dt><dd>{{ field(firstRow, 'RptDate') || '—' }}</dd></div>
          <div class="address"><dt>Address</dt><dd>{{ field(firstRow, 'address_1') || '—' }}</dd></div>
        </dl>
        <div class="table-wrap"><table>
          <thead><tr><th>Post date</th><th>Description</th><th>Trans. ref. no.</th><th>Value date</th><th>Deposit / withdrawal</th><th>Balance</th></tr></thead>
          <tbody>
            <tr class="balance-row"><td></td><th scope="row" colspan="4">Account at period start</th><td class="amount">{{ field(firstRow, 'BalanceFwd') ?? '—' }}</td></tr>
            <tr v-for="(row, index) in rows" :key="index">
              <td>{{ formatReportDate(field(row, 'TransDate')) || '—' }}</td><td>{{ field(row, 'narrative') || '—' }}</td><td>{{ field(row, 'SysDocNum') || '—' }}</td><td>{{ formatReportDate(field(row, 'ValueDate')) || '—' }}</td><td class="amount">{{ field(row, 'TransAmount') ?? '—' }}</td><td class="amount">{{ field(row, 'RuningBalance') ?? '—' }}</td>
            </tr>
            <tr class="balance-row"><td></td><th scope="row" colspan="4">Balance at period end</th><td class="amount">{{ field(lastRow, 'RuningBalance') ?? '—' }}</td></tr>
          </tbody>
        </table></div>
        <footer class="signatures"><div>Received<span></span></div><div>Verified<span></span></div></footer>
      </article>
    </section>
  </section>
</template>

<style scoped>
.statement { min-width: 0; }
.intro { padding: 18px clamp(18px, 2vw, 26px); border-radius: 12px; color: #fff; background: linear-gradient(115deg, #112938, #123f43); }
h1, h2, p { margin: 0; }
h1 { font-size: clamp(1.35rem, 2.5vw, 1.75rem); }
.intro p { margin-top: 4px; color: #d1e7e4; font-size: .875rem; }
.card { margin-top: 12px; padding: 14px 18px; border: 1px solid #dce5ea; border-radius: 12px; background: #fff; }
h2 { font-size: 1rem; }
.fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr)); gap: 10px 12px; margin-top: 10px; }
label { display: grid; min-width: 0; gap: 4px; font-size: .8rem; font-weight: 650; }
input { width: 100%; min-height: 36px; padding: 6px 10px; border: 1px solid #8ca4ac; border-radius: 8px; color: #15283a; font: inherit; font-weight: 400; }
.notice { margin-top: 14px; color: #704718; font-size: .875rem; line-height: 1.5; }
button { min-height: 36px; margin-top: 10px; padding: 6px 12px; border: 0; border-radius: 8px; color: #fff; background: #116053; font: inherit; cursor: pointer; }
button:disabled { opacity: .6; cursor: wait; }
.error { margin-top: 10px; color: #a82a2b; }
.card > p { margin-top: 10px; font-size: .875rem; }
.statement-results { margin-top: 18px; overflow-x: auto; }
.print-actions { width: min(100%, 210mm); margin: 0 auto 12px; text-align: right; }
.print-actions button { margin-top: 0; }
.statement-sheet { display: flex; flex-direction: column; width: min(100%, 210mm); min-width: 680px; min-height: 297mm; margin: 0 auto; padding: 12mm; border: 1px solid #dce5ea; background: #fff; color: #17222c; box-shadow: 0 4px 22px #15283a10; }
.statement-heading { text-align: center; }
.institution-kh { color: #009a49; font-family: Khmer OS Muol Light, serif; font-size: 1.2rem; font-weight: 700; letter-spacing: .03em; }
.institution { color: #009a49; font-family: Georgia, serif; font-size: 1.2rem; font-weight: 700; letter-spacing: .03em; }
.statement-heading h2 { margin-top: 24px; padding-top: 14px; border-top: 1px solid #009a49; font-size: 1.1rem; font-family: Khmer OS Muol Light, serif; font-weight: 700; letter-spacing: .03em; }
.account-details { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px 24px; margin: 18px 0; font-size: .8rem; }
.account-details div { display: flex; gap: 8px; min-width: 0; }
.account-details dt { flex: 0 0 96px; color: #526370; }
.account-details dd { margin: 0; overflow-wrap: anywhere; }
.account-details .address { grid-column: 1 / -1; }
.table-wrap { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-size: .76rem; text-align: left; }
th, td { padding: 7px 8px; border: 1px solid #b6c2c7; vertical-align: top; }
thead th { background: #f2f7f4; font-size: .7rem; text-transform: uppercase; }
td.amount { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
.balance-row th, .balance-row td { font-weight: 700; background: #f8faf9; }
.signatures { display: flex; justify-content: space-around; gap: 24px; margin-top: auto; padding-top: 34px; font-size: .8rem; font-weight: 650; text-align: center; }
.signatures div { width: 180px; }
.signatures span { display: block; margin-top: 62px; border-bottom: 1px dashed #71808a; }
@media (max-width: 720px) { .statement-sheet { margin: 0; } }
@page { size: A4; margin: 12mm; }
@media print {
  :global(html), :global(body), :global(#__nuxt), :global(.portal), :global(.portal > .main) { background: #fff !important; height: auto !important; min-height: 0 !important; }
  :global(.sidebar), :global(.back-to-reports), .intro, form, .print-actions { display: none !important; }
  :global(.portal) { display: block !important; min-height: 0 !important; }
  :global(.portal > .main) { display: block !important; width: 100% !important; max-width: none !important; margin: 0 !important; padding: 0 !important; }
  .statement, .statement-results, .table-wrap { overflow: visible; height: auto; min-height: 0; margin: 0; padding: 0; background: #fff; }
  .statement-sheet { width: 100%; min-width: 0; min-height: 0; margin: 0; padding: 0; border: 0; box-shadow: none; }
  table { font-size: 8pt; }
  thead { display: table-header-group; }
  tr, .signatures { break-inside: avoid; }
}
</style>

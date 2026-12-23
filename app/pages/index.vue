<script setup lang="ts">
import { administrationItems, reportCategories } from '../report-catalog'
import { formatReportDate } from '#shared/report-dates'
import CustomerPreview from './customer-preview.vue'
import CustomerEnquiry from './customer-enquiry.vue'
import LoanOutstanding from './loans/loan-outstanding.vue'
import CreditManagement from './loans/credit-management.vue'
import LoanDisbursements from './loans/loan-disbursements.vue'
import AccountStatement from './accounts/account-statement.vue'
import BalanceSheetDetails from './finance/balance-sheet-details.vue'
import Roles from './administration/roles.vue'
import CreateUser from './administration/create-user.vue'
import UserRoleAssignment from './administration/user-role-assignment.vue'
import AuditLogs from './administration/audit-logs.vue'
import ResultFontSize from './administration/result-font-size.vue'
import ActiveLogins from './administration/active-logins.vue'
import ExportHistory from './administration/export-history.vue'
import ReportCatalogManagement from './administration/report-catalog-management.vue'
import ConfiguredReport from './administration/configured-report.vue'

useSeoMeta({ title: 'Report catalog | Master Tool Reports' })

const route = useRoute()
const mainContent = ref<HTMLElement | null>(null)
function scrollToContentTop() {
  void nextTick(() => {
    if (window.matchMedia('(max-width: 720px)').matches) window.scrollTo({ top: 0 })
    else mainContent.value?.scrollTo({ top: 0 })
  })
}
function scrollContentFromSidebar(event: WheelEvent) {
  if (window.matchMedia('(max-width: 720px)').matches || !mainContent.value || event.ctrlKey) return
  event.preventDefault()
  const multiplier = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? mainContent.value.clientHeight : 1
  mainContent.value.scrollBy({ top: event.deltaY * multiplier, left: event.deltaX * multiplier })
}
const systemDate = ref('')
const systemDateStatus = ref<'loading' | 'ready' | 'error' | 'idle'>('idle')
const search = ref('')
const previewOnly = ref(false)
const catalogView = ref<'grid' | 'list'>('grid')
onMounted(() => {
  try { if (localStorage.getItem('report-catalog-view') === 'list') catalogView.value = 'list' } catch {}
  watch(catalogView, value => { try { localStorage.setItem('report-catalog-view', value) } catch {} })
})
const localDevelopment = import.meta.dev
const selectedDatabase = useState('report-database', () => '')
const reportAccess = ref<{ isAdmin: boolean; reports: string[] } | null>(null)
type CatalogRow = { module_key: string; module_name: string; report_key: string; display_name: string; description: string; custom: boolean }
const catalogRows = ref<CatalogRow[]>([])
const accessStatus = ref<'idle' | 'loading' | 'ready' | 'error'>('idle')
const signOutError = ref('')
const { data: session } = await useFetch<{ user: { username: string; isAdmin: boolean; roleName: string | null } | null }>('/api/auth/session')
const userRole = computed(() => {
  const user = session.value?.user
  if (!user) return ''
  return user.isAdmin ? (user.roleName ? `Administrator · ${user.roleName}` : 'Administrator') : (user.roleName || 'No role assigned')
})
async function signOut() {
  signOutError.value = ''
  try {
    await $fetch('/api/auth/logout', { method: 'POST', retry: 0 })
    await navigateTo('/login')
  } catch {
    signOutError.value = 'Could not sign out. Please try again.'
  }
}
onMounted(() => {
  watch(selectedDatabase, async (databaseId, _old, onCleanup) => {
    systemDate.value = ''
    if (!databaseId) { systemDateStatus.value = 'idle'; return }
    systemDateStatus.value = 'loading'
    const controller = new AbortController()
    onCleanup(() => controller.abort())
    try {
      const response = await $fetch<{ date: string }>('/api/system-date', {
        headers: { 'x-report-database': databaseId }, signal: controller.signal, retry: 0, cache: 'no-store'
      })
      if (!controller.signal.aborted) {
        systemDate.value = String(formatReportDate(response.date))
        systemDateStatus.value = 'ready'
      }
    } catch {
      if (!controller.signal.aborted) systemDateStatus.value = 'error'
    }
  }, { immediate: true })
})
const { data: databases, error: databasesError } = await useFetch<{ id: string; label: string }[]>('/api/databases', { default: () => [] })
watch(databases, items => { if (!items.some(item => item.id === selectedDatabase.value)) selectedDatabase.value = items[0]?.id ?? '' }, { immediate: true })
const openReport = ref('')
function openSidebarCatalog(event: MouseEvent) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  openReport.value = ''
  scrollToContentTop()
}
const customReport = computed(() => catalogRows.value.find(row => row.custom && openReport.value === 'custom:' + row.report_key))
onMounted(() => {
  watch(selectedDatabase, async (databaseId, _old, onCleanup) => {
    reportAccess.value = null
    catalogRows.value = []
    openReport.value = ''
    if (!databaseId) { accessStatus.value = 'idle'; return }
    const controller = new AbortController()
    onCleanup(() => controller.abort())
    accessStatus.value = 'loading'
    try {
      const [response, catalog] = await Promise.all([
        $fetch<{ isAdmin: boolean; reports: string[] }>('/api/auth/report-access', { headers: { 'x-report-database': databaseId }, signal: controller.signal, retry: 0, cache: 'no-store' }),
        $fetch<{ reports: CatalogRow[] }>('/api/catalog', { headers: { 'x-report-database': databaseId }, signal: controller.signal, retry: 0, cache: 'no-store' })
      ])
      if (!controller.signal.aborted) { reportAccess.value = response; catalogRows.value = catalog.reports; accessStatus.value = 'ready' }
    } catch {
      if (!controller.signal.aborted) accessStatus.value = 'error'
    }
  }, { immediate: true })
})
const reportComponents = {
  '/customer-preview': CustomerPreview,
  '/customer-enquiry': CustomerEnquiry,
  '/loan-outstanding': LoanOutstanding,
  '/credit-management': CreditManagement,
  '/loan-disbursements': LoanDisbursements,
  '/account-statement': AccountStatement,
  '/balance-sheet-details': BalanceSheetDetails,
  '/roles': Roles,
  '/create-user': CreateUser,
  '/user-role-assignment': UserRoleAssignment,
  '/audit-logs': AuditLogs,
  '/result-font-size': ResultFontSize,
  '/active-logins': ActiveLogins,
  '/export-history': ExportHistory,
  '/report-catalog-management': ReportCatalogManagement
}
const selectedReport = computed(() => reportComponents[openReport.value as keyof typeof reportComponents])
watch(() => route.query.module, () => { openReport.value = ''; scrollToContentTop() })
watch(openReport, scrollToContentTop)
const availableCategories = computed(() => {
  if (!reportAccess.value) return []
  const defaults = new Map(reportCategories.flatMap(module => module.reports.map(report => [report.id, report] as const)))
  const groups = new Map<string, (typeof reportCategories)[number]>()
  for (const row of catalogRows.value) {
    if (!groups.has(row.module_key)) groups.set(row.module_key, { id: row.module_key, name: row.module_name, reports: [] })
    const original = defaults.get(row.report_key)
    groups.get(row.module_key)!.reports.push({ ...(original ?? {}), id: row.report_key, name: row.display_name, description: row.description, ...(row.custom && !original?.path ? { path: 'custom:' + row.report_key, preview: false } : {}) })
  }
  const categoryOrder = new Map(reportCategories.map((item, index) => [item.id, index]))
  const reportOrder = new Map(reportCategories.flatMap(item => item.reports).map((item, index) => [item.id, index]))
  return [...groups.values()]
    .map(group => ({ ...group, reports: group.reports.sort((a, b) => (reportOrder.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (reportOrder.get(b.id) ?? Number.MAX_SAFE_INTEGER) || a.name.localeCompare(b.name)) }))
    .sort((a, b) => (categoryOrder.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (categoryOrder.get(b.id) ?? Number.MAX_SAFE_INTEGER) || a.name.localeCompare(b.name))
})
async function refreshCatalog() {
  const databaseId = selectedDatabase.value
  if (!databaseId) return
  try {
    const result = await $fetch<{ reports: CatalogRow[] }>('/api/catalog', { headers: { 'x-report-database': databaseId }, retry: 0, cache: 'no-store' })
    if (selectedDatabase.value === databaseId) catalogRows.value = result.reports
  } catch { accessStatus.value = 'error' }
}
const category = computed(() => availableCategories.value.find(item => item.id === route.query.module))
const isAdministration = computed(() => reportAccess.value?.isAdmin === true && route.query.module === 'administration')
const totalReports = computed(() => availableCategories.value.reduce((total, item) => total + item.reports.length, 0))

const groups = computed(() => {
  const term = search.value.trim().toLowerCase()
  const visibleCategories = category.value ? [category.value] : availableCategories.value

  return visibleCategories
    .map((item) => ({
      ...item,
      reports: item.reports.filter((report) => {
        const matches = [item.name, report.name, report.description]
          .some((value) => value.toLowerCase().includes(term))
        return matches && (!previewOnly.value || report.preview)
      })
    }))
    .filter((item) => item.reports.length > 0)
})

const filteredCount = computed(() =>
  groups.value.reduce((total, item) => total + item.reports.length, 0)
)
</script>

<template>
  <div class="portal">
    <aside class="sidebar" @wheel="scrollContentFromSidebar">
      <NuxtLink to="/" class="brand" @click="openSidebarCatalog">
        <span class="brand-mark" aria-hidden="true">MT</span>
        <span>Master Tool Reports</span>
      </NuxtLink>

      <div class="system-date" aria-label="Selected database system date" aria-live="polite">
        <span>System date</span>
        <strong>{{ systemDateStatus === 'loading' ? 'Loading…' : systemDateStatus === 'error' ? 'Unavailable' : systemDate || '—' }}</strong>
      </div>

      <div class="database-selector">
        <label for="report-database">Database</label>
        <select id="report-database" v-model="selectedDatabase" :disabled="databases.length < 2" aria-describedby="database-help">
          <option v-if="!databases.length" value="">No database available</option>
          <option v-for="database in databases" :key="database.id" :value="database.id">{{ database.label }}</option>
        </select>
        <p id="database-help">{{ databasesError ? 'Unable to load databases.' : !databases.length ? 'No database is available for your account.' : databases.length === 1 ? 'One database is available.' : 'Choose a reporting database.' }}</p>
      </div>

      <nav aria-label="Report modules">
        <h2 class="nav-label">Reports</h2>
        <div class="nav-list">
          <NuxtLink
            to="/"
            @click="openSidebarCatalog"
            :class="{ active: !category && !isAdministration }"
            :aria-current="!category && !isAdministration ? 'page' : undefined"
          >
            All reports <span>{{ totalReports }}</span>
          </NuxtLink>
          <NuxtLink
            v-for="item in availableCategories"
            :key="item.id"
            :to="{ path: '/', query: { module: item.id } }"
            @click="openSidebarCatalog"
            :class="{ active: category?.id === item.id }"
            :aria-current="category?.id === item.id ? 'page' : undefined"
          >
            {{ item.name }} <span>{{ item.reports.length }}</span>
          </NuxtLink>
        </div>
      </nav>

      <nav v-if="reportAccess?.isAdmin" aria-label="Administration">
        <h2 class="nav-label">Administration</h2>
        <div class="nav-list">
          <NuxtLink
            :to="{ path: '/', query: { module: 'administration' } }"
            @click="openSidebarCatalog"
            :class="{ active: isAdministration }"
            :aria-current="isAdministration ? 'page' : undefined"
          >
            Administration tools <span>{{ administrationItems.length }}</span>
          </NuxtLink>
        </div>
      </nav>
      <button class="sign-out" type="button" @click="signOut">Sign out</button>
      <p v-if="signOutError" class="sign-out-error" role="alert">{{ signOutError }}</p>
      <footer v-if="session?.user" class="signed-in-user" aria-label="Signed-in user">
        <span>Signed in as <strong>{{ session.user.username }}</strong></span>
        <span>{{ userRole }}</span>
      </footer>
    </aside>

    <main ref="mainContent" class="main">
      <template v-if="customReport">
        <button class="back-to-reports" type="button" @click="openReport = ''">← Back to reports</button>
        <ConfiguredReport :key="selectedDatabase + customReport.report_key" :report-key="customReport.report_key" :report-name="customReport.display_name" />
      </template>
      <template v-else-if="selectedReport">
        <button class="back-to-reports" type="button" @click="openReport = ''">← Back to reports</button>
        <component :is="selectedReport" :key="selectedDatabase" embedded @catalog-changed="refreshCatalog" />
      </template>
      <template v-else>
      <header class="page-header branded-header"><span class="banner-brand" aria-label="CRED Finance Ltd."><span class="banner-logo" aria-hidden="true"></span><span>CRED FINANCE LTD.</span></span>
        <div class="page-heading">
          <h1>{{ isAdministration ? 'Administration' : category?.name ?? 'Report catalog' }}</h1>
          <p v-if="isAdministration">Manage access and reporting operations as each tool becomes available.</p>
          <p v-else-if="category">Browse reports in this module.</p>
          <p v-else>{{ totalReports }} reports across {{ availableCategories.length }} modules.</p>
        </div>
      </header>

      <ul v-if="isAdministration" class="card-grid admin-grid">
        <li v-for="item in administrationItems" :key="item.name" class="card">
          <span class="status">{{ ['Create User', 'Roles', 'Report access / roles', 'Active logins', 'Results font size', 'Audit logs', 'Export history', 'Report catalog management'].includes(item.name) ? 'Setup' : 'Planned' }}</span>
          <h2>{{ item.name }}</h2>
          <p>{{ item.description }}</p>
          <button v-if="item.name === 'Roles'" type="button" class="open-preview" @click="openReport = '/roles'">Roles <span aria-hidden="true">→</span></button>
          <button v-else-if="item.name === 'Create User'" type="button" class="open-preview" @click="openReport = '/create-user'">Create User <span aria-hidden="true">→</span></button>
          <button v-else-if="item.name === 'Report access / roles'" type="button" class="open-preview" @click="openReport = '/user-role-assignment'">Assign role <span aria-hidden="true">→</span></button>
          <button v-else-if="item.name === 'Export history'" type="button" class="open-preview" @click="openReport = '/export-history'">Export history <span aria-hidden="true">→</span></button>
          <button v-else-if="item.name === 'Results font size'" type="button" class="open-preview" @click="openReport = '/result-font-size'">Adjust font size <span aria-hidden="true">→</span></button>
          <button v-else-if="item.name === 'Audit logs'" type="button" class="open-preview" @click="openReport = '/audit-logs'">Audit logs <span aria-hidden="true">→</span></button>
          <button v-else-if="item.name === 'Active logins'" type="button" class="open-preview" @click="openReport = '/active-logins'">Active logins <span aria-hidden="true">→</span></button>
          <button v-else-if="item.name === 'Report catalog management'" type="button" class="open-preview" @click="openReport = '/report-catalog-management'">Manage catalog <span aria-hidden="true">→</span></button>
        </li>
      </ul>

      <template v-else>
        <p v-if="accessStatus === 'loading'">Loading report access…</p>
        <p v-else-if="accessStatus === 'error'" role="alert">Unable to load report access for the selected database.</p>
        <p v-else-if="reportAccess && !reportAccess.isAdmin">Assigned reports are shown. Branch-scoped access is available only for reviewed reports.</p>
        <div class="filters">
          <label class="search">
            <span class="search-label">Search reports</span>
            <input v-model="search" type="search" placeholder="Report name or keyword">
          </label>
          <label class="preview-filter">
            <input v-model="previewOnly" type="checkbox">
            Previews only
          </label>
          <p class="count" aria-live="polite">
            {{ filteredCount }} {{ filteredCount === 1 ? 'report' : 'reports' }}
          </p>
        </div>
        <div class="view-switch" aria-label="Report display">
          <button type="button" :class="{ selected: catalogView === 'grid' }" :aria-pressed="catalogView === 'grid'" aria-label="Grid view" title="Grid view" @click="catalogView = 'grid'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/></svg></button>
          <button type="button" :class="{ selected: catalogView === 'list' }" :aria-pressed="catalogView === 'list'" aria-label="List view" title="List view" @click="catalogView = 'list'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h4v4H3zM9 5h12v2H9zM3 10h4v4H3zM9 11h12v2H9zM3 16h4v4H3zM9 17h12v2H9z"/></svg></button>
        </div>

        <div v-if="groups.length === 0" class="empty">
          <h2>No matching reports</h2>
          <p>Try a different keyword or clear the preview filter.</p>
        </div>

        <section v-for="group in groups" :key="group.id" class="report-group" :aria-labelledby="group.id">
          <h2 :id="group.id">{{ group.name }}</h2>
          <ul class="card-grid" :class="{ 'list-view': catalogView === 'list' }">
            <li v-for="report in group.reports" :key="report.id" class="card">
              <span class="status" :class="{ ready: report.path && (!report.localOnly || localDevelopment) }">
                {{ report.path?.startsWith('custom:') ? 'Configured' : report.localOnly ? 'Development' : report.preview ? 'Preview' : 'Planned' }}
              </span>
              <h3>{{ report.name }}</h3>
              <p>{{ report.description }}</p>
              <button v-if="report.path && (!report.localOnly || localDevelopment)" type="button" class="open-preview" @click="openReport = report.path">
                {{ report.preview ? 'Open preview' : 'Open report' }} <span aria-hidden="true">→</span>
              </button>
            </li>
          </ul>
        </section>
      </template>
      </template>
    </main>
  </div>
</template>

<style scoped>
.portal {
  display: grid;
  width: 100%;
  grid-template-columns: 248px minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
}

.sidebar {
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
  box-sizing: border-box;
  overflow-y: auto;
  padding: 23px 16px;
  background: #142e3c;
  color: #dce8ec;
}
.sign-out { align-self: flex-start; margin: 22px 8px 0; padding: 8px 12px; border: 1px solid #86a9ab; border-radius: 7px; color: white; background: transparent; cursor: pointer; }
.sign-out-error { margin: 8px; color: #ffd3cc; font-size: .8rem; }
.signed-in-user { position: sticky; bottom: -23px; display: grid; gap: 3px; flex-shrink: 0; margin: auto 0 -23px; padding: 20px 8px 23px; background: #142e3c; color: #b3cbd0; font-size: .8rem; overflow-wrap: anywhere; }
.signed-in-user strong { color: white; }

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0 6px 32px;
  color: #fff;
  font-size: .95rem;
  font-weight: 700;
  text-decoration: none;
}

.brand-mark {
  display: grid;
  flex: 0 0 34px;
  aspect-ratio: 1;
  place-items: center;
  border-radius: 8px;
  color: #fff;
  background: #1a7362;
  font-size: .72rem;
  letter-spacing: .03em;
}

.system-date {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin: -16px 6px 20px;
  color: #b3cbd0;
  font-size: .8rem;
}

.system-date strong { color: #fff; font-variant-numeric: tabular-nums; }

.sidebar nav + nav {
  margin-top: 24px;
}

.database-selector {
  display: grid;
  gap: 6px;
  margin: -12px 6px 24px;
}

.database-selector label {
  color: #a9c5cc;
  font-size: .75rem;
  font-weight: 650;
  letter-spacing: .055em;
  text-transform: uppercase;
}

.database-selector select {
  width: 100%;
  min-height: 40px;
  padding: 8px 10px;
  border: 1px solid #52747c;
  border-radius: 7px;
  color: #e4eef0;
  background: #1d414c;
  font: inherit;
  font-size: .85rem;
  opacity: 1;
}

.database-selector select:not(:disabled) { cursor: pointer; }
.database-selector select:focus-visible { outline: 2px solid #a0e8dc; outline-offset: 3px; }

.database-selector p {
  color: #b3cbd0;
  font-size: .75rem;
  line-height: 1.4;
}

.nav-label {
  margin: 0 8px 8px;
  color: #a9c5cc;
  font-size: .75rem;
  letter-spacing: .055em;
  text-transform: uppercase;
}

.nav-list {
  display: grid;
  gap: 3px;
}

.nav-list a {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 10px;
  border-radius: 7px;
  color: inherit;
  font-size: .875rem;
  text-decoration: none;
}

.nav-list a span {
  color: #b3cbd0;
  font-variant-numeric: tabular-nums;
}

.nav-list a:hover, .nav-list a.active {
  background: #24505a;
  color: #fff;
}

.nav-list a.active {
  font-weight: 650;
}

.main {
  height: 100%;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  margin-inline: auto;
  padding: 24px clamp(16px, 1.5vw, 28px) 48px;
}

.page-header {
  display: flex;
  align-items: center;
  min-height: 150px;
  padding: 26px clamp(20px, 4vw, 38px);
  border-radius: 14px;
  color: #fff;
  background:
    radial-gradient(ellipse at 106% -35%, #258477 0%, transparent 65%),
    linear-gradient(115deg, #112938, #123f43);
}


h1, h2, h3, p {
  margin: 0;
}

h1 {
  font-size: clamp(1.8rem, 4vw, 2.7rem);
  font-weight: 650;
  letter-spacing: -.035em;
}

.page-header p {
  margin-top: 8px;
  color: #d1e7e4;
  line-height: 1.5;
}

.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 14px 20px;
  margin-block: 24px 26px;
  padding: 16px;
  border: 1px solid #dce5ea;
  border-radius: 10px;
  background: #fff;
}

.search {
  display: grid;
  flex: 1 1 240px;
  min-width: 0;
  gap: 5px;
  font-size: .875rem;
  font-weight: 650;
}

.search input {
  width: 100%;
  min-height: 40px;
  padding: 8px 12px;
  border: 1px solid #aebfc9;
  border-radius: 7px;
  color: inherit;
  background: #fff;
  font: inherit;
  font-weight: 400;
}

.preview-filter {
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  gap: 7px;
  cursor: pointer;
  font-size: .875rem;
}

.preview-filter input {
  accent-color: #116053;
}

.count {
  align-self: end;
  padding-block: 11px;
  color: #516474;
  font-size: .875rem;
}

.report-group + .report-group {
  margin-top: 24px;
}

.report-group h2, .empty h2 {
  margin-bottom: 10px;
  font-size: 1.15rem;
}

.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 245px), 1fr));
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.view-switch { display:flex; justify-content:flex-end; gap:4px; margin:-18px 0 12px; }
.view-switch button { display:grid; place-items:center; width:34px; height:34px; padding:6px; border:1px solid #dce5ea; border-radius:6px; color:#71818a; background:white; cursor:pointer; }
.view-switch button.selected { color:#e6ae00; background:#fff9e0; border-color:#e6c960; }
.view-switch svg { width:20px; height:20px; fill:currentColor; }
.card-grid.list-view { grid-template-columns:minmax(0,1fr); gap:8px; }
.list-view .card { display:grid; grid-template-columns:90px minmax(180px, 260px) minmax(0, 1fr) auto; align-items:center; gap:12px; padding:12px 16px; }
.list-view .card h3, .list-view .card p, .list-view .card .open-preview { margin:0; }
.list-view .card .status { justify-self:start; }
@media (max-width: 720px) { .list-view .card { grid-template-columns:minmax(0,1fr); gap:6px; } }

.admin-grid {
  margin-top: 24px;
}

.card, .empty {
  padding: 16px;
  border: 1px solid #dce5ea;
  border-radius: 10px;
  background: #fff;
}

.card h2, .card h3 {
  margin: 8px 0 4px;
  font-size: 1rem;
}

.card p, .empty p {
  color: #516474;
  font-size: .875rem;
  line-height: 1.5;
}

.status {
  display: inline-block;
  padding: 3px 8px;
  border-radius: 999px;
  color: #495b66;
  background: #eaf0f2;
  font-size: .75rem;
  font-weight: 650;
}

.status.ready {
  color: #14574b;
  background: #dcf1e9;
}

.open-preview {
  display: inline-block;
  margin-top: 12px;
  padding: 0;
  border: 0;
  background: transparent;
  font-family: inherit;
  text-decoration: underline;
  cursor: pointer;
  color: #116053;
  font-size: .875rem;
  font-weight: 650;
  text-underline-offset: 3px;
}

.back-to-reports {
  margin-bottom: 16px;
  padding: 8px 0;
  border: 0;
  background: transparent;
  color: #116053;
  font: inherit;
  font-weight: 650;
  cursor: pointer;
}

a:focus-visible, input:focus-visible, button:focus-visible {
  outline: 2px solid #218876;
  outline-offset: 3px;
}

.sidebar a:focus-visible {
  outline-color: #a0e8dc;
}

@media (max-width: 720px) {
  .portal {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto;
    height: auto;
    min-height: 100vh;
    overflow: visible;
  }

  .sidebar {
    position: static;
    height: auto;
    padding: 16px;
  }

  .signed-in-user { position: static; margin: 0; padding-bottom: 0; }

  .brand {
    margin-bottom: 16px;
  }

  .system-date { max-width: 320px; margin: 0 6px 16px; }

  .database-selector {
    max-width: 320px;
    margin: 0 6px 16px;
  }

  .nav-list {
    display: flex;
    overflow-x: auto;
    padding: 3px 4px 6px;
  }

  .nav-list a {
    flex: 0 0 auto;
  }

  .sidebar nav + nav {
    margin-top: 12px;
  }

  .main {
    height: auto;
    overflow: visible;
    padding: 20px 16px 40px;
  }
}
</style>

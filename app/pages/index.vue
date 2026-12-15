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

useSeoMeta({ title: 'Report catalog | Master Tool Reports' })

const route = useRoute()
const systemDate = ref('')
const systemDateStatus = ref<'loading' | 'ready' | 'error' | 'idle'>('idle')
const search = ref('')
const previewOnly = ref(false)
const localDevelopment = import.meta.dev
const selectedDatabase = useState('report-database', () => '')
const signOutError = ref('')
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
const reportComponents = {
  '/customer-preview': CustomerPreview,
  '/customer-enquiry': CustomerEnquiry,
  '/loan-outstanding': LoanOutstanding,
  '/credit-management': CreditManagement,
  '/loan-disbursements': LoanDisbursements,
  '/account-statement': AccountStatement,
  '/balance-sheet-details': BalanceSheetDetails
}
const selectedReport = computed(() => reportComponents[openReport.value as keyof typeof reportComponents])
watch(() => route.query.module, () => { openReport.value = '' })
const category = computed(() => reportCategories.find(item => item.id === route.query.module))
const isAdministration = computed(() => route.query.module === 'administration')
const totalReports = reportCategories.reduce((total, item) => total + item.reports.length, 0)

const groups = computed(() => {
  const term = search.value.trim().toLowerCase()
  const visibleCategories = category.value ? [category.value] : reportCategories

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
    <aside class="sidebar">
      <NuxtLink to="/" class="brand">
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
        <p id="database-help">{{ databasesError ? 'Unable to load databases.' : databases.length < 2 ? 'One database is configured.' : 'Choose a reporting database.' }}</p>
      </div>

      <nav aria-label="Report modules">
        <h2 class="nav-label">Reports</h2>
        <div class="nav-list">
          <NuxtLink
            to="/"
            :class="{ active: !category && !isAdministration }"
            :aria-current="!category && !isAdministration ? 'page' : undefined"
          >
            All reports <span>{{ totalReports }}</span>
          </NuxtLink>
          <NuxtLink
            v-for="item in reportCategories"
            :key="item.id"
            :to="{ path: '/', query: { module: item.id } }"
            :class="{ active: category?.id === item.id }"
            :aria-current="category?.id === item.id ? 'page' : undefined"
          >
            {{ item.name }} <span>{{ item.reports.length }}</span>
          </NuxtLink>
        </div>
      </nav>

      <nav aria-label="Administration">
        <h2 class="nav-label">Administration</h2>
        <div class="nav-list">
          <NuxtLink
            :to="{ path: '/', query: { module: 'administration' } }"
            :class="{ active: isAdministration }"
            :aria-current="isAdministration ? 'page' : undefined"
          >
            Administration tools <span>{{ administrationItems.length }}</span>
          </NuxtLink>
        </div>
      </nav>
      <button class="sign-out" type="button" @click="signOut">Sign out</button>
      <p v-if="signOutError" class="sign-out-error" role="alert">{{ signOutError }}</p>
    </aside>

    <main class="main">
      <template v-if="selectedReport">
        <button class="back-to-reports" type="button" @click="openReport = ''">← Back to reports</button>
        <component :is="selectedReport" :key="selectedDatabase" embedded />
      </template>
      <template v-else>
      <header class="page-header">
        <div class="page-heading">
          <h1>{{ isAdministration ? 'Administration' : category?.name ?? 'Report catalog' }}</h1>
          <p v-if="isAdministration">Manage access and reporting operations as each tool becomes available.</p>
          <p v-else-if="category">Browse reports in this module.</p>
          <p v-else>{{ totalReports }} reports across {{ reportCategories.length }} modules.</p>
        </div>
      </header>

      <ul v-if="isAdministration" class="card-grid admin-grid">
        <li v-for="item in administrationItems" :key="item.name" class="card">
          <span class="status">Planned</span>
          <h2>{{ item.name }}</h2>
          <p>{{ item.description }}</p>
        </li>
      </ul>

      <template v-else>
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

        <div v-if="groups.length === 0" class="empty">
          <h2>No matching reports</h2>
          <p>Try a different keyword or clear the preview filter.</p>
        </div>

        <section v-for="group in groups" :key="group.id" class="report-group" :aria-labelledby="group.id">
          <h2 :id="group.id">{{ group.name }}</h2>
          <ul class="card-grid">
            <li v-for="report in group.reports" :key="report.id" class="card">
              <span class="status" :class="{ ready: report.path && (!report.localOnly || localDevelopment) }">
                {{ report.localOnly ? 'Local only' : report.preview ? 'Preview' : 'Planned' }}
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
  grid-template-columns: 248px minmax(0, 1fr);
  min-height: 100vh;
}

.sidebar {
  position: sticky;
  top: 0;
  align-self: start;
  height: 100vh;
  overflow-y: auto;
  padding: 23px 16px;
  background: #142e3c;
  color: #dce8ec;
}
.sign-out { margin: 22px 8px 0; padding: 8px 12px; border: 1px solid #86a9ab; border-radius: 7px; color: white; background: transparent; cursor: pointer; }
.sign-out-error { margin: 8px; color: #ffd3cc; font-size: .8rem; }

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
  }

  .sidebar {
    position: static;
    height: auto;
    padding: 16px;
  }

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
    padding: 20px 16px 40px;
  }
}
</style>

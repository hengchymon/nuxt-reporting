<script setup lang="ts">
defineProps<{ embedded?: boolean }>()
type ReportRow = Record<string, unknown>
const selectedDatabase = useState('report-database', () => '')

useSeoMeta({
  title: 'Customer preview | Master Tool Reports',
  description: 'Preview records from the customer reporting source.'
})

const { data, status, execute, error } = useFetch<{ data: ReportRow[] }>(
  '/api/reports/transaction-summary',
  { server: false, immediate: false, headers: computed(() => ({ 'x-report-database': selectedDatabase.value })) }
)

const rows = computed(() => data.value?.data ?? [])
const columns = computed(() => [...new Set(rows.value.flatMap(row => Object.keys(row)))])
const busy = computed(() => status.value === 'pending')

function columnLabel(key: string) {
  const words = key.replace(/_/g, ' ').replace(/([a-z0-9])([A-Z])/g, '$1 $2')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

function cellText(value: unknown) {
  if (value === null || value === undefined) return '—'
  return typeof value === 'object' ? JSON.stringify(value) : String(value)
}
</script>

<template>
  <div class="workspace">
    <header v-if="!embedded" class="topbar">
      <div class="topbar-inner">
        <NuxtLink to="/" class="brand">
          <span class="brand-mark" aria-hidden="true">MT</span>
          Master Tool Reports
        </NuxtLink>
        <nav aria-label="Main navigation">
          <NuxtLink :to="{ path: '/', query: { module: 'customers' } }">Back to Customers</NuxtLink>
        </nav>
      </div>
    </header>

    <div id="report" class="main" :class="{ embedded }">
      <section class="intro branded-header" aria-labelledby="page-title"><span class="banner-brand" aria-label="CRED Finance Ltd."><span class="banner-logo" aria-hidden="true"></span><span>CRED FINANCE LTD.</span></span>
        <h1 id="page-title">Customer preview</h1>
        <p>Inspect a sample of records from the customer reporting source.</p>
      </section>

      <section class="results" aria-labelledby="results-title" :aria-busy="busy">
        <header class="results-header">
          <div>
            <h2 id="results-title">Results</h2>
            <p aria-live="polite">
              {{ status === 'success' ? `${rows.length} ${rows.length === 1 ? 'row' : 'rows'} loaded` : 'Up to 10 rows per preview' }}
            </p>
          </div>
          <button type="button" :disabled="busy" @click="execute()">
            {{ busy ? 'Loading…' : status === 'success' ? 'Reload preview' : 'Load preview' }}
          </button>
        </header>

        <div v-if="status === 'error'" class="state error-state" role="alert">
          <h3>Unable to load records</h3>
          <p>{{ error?.statusCode === 403 ? 'Branch-scoped access for this report is not yet available.' : 'Check the SQL Server connection and try again.' }}</p>
        </div>
        <div v-else-if="busy" class="state" role="status">
          <span class="spinner" aria-hidden="true"></span>
          <h3>Loading records</h3>
        </div>
        <div v-else-if="rows.length && columns.length" class="table-wrap" tabindex="0" aria-label="Preview results">
          <table aria-label="Reporting database preview">
            <thead>
              <tr>
                <th v-for="column in columns" :key="column" scope="col">{{ columnLabel(column) }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, index) in rows" :key="index">
                <td v-for="column in columns" :key="column">{{ cellText(row[column]) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-else class="state">
          <span class="table-mark" aria-hidden="true"></span>
          <h3>{{ status === 'success' ? 'No records returned' : 'No preview loaded' }}</h3>
          <p v-if="status !== 'success'">Select Load preview to see a sample.</p>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.workspace {
  min-height: 100vh;
}

.topbar {
  background: #fff;
  border-bottom: 1px solid #dce5ea;
}

.topbar-inner, .main {
  width: min(1080px, calc(100% - 64px));
  margin-inline: auto;
}

.topbar-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 68px;
  gap: 16px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  color: #15283a;
  font-weight: 650;
  text-decoration: none;
}

.brand-mark {
  display: grid;
  width: 36px;
  aspect-ratio: 1;
  place-items: center;
  border-radius: 9px;
  color: #fff;
  background: #116053;
  font-size: 0.75rem;
  letter-spacing: 0.04em;
}

nav a {
  color: #125f53;
  font-size: 0.875rem;
  font-weight: 600;
  text-decoration-thickness: 2px;
  text-underline-offset: 6px;
}

.main {
  padding-block: 40px 72px;
}

.main.embedded {
  width: 100%;
  padding-block: 0;
}

.intro {
  padding: clamp(24px, 5vw, 44px);
  min-height: 190px;
  border-radius: 16px;
  background:
    radial-gradient(ellipse at 104% -20%, #227d6e 0%, transparent 62%),
    linear-gradient(115deg, #112938, #103e42);
  color: #fff;
}

h1, h2, h3, p {
  margin: 0;
}

h1 {
  font-size: clamp(2rem, 4.8vw, 3rem);
  font-weight: 650;
  letter-spacing: -0.04em;
}

.intro p {
  margin-top: 10px;
  color: #d1e7e4;
  line-height: 1.6;
}

.results {
  margin-top: 24px;
  overflow: hidden;
  border: 1px solid #dce5ea;
  border-radius: 14px;
  background: #fff;
  box-shadow: 0 6px 24px #1b3e5410;
}

.results-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  padding: 22px 26px;
  border-bottom: 1px solid #e3ebef;
}

h2 {
  font-size: 1.25rem;
  font-weight: 650;
}

.results-header p, .state p {
  margin-top: 4px;
  color: #516474;
  font-size: 0.875rem;
  line-height: 1.55;
}

button {
  min-width: 124px;
  min-height: 44px;
  padding: 10px 16px;
  border: 0;
  border-radius: 8px;
  color: #fff;
  background: #116053;
  font: inherit;
  font-size: 0.875rem;
  font-weight: 650;
  cursor: pointer;
}

button:hover:not(:disabled) {
  background: #0a4d42;
}

button:disabled {
  opacity: 0.75;
  cursor: wait;
}

button:focus-visible, a:focus-visible, .table-wrap:focus-visible {
  outline: 2px solid #178171;
  outline-offset: 4px;
}

.state {
  display: grid;
  min-height: 214px;
  place-content: center;
  justify-items: center;
  padding: 28px 20px;
  text-align: center;
}

.state h3 {
  font-size: 1rem;
  font-weight: 650;
}

.error-state {
  color: #a82a2b;
}

.table-mark {
  width: 36px;
  height: 28px;
  margin-bottom: 14px;
  border: 2px solid #467e75;
  border-radius: 5px;
  background:
    linear-gradient(#467e75, #467e75) center / 100% 1px no-repeat,
    linear-gradient(#467e75, #467e75) center / 1px 100% no-repeat,
    #eef7f5;
}

.spinner {
  width: 26px;
  aspect-ratio: 1;
  margin-bottom: 12px;
  border: 3px solid #dcece9;
  border-top-color: #116053;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.table-wrap {
  overflow: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;
  text-align: left;
}

th, td {
  min-width: 112px;
  max-width: 320px;
  padding: 12px 16px;
  border-bottom: 1px solid #e8eef1;
  overflow-wrap: anywhere;
}

th {
  background: #eef5f4;
  color: #284e49;
  font-weight: 650;
}

tbody tr:nth-child(even) {
  background: #f7f9fa;
}

@media (max-width: 580px) {
  .topbar-inner, .main {
    width: calc(100% - 32px);
  }

  .main {
    padding-block-start: 24px;
  }

  .intro {
    min-height: auto;
  }

  .results-header {
    flex-wrap: wrap;
    padding: 16px;
  }

  .brand {
    gap: 8px;
    font-size: 0.875rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .spinner {
    animation: none;
  }
}
</style>

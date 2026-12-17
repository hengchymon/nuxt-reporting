<script setup lang="ts">
import ReportBuilder from './report-builder.vue'
defineProps<{ embedded?: boolean }>()
const emit = defineEmits<{ 'catalog-changed': [] }>()
useSeoMeta({ title: 'Report catalog management | Master Tool Reports' })
type Module = { module_key: string; display_name: string }
type Report = { report_key: string; display_name: string; description: string; module_key: string | null; active: boolean; removed_at?: string | null }
const modules = ref<Module[]>([])
const reports = ref<Report[]>([])
const availableReports = computed(() => reports.value.filter(report => !report.removed_at))
const trashedReports = computed(() => reports.value.filter(report => !!report.removed_at))
const reportView = ref<'reports' | 'trash'>('reports')
const search = ref('')
const editing = ref(false)
const form = reactive({ reportKey: '', name: '', description: '', moduleKey: '', active: true })
const moduleForm = reactive({ moduleKey: '', name: '' })
const loading = ref(true)
const saving = ref(false)
const savingModule = ref(false)
const message = ref('')
const builder = ref<{ selectReport: (reportKey: string) => void; removeReport: (reportKey: string) => void } | null>(null)
const removing = ref('')
const reportForm = ref<HTMLElement | null>(null)
const requestFetch = useRequestFetch()
const filteredReports = computed(() => {
  const term = search.value.trim().toLowerCase()
  const source = reportView.value === 'trash' ? trashedReports.value : availableReports.value
  return source.filter(report => [report.report_key, report.display_name, modules.value.find(item => item.module_key === report.module_key)?.display_name ?? ''].some(value => value.toLowerCase().includes(term)))
})
async function load() {
  loading.value = true
  message.value = ''
  try {
    const result = await requestFetch<{ modules: Module[]; reports: Report[] }>('/api/admin/catalog')
    modules.value = result.modules
    reports.value = result.reports
    if (!form.moduleKey) form.moduleKey = modules.value[0]?.module_key ?? ''
  } catch { message.value = 'Unable to load the catalog. Administrator access is required.' }
  finally { loading.value = false }
}
function reset() {
  editing.value = false
  Object.assign(form, { reportKey: '', name: '', description: '', moduleKey: modules.value[0]?.module_key ?? '', active: true })
}
function edit(report: Report) {
  editing.value = true
  Object.assign(form, { reportKey: report.report_key, name: report.display_name, description: report.description, moduleKey: report.module_key ?? '', active: report.active })
  builder.value?.selectReport(report.report_key)
  reportForm.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  message.value = ''
}
async function save() {
  if (saving.value) return
  saving.value = true
  message.value = ''
  try {
    const result = await $fetch<{ report: Report }>('/api/admin/catalog', { method: editing.value ? 'PUT' : 'POST', body: { ...form }, retry: 0 })
    const remaining = reports.value.filter(item => item.report_key !== result.report.report_key)
    reports.value = [...remaining, result.report].sort((a, b) => a.display_name.localeCompare(b.display_name))
    message.value = editing.value ? 'Report updated.' : 'Report added.'
    emit('catalog-changed')
    reset()
  } catch (error) {
    const response = error as { statusCode?: number; data?: { statusMessage?: string } }
    message.value = response.statusCode === 409 ? 'That report key already exists.' : response.data?.statusMessage || 'Unable to save the report.'
  } finally { saving.value = false }
}
async function createModule() {
  if (savingModule.value) return
  savingModule.value = true
  message.value = ''
  try {
    const result = await $fetch<{ module: Module }>('/api/admin/catalog-modules', { method: 'POST', body: { ...moduleForm }, retry: 0 })
    modules.value = [...modules.value, result.module].sort((a, b) => a.display_name.localeCompare(b.display_name))
    form.moduleKey = result.module.module_key
    moduleForm.moduleKey = ''
    moduleForm.name = ''
    message.value = 'Module added.'
    emit('catalog-changed')
  } catch (error) {
    const response = error as { statusCode?: number; data?: { statusMessage?: string } }
    message.value = response.statusCode === 409 ? 'That module key already exists.' : response.data?.statusMessage || 'Unable to add the module.'
  } finally { savingModule.value = false }
}
async function removeReport(report: Report) {
  if (removing.value || !window.confirm(`Move “${report.display_name}” to Trash? Its configurations and assignments will be kept for restoration.`)) return
  removing.value = report.report_key
  message.value = ''
  try {
    const result = await $fetch<{ report: Report }>('/api/admin/catalog', { method: 'DELETE', body: { reportKey: report.report_key }, retry: 0 })
    reports.value = reports.value.map(item => item.report_key === report.report_key ? result.report : item)
    if (form.reportKey === report.report_key) reset()
    builder.value?.removeReport(report.report_key)
    message.value = 'Report moved to Trash.'
    emit('catalog-changed')
  } catch (error) {
    message.value = (error as { data?: { statusMessage?: string } }).data?.statusMessage || 'Unable to remove the report.'
  } finally { removing.value = '' }
}
async function restoreReport(report: Report) {
  if (removing.value) return
  removing.value = report.report_key
  message.value = ''
  try {
    const result = await $fetch<{report: Report}>('/api/admin/catalog-restore', { method: 'POST', body: { reportKey: report.report_key }, retry: 0 })
    reports.value = reports.value.map(item => item.report_key === report.report_key ? result.report : item)
    message.value = 'Report restored.'
    emit('catalog-changed')
  } catch (error) { message.value = (error as {data?: {statusMessage?: string}}).data?.statusMessage || 'Unable to restore the report.' }
  finally { removing.value = '' }
}
async function deleteReport(report: Report) {
  if (removing.value || !window.confirm(`Permanently delete “${report.display_name}”? Its saved configurations and report assignments will be deleted and cannot be restored. The SQL procedure, export history, and audit history will be kept.`)) return
  removing.value = report.report_key
  message.value = ''
  try {
    await $fetch('/api/admin/catalog-purge', { method: 'DELETE', body: { reportKey: report.report_key }, retry: 0 })
    reports.value = reports.value.filter(item => item.report_key !== report.report_key)
    message.value = 'Report permanently deleted.'
  } catch (error) { message.value = (error as {data?: {statusMessage?: string}}).data?.statusMessage || 'Unable to delete the report.' }
  finally { removing.value = '' }
}
onMounted(load)
</script>
<template>
  <section class="catalog-admin">
    <header class="hero branded-header"><span class="banner-brand" aria-label="CRED Finance Ltd."><span class="banner-logo" aria-hidden="true"></span><span>CRED FINANCE LTD.</span></span><h1>Report catalog management</h1><p>Maintain report names, modules, and availability.</p></header>
    <p class="help">Edit a report to load its procedure and filters below. Save report details and the procedure definition separately.</p>
    <p v-if="message" class="message" role="status">{{ message }}</p>
    <p v-if="loading">Loading catalog…</p>
    <template v-else>
      <div class="grid">
        <section ref="reportForm" class="panel">
          <h2>{{ editing ? 'Edit report' : 'Add report' }}</h2>
          <form @submit.prevent="save">
            <label>Report key<input v-model="form.reportKey" :disabled="editing" pattern="[a-z0-9]+(-[a-z0-9]+)*" maxlength="80" placeholder="e.g. loan-summary" required></label>
            <label>Report name<input v-model="form.name" minlength="2" maxlength="120" required></label>
            <label>Module<select v-model="form.moduleKey" required><option value="" disabled>Select a module</option><option v-for="item in modules" :key="item.module_key" :value="item.module_key">{{ item.display_name }}</option></select></label>
            <label>Description<textarea v-model="form.description" maxlength="500" rows="3" /></label>
            <label class="check"><input v-model="form.active" type="checkbox"> Available in catalog</label>
            <div class="actions"><button type="submit" :disabled="saving || !modules.length">{{ saving ? 'Saving…' : editing ? 'Save changes' : 'Add report' }}</button><button v-if="editing" type="button" class="secondary" :disabled="saving" @click="reset">Cancel</button></div>
          </form>
        </section>
        <section class="panel">
          <h2>Add module</h2>
          <form @submit.prevent="createModule">
            <label>Module key<input v-model="moduleForm.moduleKey" pattern="[a-z0-9]+(-[a-z0-9]+)*" maxlength="80" placeholder="e.g. operations" required></label>
            <label>Module name<input v-model="moduleForm.name" minlength="2" maxlength="120" required></label>
            <div class="actions"><button type="submit" :disabled="savingModule">{{ savingModule ? 'Adding…' : 'Add module' }}</button></div>
          </form>
        </section>
      </div>
      <ReportBuilder ref="builder" :reports="availableReports" @saved="emit('catalog-changed')" />
      <section class="panel">
        <div class="heading"><h2>{{ reportView === 'trash' ? 'Trash' : 'Reports' }}</h2><label class="search">Search<input v-model="search" type="search" placeholder="Name, key, or module"></label></div>
        <div class="views" aria-label="Report list"><button type="button" :class="{ selected: reportView === 'reports' }" :aria-pressed="reportView === 'reports'" @click="reportView = 'reports'">Reports ({{ availableReports.length }})</button><button type="button" :class="{ selected: reportView === 'trash' }" :aria-pressed="reportView === 'trash'" @click="reportView = 'trash'">Trash ({{ trashedReports.length }})</button></div>
        <p v-if="reportView === 'trash'" class="help">Reports in Trash can be restored with their saved configurations and assignments.</p>
        <p v-if="!filteredReports.length">{{ reportView === 'trash' ? 'No matching reports in Trash.' : 'No reports found.' }}</p>
        <div v-else class="table-wrap">
          <table><thead><tr><th>Report</th><th>Key</th><th>Module</th><th>Status</th><th></th></tr></thead>
            <tbody><tr v-for="report in filteredReports" :key="report.report_key"><td>{{ report.display_name }}</td><td>{{ report.report_key }}</td><td>{{ modules.find(item => item.module_key === report.module_key)?.display_name ?? '—' }}</td><td>{{ report.removed_at ? 'In Trash' : report.active ? 'Available' : 'Disabled' }}</td><td><div class="actions"><template v-if="report.removed_at"><button type="button" class="secondary" :disabled="!!removing" @click="restoreReport(report)">Restore</button><button type="button" class="secondary remove" :disabled="!!removing" @click="deleteReport(report)">Delete permanently</button></template><template v-else><button type="button" class="secondary" :disabled="!!removing" @click="edit(report)">Edit</button><button type="button" class="secondary remove" :disabled="!!removing" @click="removeReport(report)">{{ removing === report.report_key ? 'Moving…' : 'Move to Trash' }}</button></template></div></td></tr></tbody>
          </table>
        </div>
      </section>
    </template>
  </section>
</template>
<style scoped>
.catalog-admin { display: grid; gap: 12px; }
.hero { padding: 22px 26px; border-radius: 12px; color: white; background: linear-gradient(110deg, #102a38, #13584f); }
h1 { margin: 0 0 8px; font-size: 1.6rem; } .hero p { margin: 0; } h2 { margin: 0 0 14px; font-size: 1rem; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 14px; align-items: start; }
.panel { min-width: 0; padding: 18px; border: 1px solid #d8e2e7; border-radius: 10px; background: white; }
form { display: grid; gap: 12px; } label { display: grid; gap: 6px; font-size: .85rem; font-weight: 700; }
input:not([type='checkbox']), select, textarea { width: 100%; min-height: 36px; padding: 7px 10px; border: 1px solid #8ca4ac; border-radius: 8px; background: white; color: #15283a; font: inherit; font-weight: 400; }
.check { display: flex; align-items: center; } .actions { display: flex; gap: 8px; }
.remove { color: #a12222; border-color: #c78080; }
.views { display:flex; flex-wrap:wrap; gap:8px; margin:14px 0; } .views button { color:#15283a; background:#eaf0f2; border-color:transparent; } .views button.selected { color:white; background:#126457; }
button { min-height: 36px; padding: 8px 14px; border: 1px solid #126457; border-radius: 8px; color: white; background: #126457; font: inherit; font-weight: 700; cursor: pointer; }
button:disabled { opacity: .55; } .secondary { color: #15283a; background: white; border-color: #8ca4ac; }
.help { margin: 0; color: #526875; font-size: .85rem; } .message { margin: 0; color: #125f53; }
.heading { display: flex; align-items: end; flex-wrap: wrap; justify-content: space-between; gap: 12px; } .heading h2 { margin: 0; } .search { min-width: 220px; }
.table-wrap { overflow-x: auto; margin-top: 14px; } table { width: 100%; border-collapse: collapse; font-size: .85rem; } th, td { padding: 9px; border-bottom: 1px solid #d8e2e7; text-align: left; } th { background: #eef5f4; }
</style>

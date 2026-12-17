<script setup lang="ts">
defineProps<{ embedded?: boolean }>()
type Role = { id: string; name: string }
type Report = { report_key: string; display_name: string; module_name: string }
type Branch = { code: string; name: string }
type Database = { id: string; label: string }
const roles = ref<Role[]>([])
const database = useState('report-database', () => '')
const roleId = ref('')
const reports = ref<Report[]>([])
const branches = ref<Branch[]>([])
const selectedReports = ref<string[]>([])
const selectedBranches = ref<string[]>([])
const tab = ref<'reports' | 'branches' | 'databases'>('reports')
const availableDatabases = ref<Database[]>([])
const selectedDatabases = ref<string[]>([])
const loadingDatabases = ref(false)
const databasesLoaded = ref(false)
const savingDatabases = ref(false)
let databaseLoadVersion = 0
const loadingAccess = ref(false)
const savingAccess = ref(false)
const accessLoaded = ref(false)
const groupedReports = computed(() => {
  const groups: Record<string, Report[]> = {}
  for (const report of reports.value) (groups[report.module_name] ??= []).push(report)
  return groups
})
function allSelected(keys: string[], selection: string[]) {
  return keys.length > 0 && keys.every(key => selection.includes(key))
}
function someSelected(keys: string[], selection: string[]) {
  const count = keys.filter(key => selection.includes(key)).length
  return count > 0 && count < keys.length
}
function toggleReports(items: Report[], event: Event) {
  const keys = items.map(item => item.report_key)
  const checked = (event.target as HTMLInputElement).checked
  selectedReports.value = checked
    ? [...new Set([...selectedReports.value, ...keys])]
    : selectedReports.value.filter(key => !keys.includes(key))
}
function toggleBranches(event: Event) {
  const codes = branches.value.map(branch => branch.code)
  const checked = (event.target as HTMLInputElement).checked
  selectedBranches.value = checked
    ? [...new Set([...selectedBranches.value, ...codes])]
    : selectedBranches.value.filter(code => !codes.includes(code))
}
function toggleDatabases(event: Event) {
  const ids = availableDatabases.value.map(item => item.id)
  const checked = (event.target as HTMLInputElement).checked
  selectedDatabases.value = checked
    ? [...new Set([...selectedDatabases.value, ...ids])]
    : selectedDatabases.value.filter(id => !ids.includes(id))
}
let loadVersion = 0
const name = ref('')
const loading = ref(true)
const creating = ref(false)
const message = ref('')
const requestFetch = useRequestFetch()
async function loadRoles() {
  loading.value = true
  message.value = ''
  try { roles.value = (await requestFetch<{ roles: Role[] }>('/api/admin/roles')).roles; roleId.value = roles.value[0]?.id ?? '' }
  catch { message.value = 'Unable to load roles. Administrator access is required.' }
  finally { loading.value = false }
}
async function createRole() {
  if (creating.value) return
  creating.value = true
  message.value = ''
  try {
    const result = await $fetch<{ role: Role }>('/api/admin/roles', { method: 'POST', body: { name: name.value }, retry: 0 })
    roles.value = [...roles.value, result.role].sort((a, b) => a.name.localeCompare(b.name))
    roleId.value = result.role.id
    name.value = ''
    message.value = 'Role created.'
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode
    message.value = status === 409 ? 'This role name already exists.' : status === 400 ? 'Enter a role name with 2–80 characters.' : 'Unable to create role.'
  } finally { creating.value = false }
}
async function loadAccess() {
  const version = ++loadVersion
  accessLoaded.value = false
  selectedReports.value = []
  selectedBranches.value = []
  reports.value = []
  branches.value = []
  if (!roleId.value || !database.value) { loadingAccess.value = false; return }
  loadingAccess.value = true
  message.value = ''
  try {
    const result = await $fetch<{ reports: Report[]; branches: Branch[]; selectedReports: string[]; selectedBranches: string[] }>('/api/admin/role-access', { headers: { 'x-report-database': database.value }, query: { roleId: roleId.value }, retry: 0 })
    if (version !== loadVersion) return
    reports.value = result.reports
    branches.value = result.branches
    selectedReports.value = result.selectedReports
    selectedBranches.value = result.selectedBranches
    accessLoaded.value = true
  } catch { if (version === loadVersion) message.value = 'Unable to load reports and branches for this database.' }
  finally { if (version === loadVersion) loadingAccess.value = false }
}
async function saveAccess() {
  if (!accessLoaded.value || savingAccess.value) return
  savingAccess.value = true
  message.value = ''
  try {
    await $fetch('/api/admin/role-access', { method: 'PUT', headers: { 'x-report-database': database.value }, body: { roleId: roleId.value, reports: selectedReports.value, branches: selectedBranches.value }, retry: 0 })
    message.value = 'Report and branch assignments saved.'
  } catch { message.value = 'Unable to save assignments.' }
  finally { savingAccess.value = false }
}
async function loadDatabases() {
  const version = ++databaseLoadVersion
  databasesLoaded.value = false
  selectedDatabases.value = []
  availableDatabases.value = []
  if (!roleId.value) { loadingDatabases.value = false; return }
  loadingDatabases.value = true
  try {
    const result = await $fetch<{ databases: Database[]; selected: string[] }>('/api/admin/role-databases', { query: { roleId: roleId.value }, retry: 0 })
    if (version !== databaseLoadVersion) return
    availableDatabases.value = result.databases
    selectedDatabases.value = result.selected.filter(id => result.databases.some(database => database.id === id))
    databasesLoaded.value = true
  } catch { if (version === databaseLoadVersion) message.value = 'Unable to load database assignments.' }
  finally { if (version === databaseLoadVersion) loadingDatabases.value = false }
}
async function saveDatabases() {
  if (!databasesLoaded.value || savingDatabases.value) return
  savingDatabases.value = true
  message.value = ''
  try {
    await $fetch('/api/admin/role-databases', { method: 'PUT', body: { roleId: roleId.value, databases: selectedDatabases.value }, retry: 0 })
    message.value = 'Database assignments saved.'
  } catch { message.value = 'Unable to save database assignments.' }
  finally { savingDatabases.value = false }
}
watch(roleId, loadDatabases)
watch([roleId, database], loadAccess)
onMounted(loadRoles)
</script>
<template>
  <section class="roles">
    <header class="hero branded-header"><span class="banner-brand" aria-label="CRED Finance Ltd."><span class="banner-logo" aria-hidden="true"></span><span>CRED FINANCE LTD.</span></span><h1>Roles</h1><p>Create and view named roles.</p></header>
    <p class="notice">Assignments are saved, but report APIs do not yet enforce role or branch access.</p>
    <div class="grid">
      <section class="panel">
        <h2>Create Role</h2>
        <form @submit.prevent="createRole">
          <label>Role name<input v-model="name" minlength="2" maxlength="80" required placeholder="e.g. Branch Manager"></label>
          <button type="submit" :disabled="creating">{{ creating ? 'Creating…' : 'Create role' }}</button>
        </form>
      </section>
      <section class="panel">
        <h2>Existing Roles</h2>
        <p v-if="loading">Loading roles…</p>
        <p v-else-if="!roles.length">No roles created yet.</p>
        <ul v-else><li v-for="role in roles" :key="role.id">{{ role.name }}</li></ul>
      </section>
    </div>
    <section class="panel">
      <h2>Assign databases, reports and branches</h2>
      <label>Role<select v-model="roleId" :disabled="savingAccess || savingDatabases"><option value="">Select a role</option><option v-for="item in roles" :key="item.id" :value="item.id">{{ item.name }}</option></select></label>
      <p class="help">Report and branch assignments apply to the database selected in the sidebar.</p>
      <div class="tabs" role="tablist" aria-label="Role assignments">
        <button type="button" role="tab" :aria-selected="tab === 'databases'" :class="{ active: tab === 'databases' }" @click="tab = 'databases'">Databases ({{ selectedDatabases.length }})</button>
        <button type="button" role="tab" :aria-selected="tab === 'reports'" :class="{ active: tab === 'reports' }" @click="tab = 'reports'">Reports ({{ selectedReports.length }})</button>
        <button type="button" role="tab" :aria-selected="tab === 'branches'" :class="{ active: tab === 'branches' }" @click="tab = 'branches'">Branches ({{ selectedBranches.length }})</button>
      </div>
      <template v-if="tab === 'databases'">
        <p v-if="loadingDatabases">Loading databases…</p>
        <p v-else-if="!roleId">Select a role to assign databases.</p>
        <div v-else-if="databasesLoaded" role="tabpanel" class="group">
          <p v-if="!availableDatabases.length">No databases configured.</p>
          <template v-else>
            <label class="check select-all"><input type="checkbox" :checked="allSelected(availableDatabases.map(item => item.id), selectedDatabases)" :indeterminate="someSelected(availableDatabases.map(item => item.id), selectedDatabases)" :disabled="savingDatabases" @change="toggleDatabases($event)"> Select all databases</label>
            <label v-for="item in availableDatabases" :key="item.id" class="check"><input v-model="selectedDatabases" type="checkbox" :value="item.id" :disabled="savingDatabases"> {{ item.label }}</label>
          </template>
          <button type="button" :disabled="savingDatabases" @click="saveDatabases">{{ savingDatabases ? 'Saving…' : 'Save databases' }}</button>
        </div>
      </template>
      <template v-else>
      <p v-if="loadingAccess">Loading assignments…</p>
      <p v-else-if="!roleId">Select a role to assign access.</p>
      <p v-else-if="!database">Select a reporting database.</p>
      <template v-else-if="accessLoaded">
        <div v-if="tab === 'reports'" role="tabpanel" class="report-columns">
          <section v-for="(items, moduleName) in groupedReports" :key="moduleName" class="group">
            <h3>{{ moduleName }}</h3>
            <label class="check select-all"><input type="checkbox" :checked="allSelected(items.map(item => item.report_key), selectedReports)" :indeterminate="someSelected(items.map(item => item.report_key), selectedReports)" :disabled="savingAccess" @change="toggleReports(items, $event)"> Select all</label>
            <label v-for="report in items" :key="report.report_key" class="check"><input v-model="selectedReports" type="checkbox" :value="report.report_key" :disabled="savingAccess"> {{ report.display_name }}</label>
          </section>
        </div>
        <div v-else role="tabpanel" class="group">
          <p v-if="!branches.length">No branches found in the selected database.</p>
          <template v-else>
            <label class="check select-all"><input type="checkbox" :checked="allSelected(branches.map(branch => branch.code), selectedBranches)" :indeterminate="someSelected(branches.map(branch => branch.code), selectedBranches)" :disabled="savingAccess" @change="toggleBranches($event)"> Select all branches</label>
            <div class="branch-columns"><label v-for="branch in branches" :key="branch.code" class="check"><input v-model="selectedBranches" type="checkbox" :value="branch.code" :disabled="savingAccess"> {{ branch.code }} — {{ branch.name }}</label></div>
          </template>
        </div>
        <button type="button" :disabled="savingAccess" @click="saveAccess">{{ savingAccess ? 'Saving…' : 'Save assignments' }}</button>
      </template>
      </template>
    </section>
    <p v-if="message" role="status">{{ message }}</p>
  </section>
</template>
<style scoped>
.roles { display: grid; gap: 14px; }
.hero { padding: 22px 26px; border-radius: 12px; color: white; background: linear-gradient(110deg, #102a38, #13584f); }
h1 { margin: 0 0 8px; font-size: 1.6rem; } .hero p { margin: 0; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; }
.panel { padding: 20px; border: 1px solid #d8e2e7; border-radius: 10px; background: white; }
h2 { margin: 0 0 16px; font-size: 1rem; } label { display: grid; gap: 6px; font-weight: 700; font-size: .9rem; }
input { width: 100%; padding: 9px; border: 1px solid #8ca4ac; border-radius: 8px; font: inherit; }
select { width: 100%; max-width: 400px; padding: 9px; border: 1px solid #8ca4ac; border-radius: 8px; background: white; }
.help { color: #526875; font-size: .85rem; } .tabs { display: flex; gap: 8px; border-bottom: 1px solid #d8e2e7; }
.tabs button { margin: 0; background: #edf3f4; color: #15283a; border-radius: 8px 8px 0 0; }
.tabs button.active { background: #126457; color: white; } .group { padding: 12px 0; } .group h3 { margin: 0 0 10px; font-size: .95rem; }
.check { display: flex; align-items: center; gap: 8px; margin: 8px 0; font-weight: 400; } .check input { width: auto; }
.select-all { font-weight: 700; }
.report-columns, .branch-columns { columns: 3; column-gap: 24px; }
.report-columns .group, .branch-columns .check { break-inside: avoid; }
@media (max-width: 900px) { .report-columns, .branch-columns { columns: 2; } }
@media (max-width: 560px) { .report-columns, .branch-columns { columns: 1; } }
button { margin-top: 16px; padding: 10px 15px; border: 0; border-radius: 8px; color: white; background: #126457; cursor: pointer; }
button:disabled { opacity: .6; } .notice { margin: 0; color: #855017; } ul { padding-left: 20px; }
</style>

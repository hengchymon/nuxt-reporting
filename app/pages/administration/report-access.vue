<script setup lang="ts">
defineProps<{ embedded?: boolean }>()
type AccessData = { users: { id: string; username: string; active: boolean; is_admin: boolean; role_id?: string | null }[]; roles: { id: string; name: string }[]; reports: { report_key: string; display_name: string }[]; branches: { code: string; name: string }[]; grants: { user_id: string; report_key: string; branch_code: string }[] }
const database = useState('report-database', () => '')
const data = shallowRef<AccessData | null>(null)
const userId = ref('')
const reportKey = ref('')
const selectedBranches = ref<string[]>([])
const message = ref('')
const busy = ref(false)
const saving = ref(false)
const role = ref<'administrator' | 'user'>('user')
const savingRole = ref(false)
const namedRole = ref('')
const savingNamedRole = ref(false)
const session = useRequestFetch()
async function load() {
  data.value = null
  selectedBranches.value = []
  message.value = ''
  if (!database.value) return
  busy.value = true
  try {
    data.value = await session<AccessData>('/api/admin/access', { headers: { 'x-report-database': database.value } })
    userId.value = data.value.users[0]?.id ?? ''
    reportKey.value = data.value.reports[0]?.report_key ?? ''
    syncSelection()
  } catch { message.value = 'Unable to load access data. Check administrator access and the selected database connection.' }
  finally { busy.value = false }
}
function syncSelection() {
  selectedBranches.value = data.value?.grants.filter(g => g.user_id === userId.value && g.report_key === reportKey.value).map(g => g.branch_code) ?? []
  role.value = data.value?.users.find(user => user.id === userId.value)?.is_admin ? 'administrator' : 'user'
  namedRole.value = data.value?.users.find(user => user.id === userId.value)?.role_id ?? ''
}
async function saveNamedRole() {
  if (!userId.value || savingNamedRole.value) return
  savingNamedRole.value = true
  message.value = ''
  try {
    await $fetch('/api/admin/named-role', { method: 'PUT', body: { userId: userId.value, roleId: namedRole.value || null }, retry: 0 })
    if (data.value) data.value = { ...data.value, users: data.value.users.map(user => user.id === userId.value ? { ...user, role_id: namedRole.value || null } : user) }
    message.value = 'Named role assigned.'
  } catch { message.value = 'Unable to assign role.' }
  finally { savingNamedRole.value = false }
}
async function saveRole() {
  if (!userId.value || savingRole.value) return
  savingRole.value = true
  message.value = ''
  try {
    await $fetch('/api/admin/user-role', { method: 'PUT', body: { userId: userId.value, role: role.value }, retry: 0 })
    if (data.value) data.value = { ...data.value, users: data.value.users.map(user => user.id === userId.value ? { ...user, is_admin: role.value === 'administrator' } : user) }
    message.value = 'User role updated.'
  } catch (error) {
    const failure = error as { data?: { statusMessage?: string; message?: string } }
    message.value = failure.data?.statusMessage || failure.data?.message || 'Unable to update user role.'
  } finally { savingRole.value = false }
}
async function save() {
  if (!userId.value || !reportKey.value || saving.value) return
  saving.value = true
  message.value = ''
  try {
    await $fetch('/api/admin/access', { method: 'PUT', headers: { 'x-report-database': database.value }, body: { userId: userId.value, reportKey: reportKey.value, branches: selectedBranches.value }, retry: 0 })
    const existing = data.value
    if (existing) data.value = { ...existing, grants: [...existing.grants.filter(g => g.user_id !== userId.value || g.report_key !== reportKey.value), ...selectedBranches.value.map(branch_code => ({ user_id: userId.value, report_key: reportKey.value, branch_code }))] }
    message.value = 'Assignments saved.'
  } catch { message.value = 'Unable to save assignments. Please try again.' }
  finally { saving.value = false }
}
watch([userId, reportKey], syncSelection)
watch(database, load, { immediate: true })
</script>
<template>
  <section class="access">
    <header class="hero branded-header"><span class="banner-brand" aria-label="CRED Finance Ltd."><span class="banner-logo" aria-hidden="true"></span><span>CRED FINANCE LTD.</span></span><h1>Report access / roles</h1><p>Assign branches to a user for each report in the selected database.</p></header>
    <p class="notice">Named roles and assignments are recorded, but report APIs do not yet enforce role or branch restrictions.</p>
    <p v-if="busy" class="status">Loading access data…</p>
    <div v-else-if="data" class="columns">
      <section class="panel">
        <h2>Branch</h2>
        <div class="panel-body">
          <p class="help">Select branches for the user and report chosen under Roles.</p>
          <p v-if="!data.branches.length">No branches found in the selected database.</p>
          <div v-else class="branches"><label v-for="branch in data.branches" :key="branch.code" class="branch"><input v-model="selectedBranches" type="checkbox" :value="branch.code"> {{ branch.code }} — {{ branch.name }}</label></div>
        </div>
      </section>
      <section class="panel">
        <h2>Roles</h2>
        <div class="panel-body">
          <p class="help">Choose a user, report, and branches.</p>
          <label>User<select v-model="userId"><option v-for="user in data.users" :key="user.id" :value="user.id">{{ user.username }}{{ user.is_admin ? ' (administrator)' : '' }}{{ user.active ? '' : ' (inactive)' }}</option></select></label>
          <label>Named role<select v-model="namedRole"><option value="">No named role</option><option v-for="item in data.roles" :key="item.id" :value="item.id">{{ item.name }}</option></select></label>
          <button type="button" :disabled="savingNamedRole || !userId" @click="saveNamedRole">{{ savingNamedRole ? 'Saving…' : 'Assign named role' }}</button>
          <label class="report-label">Access level<select v-model="role"><option value="user">User</option><option value="administrator">Administrator</option></select></label>
          <button type="button" :disabled="savingRole || !userId" @click="saveRole">{{ savingRole ? 'Saving…' : 'Save role' }}</button>
          <label class="report-label">Report<select v-model="reportKey"><option v-for="report in data.reports" :key="report.report_key" :value="report.report_key">{{ report.display_name }}</option></select></label>
          <button type="button" :disabled="saving || !userId || !reportKey" @click="save">{{ saving ? 'Saving…' : 'Save report and branches' }}</button>
        </div>
      </section>
    </div>
    <p v-if="message" class="status" role="status">{{ message }}</p>
  </section>
</template>
<style scoped>
.access { display: grid; gap: 12px; }
.hero { padding: 22px 26px; border-radius: 12px; color: white; background: linear-gradient(110deg, #102a38, #13584f); }
h1 { margin: 0 0 8px; font-size: 1.6rem; }
.hero p { margin: 0; }
.columns { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; align-items: stretch; }
.panel { min-width: 0; overflow: hidden; border: 1px solid #d8e2e7; border-radius: 10px; background: #f1f4f6; }
.panel h2 { margin: 0; padding: 12px 16px; background: #155c7c; color: white; font-size: 1rem; text-align: center; }
.panel-body { padding: 16px; }
.panel-body form, .branches { display: grid; gap: 12px; }
label { display: grid; gap: 6px; margin-bottom: 12px; font-size: .9rem; font-weight: 700; }
select { min-width: 0; width: 100%; padding: 9px; border: 1px solid #8ca4ac; border-radius: 8px; background: white; }
input:not([type='checkbox']) { min-width: 0; width: 100%; padding: 9px; border: 1px solid #8ca4ac; border-radius: 8px; background: white; }
.branch { display: flex; align-items: center; margin: 0; font-weight: 400; }
button { margin-top: 18px; padding: 10px 15px; color: white; background: #126457; border: 0; border-radius: 8px; font-weight: 700; cursor: pointer; }
button:disabled { opacity: .6; } .notice { margin: 0; color: #855017; } .help { margin: 0 0 14px; font-size: .85rem; color: #526875; } .report-label { margin-top: 22px; } .status { margin: 0; }
@media (max-width: 900px) { .columns { grid-template-columns: 1fr; } }
</style>

<script setup lang="ts">
defineProps<{ embedded?: boolean }>()
type User = { id: string; username: string; active: boolean; role_id: string | null }
type Role = { id: string; name: string }
const users = ref<User[]>([])
const roles = ref<Role[]>([])
const userId = ref('')
const roleId = ref('')
const loading = ref(true)
const saving = ref(false)
const message = ref('')
const requestFetch = useRequestFetch()
async function load() {
  loading.value = true
  message.value = ''
  try {
    const [userResult, roleResult] = await Promise.all([
      requestFetch<{ users: User[] }>('/api/admin/users'),
      requestFetch<{ roles: Role[] }>('/api/admin/roles')
    ])
    users.value = userResult.users
    roles.value = roleResult.roles
    userId.value = users.value[0]?.id ?? ''
    syncRole()
  } catch { message.value = 'Unable to load users and roles. Administrator access is required.' }
  finally { loading.value = false }
}
function syncRole() { roleId.value = users.value.find(user => user.id === userId.value)?.role_id ?? '' }
async function save() {
  if (!userId.value || saving.value) return
  saving.value = true
  message.value = ''
  const selectedUser = userId.value
  const selectedRole = roleId.value || null
  try {
    await $fetch('/api/admin/named-role', { method: 'PUT', body: { userId: selectedUser, roleId: selectedRole }, retry: 0 })
    users.value = users.value.map(user => user.id === selectedUser ? { ...user, role_id: selectedRole } : user)
    message.value = 'User role saved.'
  } catch { message.value = 'Unable to assign the role.' }
  finally { saving.value = false }
}
watch(userId, syncRole)
onMounted(load)
</script>
<template>
  <section class="assignment">
    <header class="hero branded-header"><span class="banner-brand" aria-label="CRED Finance Ltd."><span class="banner-logo" aria-hidden="true"></span><span>CRED FINANCE LTD.</span></span><h1>Report access / roles</h1><p>Select a user and assign a named role.</p></header>
    <p class="notice">Assignments are saved, but report APIs do not yet enforce role or branch access.</p>
    <section class="panel">
      <h2>Assign role to user</h2>
      <p v-if="loading">Loading users and roles…</p>
      <form v-else @submit.prevent="save">
        <label>User<select v-model="userId" :disabled="saving" required><option value="" disabled>Select a user</option><option v-for="user in users" :key="user.id" :value="user.id">{{ user.username }}{{ user.active ? '' : ' (inactive)' }}</option></select></label>
        <label>Role<select v-model="roleId" :disabled="saving"><option value="">No named role</option><option v-for="role in roles" :key="role.id" :value="role.id">{{ role.name }}</option></select></label>
        <p v-if="!roles.length" class="help">Create a role in Administration tools → Roles first.</p>
        <button type="submit" :disabled="saving || !userId">{{ saving ? 'Saving…' : 'Save assignment' }}</button>
      </form>
      <p v-if="message" role="status">{{ message }}</p>
    </section>
  </section>
</template>
<style scoped>
.assignment { display: grid; gap: 14px; }
.hero { padding: 22px 26px; border-radius: 12px; color: white; background: linear-gradient(110deg, #102a38, #13584f); }
h1 { margin: 0 0 8px; font-size: 1.6rem; } .hero p { margin: 0; }
.panel { padding: 20px; border: 1px solid #d8e2e7; border-radius: 10px; background: white; }
h2 { margin: 0 0 16px; font-size: 1rem; } form { display: grid; gap: 14px; max-width: 500px; }
label { display: grid; gap: 6px; font-weight: 700; font-size: .9rem; }
select { width: 100%; padding: 9px; border: 1px solid #8ca4ac; border-radius: 8px; background: white; font: inherit; }
button { justify-self: start; padding: 10px 15px; border: 0; border-radius: 8px; color: white; background: #126457; cursor: pointer; }
button:disabled { opacity: .6; } .notice { margin: 0; color: #855017; } .help { margin: 0; color: #526875; }
</style>

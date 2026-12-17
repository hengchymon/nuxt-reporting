<script setup lang="ts">
defineProps<{ embedded?: boolean }>()
type User = { id: string; username: string; active: boolean; is_admin: boolean }
const users = ref<User[]>([])
const username = ref('')
const password = ref('')
const editingId = ref('')
const active = ref(true)
const loading = ref(true)
const creating = ref(false)
const message = ref('')
const requestFetch = useRequestFetch()
async function loadUsers() {
  loading.value = true
  message.value = ''
  try { users.value = (await requestFetch<{ users: User[] }>('/api/admin/users')).users }
  catch { message.value = 'Unable to load users. Administrator access is required.' }
  finally { loading.value = false }
}
function editUser(user: User) {
  editingId.value = user.id
  username.value = user.username
  password.value = ''
  active.value = user.active
  message.value = ''
}
function resetForm() { editingId.value = ''; username.value = ''; password.value = ''; active.value = true }
async function createUser() {
  if (creating.value) return
  creating.value = true
  message.value = ''
  try {
    const editing = !!editingId.value
    const result = await $fetch<{ user: User }>('/api/admin/users', { method: editing ? 'PUT' : 'POST', body: editing ? { userId: editingId.value, username: username.value, password: password.value, active: active.value } : { username: username.value, password: password.value }, retry: 0 })
    users.value = [...users.value.filter(user => user.id !== result.user.id), result.user].sort((a, b) => a.username.localeCompare(b.username))
    resetForm()
    message.value = editing ? 'User updated.' : 'User created.'
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode
    message.value = (error as { data?: { statusMessage?: string } }).data?.statusMessage || (status === 409 ? 'Username already exists.' : 'Unable to save user.')
  } finally { creating.value = false }
}
onMounted(loadUsers)
</script>
<template>
  <section class="users">
    <header class="hero branded-header"><span class="banner-brand" aria-label="CRED Finance Ltd."><span class="banner-logo" aria-hidden="true"></span><span>CRED FINANCE LTD.</span></span><h1>User management</h1><p>Create and edit reporting users.</p></header>
    <div class="grid">
      <section class="panel">
        <h2>{{ editingId ? 'Edit user' : 'New user' }}</h2>
        <form @submit.prevent="createUser">
          <label>Username<input v-model="username" autocomplete="off" minlength="3" maxlength="64" required></label>
          <label>{{ editingId ? 'New password (optional)' : 'Password' }}<input v-model="password" type="password" autocomplete="new-password" minlength="4" maxlength="1024" :required="!editingId"></label>
          <label v-if="editingId" class="check"><input v-model="active" type="checkbox"> Active user</label>
          <p class="help">{{ editingId ? 'Leave the password blank to keep it. Changing it or deactivating the user ends their sessions.' : 'Use at least 4 characters for the password.' }}</p>
          <div class="actions"><button type="submit" :disabled="creating">{{ creating ? 'Saving…' : editingId ? 'Save changes' : 'Create user' }}</button><button v-if="editingId" type="button" class="secondary" :disabled="creating" @click="resetForm">Cancel</button></div>
        </form>
      </section>
      <section class="panel">
        <h2>Existing users</h2>
        <p v-if="loading">Loading users…</p>
        <p v-else-if="!users.length">No users found.</p>
        <ul v-else><li v-for="user in users" :key="user.id"><div><strong>{{ user.username }}</strong> <span>{{ user.is_admin ? 'Administrator' : 'User' }}{{ user.active ? '' : ' · Inactive' }}</span></div><button type="button" class="secondary" :disabled="creating" @click="editUser(user)">Edit</button></li></ul>
      </section>
    </div>
    <p v-if="message" role="status">{{ message }}</p>
  </section>
</template>
<style scoped>
.users { display: grid; gap: 14px; }
.hero { padding: 22px 26px; border-radius: 12px; color: white; background: linear-gradient(110deg, #102a38, #13584f); }
h1 { margin: 0 0 8px; font-size: 1.6rem; } .hero p { margin: 0; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; }
.panel { padding: 20px; border: 1px solid #d8e2e7; border-radius: 10px; background: white; }
h2 { margin: 0 0 16px; font-size: 1rem; } form { display: grid; gap: 12px; }
label { display: grid; gap: 6px; font-weight: 700; font-size: .9rem; }
input { width: 100%; padding: 9px; border: 1px solid #8ca4ac; border-radius: 8px; font: inherit; }
button { justify-self: start; padding: 10px 15px; border: 0; border-radius: 8px; color: white; background: #126457; cursor: pointer; }
button:disabled { opacity: .6; } .help { margin: 0; color: #526875; font-size: .85rem; }
.actions { display:flex; gap:8px; flex-wrap:wrap; } .secondary { color:#15283a; background:white; border:1px solid #8ca4ac; } .check { display:flex; align-items:center; } .check input { width:auto; } ul { padding:0; margin:0; list-style:none; } li { display:flex; justify-content:space-between; align-items:center; gap:12px; padding:8px 0; border-bottom:1px solid #e2eaed; } li span { color: #526875; font-size: .85rem; }
</style>

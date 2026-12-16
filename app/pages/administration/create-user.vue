<script setup lang="ts">
defineProps<{ embedded?: boolean }>()
type User = { id: string; username: string; active: boolean; is_admin: boolean }
const users = ref<User[]>([])
const username = ref('')
const password = ref('')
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
async function createUser() {
  if (creating.value) return
  creating.value = true
  message.value = ''
  try {
    const result = await $fetch<{ user: User }>('/api/admin/users', { method: 'POST', body: { username: username.value, password: password.value }, retry: 0 })
    users.value = [...users.value, result.user].sort((a, b) => a.username.localeCompare(b.username))
    username.value = ''
    password.value = ''
    message.value = 'User created.'
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode
    message.value = status === 409 ? 'Username already exists.' : status === 400 ? 'Check the username and password requirements.' : 'Unable to create user.'
  } finally { creating.value = false }
}
onMounted(loadUsers)
</script>
<template>
  <section class="users">
    <header class="hero"><h1>Create User</h1><p>Create and view reporting users.</p></header>
    <div class="grid">
      <section class="panel">
        <h2>New user</h2>
        <form @submit.prevent="createUser">
          <label>Username<input v-model="username" autocomplete="off" minlength="3" maxlength="64" required></label>
          <label>Password<input v-model="password" type="password" autocomplete="new-password" minlength="4" maxlength="1024" required></label>
          <p class="help">Use at least 4 characters for the password.</p>
          <button type="submit" :disabled="creating">{{ creating ? 'Creating…' : 'Create user' }}</button>
        </form>
      </section>
      <section class="panel">
        <h2>Existing users</h2>
        <p v-if="loading">Loading users…</p>
        <p v-else-if="!users.length">No users found.</p>
        <ul v-else><li v-for="user in users" :key="user.id">{{ user.username }} <span>{{ user.is_admin ? 'Administrator' : 'User' }}{{ user.active ? '' : ' · Inactive' }}</span></li></ul>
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
ul { padding-left: 20px; } li { margin-bottom: 8px; } li span { color: #526875; font-size: .85rem; }
</style>

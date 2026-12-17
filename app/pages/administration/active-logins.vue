<script setup lang="ts">
defineProps<{ embedded?: boolean }>()
useSeoMeta({ title: 'Active logins | Master Tool Reports' })
type User = { user_id: string; username: string; is_admin: boolean; role_name: string | null; session_count: number; latest_login: string; latest_expiry: string }
type Result = { users: User[]; hasMore: boolean }
const username = ref('')
const applied = ref('')
const page = ref(1)
const result = shallowRef<Result | null>(null)
const busy = ref(false)
const error = ref('')
async function load() {
  if (busy.value) return
  busy.value = true; error.value = ''
  try { result.value = await $fetch<Result>('/api/admin/active-logins', { query: {page:page.value,username:applied.value}, retry:0, cache:'no-store' }) }
  catch { result.value = null; error.value = 'Unable to load active logins. Administrator access is required.' }
  finally { busy.value = false }
}
function search() { applied.value = username.value.trim(); page.value = 1; void load() }
function go(next: number) { if (busy.value || next < 1 || (next > page.value && !result.value?.hasMore)) return; page.value = next; void load() }
function formatTime(value: string) { const date = new Date(value); return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('en-GB',{ dateStyle:'short', timeStyle:'medium' }).format(date) }
function role(user: User) { return user.is_admin ? (user.role_name ? `Administrator · ${user.role_name}` : 'Administrator') : (user.role_name || 'No role assigned') }
onMounted(load)
</script>
<template>
  <section class="active-logins">
    <header class="hero branded-header"><span class="banner-brand" aria-label="CRED Finance Ltd."><span class="banner-logo" aria-hidden="true"></span><span>CRED FINANCE LTD.</span></span><h1>Active logins</h1><p>Review users with active sessions.</p></header>
    <section class="panel">
      <form class="filters" @submit.prevent="search"><label>Username<input v-model="username" maxlength="64" placeholder="All users"></label><button :disabled="busy">Search</button><button class="secondary" type="button" :disabled="busy" @click="load">Refresh</button></form>
      <p class="help">Shows unexpired sessions for active users. A session can remain active after a user closes their browser. Times use your browser’s local time.</p>
    </section>
    <section class="panel"><h2>Users</h2>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <p v-else-if="busy && !result" role="status">Loading active logins…</p>
      <p v-else-if="result && !result.users.length">No active logins match these filters.</p>
      <div v-else-if="result" class="table-wrap"><table><thead><tr><th>Username</th><th>Role</th><th>Sessions</th><th>Latest sign-in</th><th>Latest expiry</th></tr></thead><tbody><tr v-for="user in result.users" :key="user.user_id"><td>{{ user.username }}</td><td>{{ role(user) }}</td><td>{{ user.session_count }}</td><td>{{ formatTime(user.latest_login) }}</td><td>{{ formatTime(user.latest_expiry) }}</td></tr></tbody></table></div>
      <div v-if="result" class="paging"><button class="secondary" type="button" :disabled="busy || page <= 1" @click="go(page-1)">Previous</button><span>Page {{ page }}</span><button class="secondary" type="button" :disabled="busy || !result.hasMore" @click="go(page+1)">Next</button></div>
    </section>
  </section>
</template>
<style scoped>
.active-logins { display:grid; gap:12px; } .hero { padding:22px 26px; border-radius:12px; color:white; background:linear-gradient(110deg,#102a38,#13584f); } h1 { margin:0 0 8px; font-size:1.6rem; } .hero p { margin:0; } .panel { min-width:0; padding:18px; border:1px solid #d8e2e7; border-radius:10px; background:white; } .filters { display:flex; align-items:end; flex-wrap:wrap; gap:12px; } label { display:grid; gap:6px; flex:1 1 180px; font-weight:700; font-size:.85rem; } input { box-sizing:border-box; width:100%; min-width:0; min-height:36px; padding:6px 10px; border:1px solid #8ca4ac; border-radius:8px; font:inherit; font-weight:400; } button { min-height:36px; padding:8px 14px; border:1px solid #126457; border-radius:8px; color:white; background:#126457; font:inherit; font-weight:700; cursor:pointer; } button:disabled { opacity:.55; } .secondary { color:#15283a; background:white; border-color:#8ca4ac; } .help { margin:12px 0 0; color:#526875; font-size:.8rem; } .error { color:#b42318; } h2 { margin:0; font-size:1rem; } .table-wrap { overflow-x:auto; margin-top:14px; } table { width:100%; border-collapse:collapse; font-size:.85rem; } th,td { padding:9px; border-bottom:1px solid #d8e2e7; text-align:left; } th { background:#eef5f4; white-space:nowrap; } .paging { display:flex; justify-content:flex-end; align-items:center; gap:10px; margin-top:14px; }
</style>

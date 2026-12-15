<script setup lang="ts">
definePageMeta({ layout: false })
useSeoMeta({ title: 'Sign in | Master Tool Reports' })
const username = ref('')
const password = ref('')
const busy = ref(false)
const errorMessage = ref('')
async function login() {
  if (busy.value) return
  busy.value = true
  errorMessage.value = ''
  try {
    await $fetch('/api/auth/login', { method: 'POST', body: { username: username.value, password: password.value }, retry: 0 })
    password.value = ''
    await navigateTo('/')
  } catch (error) {
    const failure = error as { statusCode?: number; response?: { status?: number }; data?: { statusCode?: number } }
    const status = failure.statusCode ?? failure.response?.status ?? failure.data?.statusCode
    errorMessage.value = status === 401 ? 'Invalid username or password.'
      : status === 429 ? 'Too many attempts. Try again later.'
      : status === 503 ? 'Login database unavailable. Check that PostgreSQL is running and the connection is configured.'
      : 'Could not sign in. Please try again.'
  } finally { busy.value = false }
}
</script>
<template>
  <main class="login-page">
    <section class="login-card">
      <div class="brand">MT</div>
      <h1>Master Tool Reports</h1>
      <p>Sign in to access reports.</p>
      <form @submit.prevent="login">
        <label>Username<input v-model="username" autocomplete="username" maxlength="64" required autofocus></label>
        <label>Password<input v-model="password" type="password" autocomplete="current-password" maxlength="1024" required></label>
        <p v-if="errorMessage" class="error" role="alert">{{ errorMessage }}</p>
        <button :disabled="busy" type="submit">{{ busy ? 'Signing in…' : 'Sign in' }}</button>
      </form>
    </section>
  </main>
</template>
<style scoped>
.login-page { min-height: 100vh; display: grid; place-items: center; padding: 24px; background: #edf3f4; }
.login-card { width: min(100%, 420px); padding: 32px; border: 1px solid #d8e2e7; border-radius: 16px; background: white; box-shadow: 0 12px 36px #102a3814; }
.brand { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 10px; color: white; background: #14705f; font-weight: 700; }
h1 { margin: 20px 0 6px; font-size: 1.5rem; }
p { color: #526875; }
form { display: grid; gap: 16px; margin-top: 24px; }
label { display: grid; gap: 6px; font-size: .9rem; font-weight: 700; }
input { width: 100%; padding: 11px; border: 1px solid #8ca4ac; border-radius: 8px; font: inherit; }
button { padding: 11px; border: 0; border-radius: 8px; color: white; background: #126457; font: inherit; font-weight: 700; cursor: pointer; }
button:disabled { opacity: .6; }
.error { margin: 0; color: #b42318; }
</style>

<script setup lang="ts">
const resultFontSize = useState('result-font-size', () => 14)
onMounted(() => {
  try { const saved = Number(localStorage.getItem('result-font-size')); if (Number.isInteger(saved) && saved >= 10 && saved <= 24) resultFontSize.value = saved } catch {}
  watch(resultFontSize, value => {
    document.documentElement.style.setProperty('--result-font-size', `${value}px`)
    try { localStorage.setItem('result-font-size', String(value)) } catch {}
  }, { immediate: true })
})
</script>
<template>
  <NuxtPage />
</template>

<style>
:root {
  color-scheme: light;
  font-family: "Segoe UI", system-ui, sans-serif;
  color: #15283a;
  background: #f3f6f8;
}

body {
  margin: 0;
}

@media screen and (min-width: 721px) {
  html, body, #__nuxt { width: 100%; height: 100%; }
  html, body { overflow: hidden; }
}

* {
  box-sizing: border-box;
}

/* Shared decorative banner for catalog, reports, and administration pages. */
.branded-header { position: relative; overflow: hidden; isolation: isolate; }
.branded-header::before {
  content: ''; position: absolute; z-index: 0; inset: 0 -20px 0 auto; width: 58%;
  background: url('./assets/images/administration-reference.jpg') right center / auto 125% no-repeat;
  mask-image: linear-gradient(to right, transparent, #000 26%); pointer-events: none;
}
.branded-header > * { position: relative; z-index: 1; }
@media (max-width: 720px) { .branded-header::before { width: 68%; opacity: .35; } }

.branded-header { padding-right: clamp(132px, 13vw, 190px) !important; }
.branded-header > .banner-brand { position: absolute; z-index: 2; right: 18px; top: 50%; transform: translateY(-50%); display: grid; justify-items: center; gap: 5px; color: white; font-size: clamp(.55rem, .7vw, .75rem); font-weight: 700; line-height: 1.1; text-align: center; white-space: nowrap; pointer-events: none; }
.banner-logo { display: block; width: clamp(55px, 5vw, 86px); aspect-ratio: 1; border-radius: 50%; background: white url('./assets/images/cred-logo.png') center / cover no-repeat; box-shadow: 0 2px 12px #092e2680; }
@media (max-width: 480px) { .branded-header { padding-right: 104px !important; } .branded-header > .banner-brand { right: 10px; font-size: .48rem; } .banner-logo { width: 52px; } }
@media screen {
.results table, .balance-report .table-wrap table, .statement-results table, .report .table table { font-size: var(--result-font-size, 14px) !important; }
}
</style>

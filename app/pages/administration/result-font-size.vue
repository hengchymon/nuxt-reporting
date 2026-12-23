<script setup lang="ts">
defineProps<{ embedded?: boolean }>()
const size = useState('result-font-size', () => 14)
function setSize(value: number) { size.value = Math.max(10, Math.min(24, value)) }
</script>
<template>
  <section class="settings">
    <header class="hero branded-header"><span class="banner-brand" aria-label="CRED Finance Ltd."><span class="banner-logo" aria-hidden="true"></span><span>CRED FINANCE LTD.</span></span><h1>Results font size</h1><p>Adjust the size of report result text.</p></header>
    <section class="panel"><label for="result-size">Font size: {{ size }} px</label><div class="controls"><button type="button" :disabled="size <= 10" @click="setSize(size - 1)">−</button><input id="result-size" type="range" min="10" max="24" step="1" :value="size" @input="setSize(Number(($event.target as HTMLInputElement).value))"><button type="button" :disabled="size >= 24" @click="setSize(size + 1)">+</button><button type="button" class="secondary" @click="setSize(14)">Reset</button></div><p>This setting is saved in this browser.</p><div class="preview"><table :style="{ fontSize: size + 'px' }"><thead><tr><th>Report</th><th>Amount</th></tr></thead><tbody><tr><td>Example result</td><td>1,250.00</td></tr></tbody></table></div></section>
  </section>
</template>
<style scoped>
.settings {display:grid;gap:12px}.hero{padding:22px 26px;border-radius:12px;color:white;background:linear-gradient(110deg,#102a38,#13584f)}h1{margin:0 0 8px;font-size:1.6rem}.hero p{margin:0}.panel{padding:20px;border:1px solid #d8e2e7;border-radius:10px;background:white}label{font-weight:700}.controls{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:14px 0}input{width:min(260px,100%)}button{min-width:38px;padding:8px 12px;border:1px solid #126457;border-radius:8px;color:white;background:#126457;font:inherit;cursor:pointer}button:disabled{opacity:.5}.secondary{color:#15283a;background:white;border-color:#8ca4ac}p{color:#526875;font-size:.85rem}.preview{overflow:auto}table{border-collapse:collapse;width:100%;max-width:500px}th,td{padding:8px;border-bottom:1px solid #d8e2e7;text-align:left}th{background:#eef5f4}
</style>

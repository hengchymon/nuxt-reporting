<script setup lang="ts">
import { toIsoDate } from '#shared/report-dates'

const props = defineProps<{ modelValue?: string; name: string; label: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const picker = ref<HTMLInputElement | null>(null)
const isoValue = computed(() => toIsoDate(props.modelValue ?? '') ?? '')

function openPicker() {
  const input = picker.value
  if (!input) return
  try { input.showPicker() } catch { input.focus(); input.click() }
}

function selectDate(event: Event) {
  const value = (event.target as HTMLInputElement).value
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  emit('update:modelValue', match ? `${match[3]}/${match[2]}/${match[1]}` : '')
}
</script>

<template>
  <div class="date-input">
    <input :value="modelValue" type="text" :name="name" maxlength="10" placeholder="dd/mm/yyyy" :aria-label="label" @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)">
    <button type="button" class="calendar-button" :aria-label="`Choose ${label} from calendar`" @click="openPicker">▦</button>
    <input ref="picker" class="native-picker" type="date" :value="isoValue" min="1753-01-01" tabindex="-1" aria-hidden="true" @input="selectDate">
  </div>
</template>

<style scoped>
.date-input { position: relative; display: flex; min-width: 0; }
.date-input input[type='text'] { width: 100%; min-width: 0; min-height: 36px; padding: 6px 42px 6px 10px; border: 1px solid #8ca4ac; border-radius: 8px; color: #15283a; background: #fff; font: inherit; font-weight: 400; }
.calendar-button { position: absolute; right: 2px; top: 2px; bottom: 2px; min-width: 34px; border: 0; border-radius: 6px; color: #125f53; background: transparent; font-size: 1.2rem; cursor: pointer; }
.calendar-button:hover { background: #eef5f4; }
.calendar-button:focus-visible, input:focus-visible { outline: 2px solid #178171; outline-offset: 2px; }
.native-picker { position: absolute; right: 0; bottom: 0; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
</style>

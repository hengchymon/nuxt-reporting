<script setup lang="ts">
import AccountStatement from './account-statement.vue'
definePageMeta({ validate: () => import.meta.dev })
</script>

<template>
  <AccountStatement />
</template>

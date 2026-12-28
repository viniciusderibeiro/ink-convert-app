<script setup lang="ts">
defineProps<{ percent: number; label: string }>()
</script>

<template>
  <div
    class="h-1.5 overflow-hidden rounded-full border border-current"
    role="progressbar"
    :aria-valuenow="percent"
    aria-valuemin="0"
    aria-valuemax="100"
    :aria-label="label"
  >
    <div class="h-full bg-current" :style="{ width: `${percent}%` }" />
  </div>
</template>

<script setup lang="ts">
import { CircleAlert, CircleCheck, Info } from '@lucide/vue'

defineProps<{ kind: 'info' | 'success' | 'error'; text: string }>()
const icons = { info: Info, success: CircleCheck, error: CircleAlert }
</script>

<template>
  <div class="fixed right-4 bottom-4 z-40 flex items-center gap-2 rounded bg-ink px-4 py-2.5 text-paper outline-2 outline-paper" role="status" aria-live="polite">
    <component :is="icons[kind]" :size="18" class="shrink-0" aria-hidden="true" />
    {{ text }}
  </div>
</template>

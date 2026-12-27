<script setup lang="ts">
import { computed } from 'vue'
import { CircleAlert, CircleCheck, Inbox, LoaderCircle } from '@lucide/vue'

const props = withDefaults(
  defineProps<{
    kind?: 'empty' | 'loading' | 'error' | 'success'
    title: string
    hint?: string
    compact?: boolean
  }>(),
  { kind: 'empty', hint: undefined, compact: false },
)

const icon = computed(
  () => ({ empty: Inbox, loading: LoaderCircle, error: CircleAlert, success: CircleCheck })[props.kind],
)
</script>

<template>
  <div
    class="flex flex-col items-center justify-center text-center gap-2 select-none"
    :class="compact ? 'py-4' : 'py-10 px-6 h-full'"
    :role="kind === 'error' ? 'alert' : 'status'"
    :aria-busy="kind === 'loading'"
  >
    <component :is="icon" :class="kind === 'loading' && 'spin'" :size="compact ? 24 : 40" aria-hidden="true" />
    <p class="text-[16px]">{{ title }}</p>
    <p v-if="hint" class="max-w-sm text-soft">{{ hint }}</p>
    <div v-if="$slots.default" class="mt-2"><slot /></div>
  </div>
</template>

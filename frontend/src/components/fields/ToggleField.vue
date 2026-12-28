<script setup lang="ts">
defineProps<{ label: string; hint?: string; disabled?: boolean }>()
const model = defineModel<boolean>({ required: true })
</script>

<template>
  <label class="flex items-center justify-between gap-4 cursor-pointer" :class="disabled && 'opacity-50 pointer-events-none'">
    <span class="flex flex-col">
      <span class="text-ink">{{ label }}</span>
      <span v-if="hint" class="hint">{{ hint }}</span>
    </span>
    <button
      type="button"
      role="switch"
      :aria-checked="model"
      :aria-label="label"
      :disabled="disabled"
      class="relative h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-ink"
      :class="model ? 'bg-ink' : 'bg-paper'"
      @click="model = !model"
    >
      <span
        class="absolute top-[2px] left-[2px] size-4 rounded-full"
        :class="model ? 'translate-x-5 bg-paper' : 'bg-ink'"
      />
    </button>
  </label>
</template>

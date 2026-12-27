<script setup lang="ts" generic="T extends string">
import { useId } from 'vue'
import { ChevronDown } from '@lucide/vue'

defineProps<{ label: string; options: { value: T; label: string; title?: string }[]; disabled?: boolean }>()
const model = defineModel<T>({ required: true })
const id = useId()
</script>

<template>
  <div class="flex flex-col gap-2">
    <label :for="id" class="field-label">{{ label }}</label>
    <div class="relative rounded text-fill-ink" :class="disabled ? 'bg-mist' : 'bg-fill'">
      <select :id="id" v-model="model" :disabled="disabled" class="h-9 w-full cursor-pointer appearance-none truncate rounded bg-inherit pr-9 pl-3 text-[14px] disabled:cursor-default">
        <option v-for="o in options" :key="o.value" :value="o.value" :title="o.title">{{ o.label }}</option>
      </select>
      <ChevronDown :size="16" class="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2" aria-hidden="true" />
    </div>
  </div>
</template>

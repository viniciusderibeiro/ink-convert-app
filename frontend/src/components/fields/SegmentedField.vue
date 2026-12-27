<script setup lang="ts" generic="T extends string">
defineProps<{
  options: { value: T; label: string; title?: string; disabled?: boolean }[]
  label: string
  columns?: number
}>()
const model = defineModel<T>({ required: true })

function onKey(e: KeyboardEvent, options: { value: T; disabled?: boolean }[]) {
  const enabled = options.filter((o) => !o.disabled)
  const idx = enabled.findIndex((o) => o.value === model.value)
  const delta = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
  if (!delta || !enabled.length) return
  e.preventDefault()
  const next = enabled[(idx + delta + enabled.length) % enabled.length]
  if (next) model.value = next.value
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <span class="field-label">{{ label }}</span>
    <div
      role="radiogroup"
      :aria-label="label"
      class="gap-0.5 rounded border-2 border-ink p-0.5"
      :class="columns ? 'grid' : 'flex'"
      :style="columns ? { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } : undefined"
      @keydown="onKey($event, options)"
    >
      <button
        v-for="o in options"
        :key="o.value"
        type="button"
        role="radio"
        :aria-checked="model === o.value"
        :tabindex="model === o.value ? 0 : -1"
        :disabled="o.disabled"
        :title="o.title"
        class="h-7 min-w-0 flex-auto cursor-pointer truncate rounded-[2px] px-1.5 text-[12px] disabled:text-mist"
        :class="model === o.value ? 'bg-ink text-paper' : 'hover:bg-fill hover:text-fill-ink'"
        @click="model = o.value"
      >
        {{ o.label }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
// Divisória horizontal que muda a altura do painel de cima, em % do elemento pai.
const props = withDefaults(defineProps<{ label: string; min?: number; max?: number }>(), { min: 20, max: 75 })
const model = defineModel<number>({ required: true })

function set(value: number) {
  model.value = Math.round(Math.min(props.max, Math.max(props.min, value)))
}

function onDown(e: PointerEvent) {
  const el = e.currentTarget as HTMLElement
  el.setPointerCapture(e.pointerId)
}

function onMove(e: PointerEvent) {
  const el = e.currentTarget as HTMLElement
  if (!el.hasPointerCapture(e.pointerId)) return
  const box = el.parentElement!.getBoundingClientRect()
  set(((e.clientY - box.top) / box.height) * 100)
}

function onKey(e: KeyboardEvent) {
  const delta = e.key === 'ArrowDown' ? 5 : e.key === 'ArrowUp' ? -5 : 0
  if (!delta) return
  e.preventDefault()
  set(model.value + delta)
}
</script>

<template>
  <div
    class="relative z-10 flex h-4 shrink-0 cursor-row-resize touch-none items-center justify-center"
    role="separator"
    aria-orientation="horizontal"
    tabindex="0"
    :aria-label="label"
    :aria-valuenow="model"
    :aria-valuemin="min"
    :aria-valuemax="max"
    @pointerdown="onDown"
    @pointermove="onMove"
    @keydown="onKey"
  >
    <span class="absolute inset-x-0 h-0.5 bg-ink" aria-hidden="true" />
    <span class="relative flex h-4 w-11 items-center justify-center gap-1 rounded border-2 border-ink bg-paper" aria-hidden="true">
      <span v-for="n in 3" :key="n" class="h-1.5 w-0.5 bg-ink" />
    </span>
  </div>
</template>

<script setup lang="ts" generic="T extends string">
// Lista própria: os navegadores não deixam estilizar a lista aberta do `<select>` (borda, cores e espaço).
import { computed, nextTick, ref, useId } from 'vue'
import { Check, ChevronDown } from '@lucide/vue'

const props = defineProps<{ label: string; options: { value: T; label: string; title?: string }[]; disabled?: boolean }>()
const model = defineModel<T>({ required: true })
const id = useId()
const open = ref(false)
const active = ref(0)
const list = ref<HTMLElement | null>(null)
const current = computed(() => props.options.find((o) => o.value === model.value))

async function reveal() {
  await nextTick()
  // O jsdom não tem `scrollIntoView`.
  list.value?.children[active.value]?.scrollIntoView?.({ block: 'nearest' })
}

async function show() {
  if (props.disabled || open.value) return
  active.value = Math.max(0, props.options.findIndex((o) => o.value === model.value))
  open.value = true
  await nextTick()
  list.value?.scrollIntoView?.({ block: 'nearest' })
  void reveal()
}

function choose(index: number) {
  const option = props.options[index]
  if (option) model.value = option.value
  open.value = false
}

function move(index: number) {
  active.value = Math.min(props.options.length - 1, Math.max(0, index))
  void reveal()
}

let typed = ''
let typedAt = 0
/** Como no `<select>`, digitar leva à opção que começa com o texto. */
function find(key: string) {
  const now = Date.now()
  typed = now - typedAt > 700 ? key : typed + key
  typedAt = now
  const index = props.options.findIndex((o) => o.label.toLowerCase().startsWith(typed.toLowerCase()))
  if (index >= 0) move(index)
}

function onKey(e: KeyboardEvent) {
  if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab') return
  const text = e.key.length === 1 && e.key !== ' '
  if (!open.value) {
    if (!text && !['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) return
    e.preventDefault()
    void show()
    if (text) find(e.key)
    return
  }
  if (text) find(e.key)
  else if (e.key === 'ArrowDown') move(active.value + 1)
  else if (e.key === 'ArrowUp') move(active.value - 1)
  else if (e.key === 'Home') move(0)
  else if (e.key === 'End') move(props.options.length - 1)
  else if (e.key === 'Enter' || e.key === ' ') choose(active.value)
  else if (e.key === 'Escape') open.value = false
  else return
  e.preventDefault()
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <label :id="`${id}-label`" :for="id" class="field-label">{{ label }}</label>
    <div class="relative">
      <button
        :id="id"
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        :aria-expanded="open"
        :aria-controls="`${id}-list`"
        :aria-labelledby="`${id}-label ${id}-value`"
        :aria-activedescendant="open ? `${id}-${active}` : undefined"
        :disabled="disabled"
        class="flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded bg-fill px-3 text-left text-sm text-fill-ink disabled:cursor-default disabled:bg-mist"
        @click="open ? (open = false) : show()"
        @keydown="onKey"
        @blur="open = false"
      >
        <span :id="`${id}-value`" class="truncate">{{ current?.label }}</span>
        <ChevronDown :size="16" class="shrink-0" aria-hidden="true" />
      </button>
      <!-- `mousedown.prevent` mantém o foco no botão até o clique terminar. -->
      <ul
        v-if="open"
        :id="`${id}-list`"
        ref="list"
        role="listbox"
        :aria-labelledby="`${id}-label`"
        class="absolute inset-x-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded border-2 border-ink bg-paper p-1"
        @mousedown.prevent
      >
        <li
          v-for="(o, i) in options"
          :id="`${id}-${i}`"
          :key="o.value"
          role="option"
          :aria-selected="o.value === model"
          :title="o.title"
          class="flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-[2px] px-2 py-1 text-sm"
          :class="i === active && 'bg-ink text-paper'"
          @mousemove="active = i"
          @click="choose(i)"
        >
          <span class="min-w-0 break-words">{{ o.label }}</span>
          <Check v-if="o.value === model" :size="16" class="shrink-0" aria-hidden="true" />
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RotateCcw, TriangleAlert, X } from '@lucide/vue'
import { useShortcuts } from '../composables/useShortcuts'
import {
  BROWSER_NAMES,
  browserConflict,
  comboLabel,
  comboOf,
  DEFAULT_SHORTCUTS,
  isSafeCombo,
  SHORTCUT_ACTIONS,
  type ShortcutAction,
} from '../utils/shortcuts'

const { t } = useI18n()
const { comboFor, actionFor, assign, restoreAll } = useShortcuts()

const recording = ref<ShortcutAction | null>(null)
const problem = ref<{ action: ShortcutAction; text: string } | null>(null)

const rows = computed(() =>
  SHORTCUT_ACTIONS.map((action) => {
    const combo = comboFor(action)
    const conflict = combo ? browserConflict(combo) : null
    return {
      action,
      combo,
      name: t(`shortcuts.actions.${action}`),
      changed: combo !== DEFAULT_SHORTCUTS[action],
      notice: conflict && t('shortcuts.browserUses', { browser: BROWSER_NAMES[conflict.browser], use: t(`shortcuts.uses.${conflict.use}`) }),
    }
  }),
)
const anyChanged = computed(() => rows.value.some((r) => r.changed))

/** Grava a combinação, ou explica por que ela não serve. */
function use(action: ShortcutAction, combo: string) {
  const other = actionFor(combo)
  const text = !isSafeCombo(combo)
    ? t('shortcuts.needsModifier')
    : browserConflict(combo)?.reserved
      ? t('shortcuts.reserved', { keys: comboLabel(combo) })
      : other && other !== action
        ? t('shortcuts.taken', { keys: comboLabel(combo), action: t(`shortcuts.actions.${other}`) })
        : null
  problem.value = text ? { action, text } : null
  if (!text) assign(action, combo)
  return !text
}

function record(action: ShortcutAction) {
  problem.value = null
  recording.value = recording.value === action ? null : action
}

function onKey(e: KeyboardEvent, action: ShortcutAction) {
  if (recording.value !== action || e.key === 'Tab') return
  // Nem o navegador nem o próprio aplicativo devem atender a combinação enquanto ela é gravada.
  e.preventDefault()
  e.stopPropagation()
  if (e.key === 'Escape') {
    recording.value = null
    return
  }
  const combo = comboOf(e)
  if (combo && use(action, combo)) recording.value = null
}

function remove(action: ShortcutAction) {
  problem.value = null
  assign(action, '')
}

function restore() {
  problem.value = null
  restoreAll()
}
</script>

<template>
  <section class="flex flex-col gap-4 border-t border-mist pt-6">
    <div class="flex items-center justify-between gap-4">
      <h2 class="section-title">{{ t('shortcuts.title') }}</h2>
      <button type="button" class="btn btn-ghost btn-sm" :disabled="!anyChanged" @click="restore">{{ t('shortcuts.restoreAll') }}</button>
    </div>
    <p class="hint">{{ t('shortcuts.hint') }}</p>
    <ul class="flex flex-col">
      <li v-for="r in rows" :key="r.action" class="flex flex-col gap-1 border-b border-mist px-2 py-2">
        <div class="flex items-center gap-2">
          <span class="flex-1">{{ r.name }}</span>
          <button
            type="button"
            class="btn btn-sm min-w-40"
            :class="recording === r.action && 'btn-primary'"
            :aria-label="t('shortcuts.change', { action: r.name, keys: r.combo ? comboLabel(r.combo) : t('shortcuts.none') })"
            @click="record(r.action)"
            @keydown="onKey($event, r.action)"
            @blur="recording = null"
          >
            {{ recording === r.action ? t('shortcuts.press') : r.combo ? comboLabel(r.combo) : t('shortcuts.none') }}
          </button>
          <button
            type="button"
            class="icon-btn icon-btn-bare"
            :disabled="!r.changed"
            :aria-label="t('shortcuts.restore', { action: r.name })"
            :title="t('shortcuts.restore', { action: r.name })"
            @click="use(r.action, DEFAULT_SHORTCUTS[r.action])"
          ><RotateCcw :size="16" /></button>
          <button
            type="button"
            class="icon-btn icon-btn-bare"
            :disabled="!r.combo"
            :aria-label="t('shortcuts.remove', { action: r.name })"
            :title="t('shortcuts.remove', { action: r.name })"
            @click="remove(r.action)"
          ><X :size="20" /></button>
        </div>
        <p v-if="problem?.action === r.action" class="text-xs font-semibold" role="alert">{{ problem.text }}</p>
        <p v-else-if="r.notice" class="hint flex items-start gap-2">
          <TriangleAlert :size="16" class="shrink-0" aria-hidden="true" /> {{ r.notice }}
        </p>
      </li>
    </ul>
  </section>
</template>

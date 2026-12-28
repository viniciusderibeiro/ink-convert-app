<script setup lang="ts">
import { Command, FileUp, History, Settings } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { useUiStore, type View } from '../stores/ui'
import { useQueueStore } from '../stores/queue'
import { useShortcuts } from '../composables/useShortcuts'
import type { ShortcutAction } from '../utils/shortcuts'

const { t } = useI18n()
const ui = useUiStore()
const queue = useQueueStore()
const { withShortcut } = useShortcuts()

const items: { view: View; icon: typeof History; label: string; shortcut: ShortcutAction }[] = [
  { view: 'convert', icon: FileUp, label: 'nav.convert', shortcut: 'goConvert' },
  { view: 'history', icon: History, label: 'nav.history', shortcut: 'goHistory' },
  { view: 'settings', icon: Settings, label: 'nav.settings', shortcut: 'goSettings' },
]
</script>

<template>
  <nav class="flex w-16 shrink-0 flex-col items-center gap-4 border-r-2 border-ink py-4" :aria-label="t('app.name')">
    <button
      v-for="item in items"
      :key="item.view"
      type="button"
      class="icon-btn icon-btn-bare relative size-12"
      :class="ui.view === item.view && 'bg-ink text-paper'"
      :aria-current="ui.view === item.view ? 'page' : undefined"
      :aria-label="t(item.label)"
      :title="withShortcut(t(item.label), item.shortcut)"
      @click="ui.go(item.view)"
    >
      <component :is="item.icon" :size="24" aria-hidden="true" />
      <span
        v-if="item.view === 'convert' && queue.counts.active"
        class="absolute top-1 right-1 size-2.5 rounded-full border-2 border-paper bg-ink outline-1 outline-ink"
        aria-hidden="true"
      />
    </button>
    <div class="flex-1" />
    <button
      type="button"
      class="icon-btn icon-btn-bare size-12"
      :aria-label="t('nav.palette')"
      :title="withShortcut(t('nav.palette'), 'palette')"
      @click="ui.paletteOpen = true"
    >
      <Command :size="24" aria-hidden="true" />
    </button>
  </nav>
</template>

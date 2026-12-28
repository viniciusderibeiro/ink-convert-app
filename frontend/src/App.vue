<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppSidebar from './components/AppSidebar.vue'
import CommandPalette, { type PaletteCommand } from './components/CommandPalette.vue'
import StateMessage from './components/StateMessage.vue'
import ToastMessage from './components/ToastMessage.vue'
import ConvertView from './views/ConvertView.vue'
import HistoryView from './views/HistoryView.vue'
import SettingsView from './views/SettingsView.vue'
import { useSettingsStore } from './stores/settings'
import { useQueueStore } from './stores/queue'
import { useUiStore } from './stores/ui'
import { useDownloadAll } from './composables/useDownloadAll'
import { useShortcuts } from './composables/useShortcuts'
import { comboOf, SHORTCUT_ACTIONS, type ShortcutAction } from './utils/shortcuts'
import { ALL_FORMATS, type Format } from './types/api'

const { t } = useI18n()
const settings = useSettingsStore()
const queue = useQueueStore()
const ui = useUiStore()
const { canDownload, downloadAll } = useDownloadAll()
const { actionFor, label } = useShortcuts()
const dragging = ref(false)
const picker = ref<HTMLInputElement | null>(null)
const accept = ALL_FORMATS.map((f) => `.${f}`).join(',')

function addFiles() {
  picker.value?.click()
}

function receive(files: FileList | null | undefined) {
  if (!files?.length) return
  ui.go('convert')
  void queue.addFiles(Array.from(files))
}

function onPicked(e: Event) {
  const input = e.target as HTMLInputElement
  receive(input.files)
  // Permite escolher o mesmo arquivo de novo depois de removê-lo da fila.
  input.value = ''
}

const actions = computed<Record<ShortcutAction, { disabled?: boolean; run: () => void }>>(() => ({
  palette: { run: () => (ui.paletteOpen = !ui.paletteOpen) },
  addFiles: { run: addFiles },
  convertAll: { disabled: !queue.canConvert || queue.running, run: () => void queue.convertAll() },
  cancelAll: { disabled: !queue.running, run: () => queue.cancelAll() },
  downloadAll: { disabled: !canDownload.value, run: downloadAll },
  clearFinished: { run: () => queue.clearFinished() },
  goConvert: { run: () => ui.go('convert') },
  goHistory: { run: () => ui.go('history') },
  goSettings: { run: () => ui.go('settings') },
  toggleTheme: { run: () => settings.setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark') },
}))

const commands = computed<PaletteCommand[]>(() => [
  ...SHORTCUT_ACTIONS.filter((id) => id !== 'palette').map((id) => ({
    id,
    label: t(`palette.commands.${id}`),
    shortcut: label(id),
    ...actions.value[id],
  })),
  { id: 'theme-light', label: t('palette.commands.themeLight'), run: () => settings.setTheme('light') },
  { id: 'theme-dark', label: t('palette.commands.themeDark'), run: () => settings.setTheme('dark') },
  { id: 'theme-system', label: t('palette.commands.themeSystem'), run: () => settings.setTheme('system') },
  ...settings.allowedFormats.map((f: Format) => ({
    id: `target-${f}`,
    label: t('palette.commands.targetFormat', { format: t(`formats.${f}`) }),
    run: () => settings.setTarget(f),
  })),
])

function onKeydown(e: KeyboardEvent) {
  const id = actionFor(comboOf(e))
  // Com uma confirmação aberta, nada acontece por trás dela.
  if (!id || document.querySelector('dialog[open]')) return
  // Mesmo indisponível, a função não pode dar lugar à do navegador.
  e.preventDefault()
  if (e.repeat || actions.value[id].disabled) return
  if (id !== 'palette') ui.paletteOpen = false
  actions.value[id].run()
}

// Soltar um arquivo em qualquer ponto da janela; sem `preventDefault`, o navegador o abriria.
function onDrag(e: DragEvent) {
  if (!e.dataTransfer?.types.includes('Files')) return
  e.preventDefault()
  if (e.type === 'drop') receive(e.dataTransfer.files)
  // `dragleave` também ocorre entre elementos; só sem `relatedTarget` o arquivo saiu da janela.
  dragging.value = e.type === 'dragover' || (e.type === 'dragleave' && e.relatedTarget !== null)
}

/** Fechar a página cancela a conversão e perde a fila: o navegador pede confirmação. */
function onBeforeUnload(e: BeforeUnloadEvent) {
  if (queue.counts.active) e.preventDefault()
}

const DRAG_EVENTS = ['dragover', 'dragleave', 'drop'] as const

onMounted(async () => {
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('beforeunload', onBeforeUnload)
  DRAG_EVENTS.forEach((name) => window.addEventListener(name, onDrag))
  await settings.load()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('beforeunload', onBeforeUnload)
  DRAG_EVENTS.forEach((name) => window.removeEventListener(name, onDrag))
})
</script>

<template>
  <div class="flex h-full">
    <input ref="picker" type="file" multiple class="hidden" :accept="accept" :aria-label="t('import.choose')" @change="onPicked" />
    <AppSidebar />
    <StateMessage v-if="!settings.loaded" class="flex-1" kind="loading" :title="t('common.loading')" />
    <StateMessage v-else-if="!settings.profiles.length" class="flex-1" kind="error" :title="t('common.startError')" :hint="settings.loadError ?? undefined">
      <button type="button" class="btn btn-primary" @click="settings.load()">{{ t('common.retry') }}</button>
    </StateMessage>
    <template v-else>
      <ConvertView v-if="ui.view === 'convert'" :dragging="dragging" @pick="addFiles" />
      <HistoryView v-else-if="ui.view === 'history'" />
      <SettingsView v-else />
    </template>
    <CommandPalette v-model:open="ui.paletteOpen" :commands="commands" />
    <ToastMessage v-if="ui.toast" :kind="ui.toast.kind" :text="ui.toast.text" />
  </div>
</template>

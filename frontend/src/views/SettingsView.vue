<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Trash2 } from '@lucide/vue'
import SegmentedField from '../components/fields/SegmentedField.vue'
import ToggleField from '../components/fields/ToggleField.vue'
import ViewHeader from '../components/ViewHeader.vue'
import StateMessage from '../components/StateMessage.vue'
import { useSettingsStore } from '../stores/settings'
import { useUiStore } from '../stores/ui'
import type { Theme } from '../types/api'

const store = useSettingsStore()
const ui = useUiStore()
const { t } = useI18n()
const s = computed(() => store.settings)

const themeModel = computed({ get: () => s.value.theme, set: (v: Theme) => store.setTheme(v) })
const themeOptions = computed(() => (['light', 'dark', 'system'] as Theme[]).map((v) => ({ value: v, label: t(`settings.themes.${v}`) })))

const refreshModel = computed({ get: () => s.value.refreshEffect, set: (v: boolean) => store.setRefreshEffect(v) })

const MB = 1024 * 1024
const maxFileMb = computed({
  get: () => Math.round(s.value.limits.maxFileBytes / MB),
  set: (v: number) => (s.value.limits.maxFileBytes = Math.max(1, Math.round(v)) * MB),
})

async function save() {
  s.value.historyLimit = Math.min(2000, Math.max(50, Math.round(s.value.historyLimit || 200)))
  s.value.limits.maxPages = Math.max(1, Math.round(s.value.limits.maxPages || 5000))
  s.value.limits.maxSeconds = Math.max(0, Math.round(s.value.limits.maxSeconds || 0))
  // Em caso de falha, o motivo aparece no topo da tela.
  if (await store.save()) ui.notify(t('settings.saved'), 'success')
}
</script>

<template>
  <main class="flex min-w-0 flex-1 flex-col">
    <ViewHeader :title="t('settings.title')">
      <button type="button" class="btn btn-primary" @click="save">{{ t('common.save') }}</button>
    </ViewHeader>
    <StateMessage v-if="!store.loaded" kind="loading" :title="t('common.loading')" />
    <div v-else class="min-h-0 flex-1 overflow-auto">
      <div class="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-6">
        <p v-if="store.loadError" class="notice font-semibold" role="alert">{{ store.loadError }}</p>

        <section class="flex flex-col gap-4">
          <h2 class="section-title">{{ t('settings.appearance') }}</h2>
          <SegmentedField v-model="themeModel" :options="themeOptions" :label="t('settings.theme')" />
          <ToggleField v-model="refreshModel" :label="t('settings.refreshEffect')" :hint="t('settings.refreshEffectHint')" />
        </section>

        <section class="flex flex-col gap-4 border-t border-mist pt-6">
          <h2 class="section-title">{{ t('settings.history') }}</h2>
          <label class="flex flex-col gap-2">
            <span class="field-label">{{ t('settings.historyLimit') }}</span>
            <input v-model.number="s.historyLimit" type="number" min="50" max="2000" step="50" class="input w-40" />
          </label>
        </section>

        <section class="flex flex-col gap-4 border-t border-mist pt-6">
          <h2 class="section-title">{{ t('settings.limits') }}</h2>
          <div class="grid grid-cols-3 items-end gap-3">
            <label class="flex flex-col gap-2"><span class="field-label">{{ t('settings.maxFileMb') }}</span><input v-model.number="maxFileMb" type="number" min="1" class="input" /></label>
            <label class="flex flex-col gap-2"><span class="field-label">{{ t('settings.maxPages') }}</span><input v-model.number="s.limits.maxPages" type="number" min="1" class="input" /></label>
            <label class="flex flex-col gap-2"><span class="field-label">{{ t('settings.maxSeconds') }}</span><input v-model.number="s.limits.maxSeconds" type="number" min="0" class="input" /></label>
          </div>
        </section>

        <section class="flex flex-col gap-4 border-t border-mist pt-6">
          <h2 class="section-title">{{ t('settings.presets') }}</h2>
          <p v-if="!store.presets.length" class="text-soft">{{ t('settings.noPresets') }}</p>
          <ul v-else class="flex flex-col">
            <li v-for="p in store.presets" :key="p.id" class="flex h-11 items-center gap-2 border-b border-mist px-2">
              <span class="flex-1 truncate">{{ p.name }}</span>
              <span class="hint">{{ p.options.target.toUpperCase() }}</span>
              <button type="button" class="btn btn-ghost h-8" @click="store.applyPreset(p)">{{ t('common.apply') }}</button>
              <button type="button" class="icon-btn icon-btn-bare" :aria-label="`${t('common.delete')} ${p.name}`" @click="store.deletePreset(p.id)"><Trash2 :size="18" /></button>
            </li>
          </ul>
        </section>

        <section class="flex flex-col gap-4 border-t border-mist pt-6">
          <h2 class="section-title">{{ t('settings.about') }}</h2>
          <dl v-if="store.info" class="grid grid-cols-[200px_1fr] gap-y-2">
            <dt class="text-soft">{{ t('settings.version') }}</dt><dd>{{ store.info.version }}</dd>
            <dt class="text-soft">{{ t('settings.pdfium') }}</dt>
            <dd :class="!store.info.pdfium && 'font-semibold'">{{ store.info.pdfium ? t('settings.available') : t('settings.unavailable') }}</dd>
            <dt class="text-soft">{{ t('settings.tesseract') }}</dt>
            <dd :class="!store.info.ocr && 'font-semibold'">{{ store.info.ocr ? t('settings.available') : t('settings.unavailable') }}</dd>
            <dt class="text-soft">{{ t('settings.retention') }}</dt><dd>{{ t('settings.retentionValue', { hours: store.info.retentionHours }) }}</dd>
          </dl>
        </section>
      </div>
    </div>
  </main>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Trash2 } from '@lucide/vue'
import NumberField from '../components/fields/NumberField.vue'
import SelectField from '../components/fields/SelectField.vue'
import ShortcutSettings from '../components/ShortcutSettings.vue'
import TechnologyList from '../components/TechnologyList.vue'
import SegmentedField from '../components/fields/SegmentedField.vue'
import ViewHeader from '../components/ViewHeader.vue'
import StateMessage from '../components/StateMessage.vue'
import { useSettingsStore } from '../stores/settings'
import { useUiStore } from '../stores/ui'
import { LOCALES } from '../i18n/locales'
import type { Theme } from '../types/api'

const store = useSettingsStore()
const ui = useUiStore()
const { t } = useI18n()
const s = computed(() => store.settings)

const themeModel = computed({ get: () => s.value.theme, set: (v: Theme) => store.setTheme(v) })
const themeOptions = computed(() => (['light', 'dark', 'system'] as Theme[]).map((v) => ({ value: v, label: t(`settings.themes.${v}`) })))

/** O seletor aparece quando houver mais de um idioma. */
const languages = Object.entries(LOCALES).map(([value, { name }]) => ({ value, label: name }))
const language = computed({ get: () => s.value.locale, set: (v: string) => void store.chooseLocale(v) })

const MB = 1024 * 1024
const maxFileMb = computed({
  get: () => Math.round(s.value.limits.maxFileBytes / MB),
  set: (v: number) => (s.value.limits.maxFileBytes = v * MB),
})

async function save() {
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
      <div class="mx-auto flex max-w-2xl flex-col gap-6 p-6">
        <p v-if="store.loadError" class="notice font-semibold" role="alert">{{ store.loadError }}</p>

        <section class="flex flex-col gap-4">
          <h2 class="section-title">{{ t('settings.appearance') }}</h2>
          <SelectField v-if="languages.length > 1" v-model="language" class="w-64" :options="languages" :label="t('settings.language')" />
          <SegmentedField v-model="themeModel" :options="themeOptions" :label="t('settings.theme')" />
        </section>

        <section class="flex flex-col gap-4 border-t border-mist pt-6">
          <h2 class="section-title">{{ t('settings.history') }}</h2>
          <NumberField v-model="s.historyLimit" class="w-64" :label="t('settings.historyLimit')" :min="50" :max="2000" :step="50" />
        </section>

        <section class="flex flex-col gap-4 border-t border-mist pt-6">
          <h2 class="section-title">{{ t('settings.limits') }}</h2>
          <div class="grid grid-cols-3 items-end gap-4">
            <NumberField v-model="maxFileMb" :label="t('settings.maxFileMb')" :min="1" />
            <NumberField v-model="s.limits.maxPages" :label="t('settings.maxPages')" :min="1" :max="4294967295" />
            <NumberField v-model="s.limits.maxSeconds" :label="t('settings.maxSeconds')" :min="0" />
          </div>
        </section>

        <section class="flex flex-col gap-4 border-t border-mist pt-6">
          <h2 class="section-title">{{ t('settings.presets') }}</h2>
          <p v-if="!store.presets.length" class="text-soft">{{ t('settings.noPresets') }}</p>
          <ul v-else class="flex flex-col">
            <li v-for="p in store.presets" :key="p.id" class="flex h-12 items-center gap-2 border-b border-mist px-2">
              <span class="flex-1 truncate">{{ p.name }}</span>
              <span class="hint">{{ p.options.target.toUpperCase() }}</span>
              <button type="button" class="btn btn-ghost btn-sm" @click="store.applyPreset(p)">{{ t('common.apply') }}</button>
              <button type="button" class="icon-btn icon-btn-bare" :aria-label="`${t('common.delete')} ${p.name}`" @click="store.deletePreset(p.id)"><Trash2 :size="20" /></button>
            </li>
          </ul>
        </section>

        <ShortcutSettings />
        <TechnologyList v-if="store.info" :info="store.info" />

        <section class="flex flex-col gap-4 border-t border-mist pt-6">
          <h2 class="section-title">{{ t('settings.about') }}</h2>
          <dl v-if="store.info" class="grid grid-cols-[200px_1fr] gap-y-2">
            <dt class="text-soft">{{ t('settings.version') }}</dt><dd>{{ store.info.version }}</dd>
            <dt class="text-soft">{{ t('settings.retention') }}</dt><dd>{{ t('settings.retentionValue', { hours: store.info.retentionHours }) }}</dd>
          </dl>
        </section>
      </div>
    </div>
  </main>
</template>

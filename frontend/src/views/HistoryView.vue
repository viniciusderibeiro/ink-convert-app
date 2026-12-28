<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useVirtualizer } from '@tanstack/vue-virtual'
import { CircleAlert, CircleCheck, CircleSlash, Trash2 } from '@lucide/vue'
import ConfirmDialog from '../components/ConfirmDialog.vue'
import ViewHeader from '../components/ViewHeader.vue'
import StateMessage from '../components/StateMessage.vue'
import { useHistoryStore } from '../stores/history'
import { formatBytes } from '../utils/formatBytes'
import { currentLocale, describeError } from '../i18n'
import { useDownload } from '../composables/useDownload'

const history = useHistoryStore()
const { t } = useI18n()
const { downloadFile, downloadArchive } = useDownload()
const scroller = ref<HTMLElement | null>(null)
const confirming = ref(false)

onMounted(() => history.load())

const virtualizer = useVirtualizer(
  computed(() => ({
    count: history.filtered.length,
    getScrollElement: () => scroller.value,
    estimateSize: () => 96,
    overscan: 6,
  })),
)

const dateFmt = computed(() => new Intl.DateTimeFormat(currentLocale(), { dateStyle: 'short', timeStyle: 'short' }))
const statusIcon = { success: CircleCheck, error: CircleAlert, cancelled: CircleSlash }
</script>

<template>
  <main class="flex min-w-0 flex-1 flex-col">
    <ViewHeader :title="t('history.title')">
      <input v-model="history.filter" class="input max-w-64" :placeholder="t('history.search')" :aria-label="t('history.search')" />
      <button type="button" class="btn btn-ghost" :disabled="!history.entries.length" @click="confirming = true">
        {{ t('history.clear') }} <Trash2 :size="20" aria-hidden="true" />
      </button>
    </ViewHeader>
    <ConfirmDialog v-model:open="confirming" :title="t('history.clear')" :message="t('history.clearConfirm')" @confirm="history.clear()" />
    <StateMessage v-if="history.loading && !history.entries.length" kind="loading" :title="t('common.loading')" />
    <StateMessage v-else-if="history.error" kind="error" :title="t('history.loadError')" :hint="history.error" />
    <StateMessage v-else-if="!history.filtered.length" :title="t('history.empty')" :hint="t('history.emptyHint')" />
    <div v-else ref="scroller" class="min-h-0 flex-1 overflow-auto p-4">
      <ul class="relative w-full" :style="{ height: `${virtualizer.getTotalSize()}px` }">
        <li
          v-for="row in virtualizer.getVirtualItems()"
          :key="history.filtered[row.index]?.id ?? row.index"
          class="absolute left-0 top-0 w-full pb-2"
          :style="{ transform: `translateY(${row.start}px)` }"
        >
          <article v-if="history.filtered[row.index]" class="flex h-[88px] flex-col justify-center gap-1 rounded border border-mist px-4 hover:border-ink">
            <template v-for="e in [history.filtered[row.index]!]" :key="e.id">
              <div class="flex items-center gap-2">
                <span class="truncate font-semibold" :title="e.sources.map((s) => s.name).join('\n')">
                  {{ e.sources.map((s) => s.name).join(', ') }}
                </span>
                <span class="shrink-0 text-soft">→ {{ e.target.toUpperCase() }}</span>
                <span class="flex-1" />
                <component :is="statusIcon[e.status]" :size="16" class="shrink-0" aria-hidden="true" />
                <span class="shrink-0 text-xs">{{ t(`history.status.${e.status}`) }}</span>
                <span class="hint shrink-0 tabular-nums">{{ dateFmt.format(new Date(e.date)) }}</span>
              </div>
              <div class="truncate text-xs">
                <template v-if="e.outputs.length">
                  <span v-if="!e.available" class="text-soft">
                    {{ e.outputs.length === 1 ? e.outputs[0]!.name : t('outputs.files', e.outputs.length) }} ({{ t('history.expired') }})
                  </span>
                  <button
                    v-else-if="e.outputs.length === 1"
                    type="button"
                    class="link"
                    :title="e.outputs[0]!.name"
                    :aria-label="t('outputs.download', { name: e.outputs[0]!.name })"
                    @click="downloadFile(e.id, e.outputs[0]!.name)"
                  >{{ e.outputs[0]!.name }}</button>
                  <button
                    v-else
                    type="button"
                    class="link"
                    :title="t('outputs.downloadZip')"
                    @click="downloadArchive([e.id])"
                  >{{ t('outputs.files', e.outputs.length) }}</button>
                  · {{ formatBytes(e.outputs.reduce((s, o) => s + o.bytes, 0)) }}
                  · {{ t('common.pages', e.pages) }}
                  · {{ t('history.elapsed', { s: (e.elapsedMs / 1000).toLocaleString(currentLocale(), { maximumFractionDigits: 1 }) }) }}
                </template>
                <template v-else-if="e.error">{{ describeError(e.error) }}</template>
              </div>
              <div v-if="e.outputs[0]" class="truncate font-mono text-xs text-soft" :title="e.outputs.map((o) => `${o.name}  ${o.sha256}`).join('\n')">
                {{ t('history.hash') }} {{ e.outputs[0].sha256 }}
              </div>
            </template>
          </article>
        </li>
      </ul>
    </div>
  </main>
</template>

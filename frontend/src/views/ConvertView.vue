<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Eraser, FileDown, FilePlus2, RefreshCw, Square } from '@lucide/vue'
import DropZone from '../components/DropZone.vue'
import QueueList from '../components/QueueList.vue'
import QueueItemPanel from '../components/QueueItemPanel.vue'
import PreviewPane from '../components/PreviewPane.vue'
import OptionsPanel from '../components/OptionsPanel.vue'
import PaneSplitter from '../components/PaneSplitter.vue'
import ViewHeader from '../components/ViewHeader.vue'
import { useQueueStore } from '../stores/queue'
import { useDownload } from '../composables/useDownload'

defineProps<{ dragging: boolean }>()
const emit = defineEmits<{ pick: [] }>()
const queue = useQueueStore()
const { t } = useI18n()
const { downloadFile, downloadArchive } = useDownload()

/** Altura da fila, em % da área central. */
const queueHeight = ref(40)
const clearable = computed(() => queue.items.some((i) => ['done', 'error', 'cancelled'].includes(i.status)))
const finished = computed(() => queue.items.filter((i) => i.status === 'done' && i.jobId))

/** Um único arquivo vai direto; vários vão em um ZIP, para o navegador não abrir um aviso por arquivo. */
function downloadAll() {
  const outputs = finished.value.flatMap((i) => i.report?.outputs ?? [])
  const ids = finished.value.map((i) => i.jobId!)
  void (outputs.length === 1 ? downloadFile(ids[0]!, outputs[0]!.name) : downloadArchive(ids))
}
</script>

<template>
  <div class="flex min-w-0 flex-1">
    <main class="flex min-w-0 flex-1 flex-col">
      <ViewHeader :title="t('queue.title')" :count="queue.counts.total" />

      <div v-if="!queue.items.length" class="min-h-0 flex-1 p-4">
        <DropZone class="h-full max-h-96" :active="dragging" @pick="emit('pick')" />
      </div>
      <div v-else class="flex min-h-0 flex-1 flex-col">
        <section class="flex min-h-48 shrink-0 flex-col gap-3 px-4 pt-4 pb-3" :style="{ height: `${queueHeight}%` }" :aria-label="t('queue.title')">
          <p v-if="queue.ignored" class="notice" role="status">{{ t('import.unsupported', queue.ignored) }}</p>
          <div class="min-h-0 flex-1 rounded border-[3px] border-dashed border-ink p-2" :class="dragging && 'bg-mist'">
            <QueueList />
          </div>
          <div class="flex flex-wrap items-center gap-3">
            <button type="button" class="btn btn-ghost" :disabled="!clearable" @click="queue.clearFinished()">
              {{ t('queue.clearFinished') }} <Eraser :size="20" aria-hidden="true" />
            </button>
            <button type="button" class="btn" :title="`${t('import.choose')} (Ctrl+O)`" @click="emit('pick')">
              {{ t('import.add') }} <FilePlus2 :size="20" aria-hidden="true" />
            </button>
            <button type="button" class="btn btn-primary" :disabled="!finished.length" @click="downloadAll">
              {{ t('outputs.downloadAll') }} <FileDown :size="20" aria-hidden="true" />
            </button>
            <button v-if="queue.running" type="button" class="btn" @click="queue.cancelAll()">
              {{ t('queue.cancelAll') }} <Square :size="20" aria-hidden="true" />
            </button>
            <button type="button" class="btn btn-primary" :disabled="!queue.canConvert || queue.running" :title="`${t('queue.convertAll')} (Ctrl+Enter)`" @click="queue.convertAll()">
              {{ t('queue.convertAll') }} <RefreshCw :size="20" aria-hidden="true" />
            </button>
          </div>
        </section>
        <PaneSplitter v-model="queueHeight" :label="t('preview.resize')" />
        <!-- Lado a lado, os detalhes não tiram altura da prévia. -->
        <div class="flex min-h-0 flex-1 flex-col xl:flex-row">
          <QueueItemPanel v-if="queue.selected && (queue.selected.error || queue.selected.report || queue.selected.inputs.length > 1 || queue.selected.status === 'needsPassword')" :item="queue.selected" />
          <PreviewPane />
        </div>
      </div>
    </main>
    <OptionsPanel />
  </div>
</template>

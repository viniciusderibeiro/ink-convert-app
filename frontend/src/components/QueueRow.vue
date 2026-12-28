<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  Book, CircleAlert, CircleCheck, CircleSlash, Download, Images, Lock, LoaderCircle, RefreshCw, RotateCcw, Square, X,
} from '@lucide/vue'
import ProgressBar from './ProgressBar.vue'
import type { QueueItem } from '../stores/queue'
import { useQueueStore } from '../stores/queue'
import { useSettingsStore } from '../stores/settings'
import { formatBytes } from '../utils/formatBytes'
import { useDownload } from '../composables/useDownload'

const props = defineProps<{ item: QueueItem; selected: boolean }>()
const emit = defineEmits<{ select: []; cancel: []; retry: []; remove: [] }>()
const { t } = useI18n()
const queue = useQueueStore()
const settings = useSettingsStore()
const { downloadFile, downloadArchive } = useDownload()

const percent = computed(() => {
  const p = props.item.progress
  if (!p || !p.total) return 0
  return Math.round((p.done / p.total) * 100)
})

const statusIcon = computed(() => {
  switch (props.item.status) {
    case 'done': return { icon: CircleCheck }
    case 'error':
    case 'invalid': return { icon: CircleAlert }
    case 'cancelled': return { icon: CircleSlash }
    case 'needsPassword': return { icon: Lock }
    case 'uploading':
    case 'inspecting':
    case 'converting': return { icon: LoaderCircle, spin: true }
    default: return null
  }
})

const meta = computed(() => {
  const parts: string[] = []
  if (props.item.format) parts.push(props.item.format.toUpperCase())
  if (props.item.size) parts.push(formatBytes(props.item.size))
  if (props.item.pages) parts.push(t('common.pages', props.item.pages))
  return parts.join(' / ')
})

const output = computed(() => (props.item.status === 'done' ? props.item.report?.outputs[0]?.name : undefined))
const many = computed(() => (props.item.report?.outputs.length ?? 0) > 1)
const active = computed(() => ['uploading', 'converting'].includes(props.item.status) && !!props.item.progress)

function download() {
  const { jobId } = props.item
  if (!jobId || !output.value) return
  void (many.value ? downloadArchive([jobId]) : downloadFile(jobId, output.value))
}
const canCancel = computed(() => ['converting', 'queued'].includes(props.item.status))
const newTarget = computed(() => (queue.isOutdated(props.item) ? settings.settings.options.target : null))
const canRetry = computed(() => ['error', 'cancelled'].includes(props.item.status))
</script>

<template>
  <div
    role="option"
    :aria-selected="selected"
    :data-status="item.status"
    class="group relative flex h-16 cursor-default items-center gap-3 rounded-md px-3"
    :class="selected ? 'bg-fill text-fill-ink' : 'outline-mist hover:outline-2'"
    @click="emit('select')"
  >
    <component :is="item.inputs.length > 1 ? Images : Book" :size="24" class="shrink-0" aria-hidden="true" />
    <div class="min-w-0 flex-1">
      <div class="flex items-center gap-2">
        <span class="truncate font-semibold" :title="item.inputs.map((i) => i.name).join('\n')">{{ item.name }}</span>
      </div>
      <div class="flex items-center gap-1" :class="!selected && 'text-soft'">
        <span class="shrink-0">{{ meta }}</span>
        <span v-if="meta" aria-hidden="true">/</span>
        <span v-if="active && item.progress" class="shrink-0">
          {{ t(`stages.${item.progress.stage}`) }} {{ item.status === 'uploading' ? `${percent}%` : item.progress.total > 1 ? `${item.progress.done}/${item.progress.total}` : '' }}
        </span>
        <span
          v-else
          class="shrink-0"
        >{{ t(`queue.status.${item.status}`) }}</span>
        <button
          v-if="output"
          type="button"
          class="link flex min-w-0 items-center gap-1"
          :title="output"
          :aria-label="many ? t('outputs.downloadZip') : t('outputs.download', { name: output })"
          @click.stop="download"
        >
          <span class="truncate">{{ many ? t('outputs.files', item.report!.outputs.length) : output }}</span>
          <Download :size="16" class="shrink-0" aria-hidden="true" />
        </button>
      </div>
    </div>
    <component :is="statusIcon.icon" v-if="statusIcon" :size="20" class="shrink-0" :class="statusIcon.spin && 'spin'" aria-hidden="true" />
    <button
      v-if="newTarget"
      type="button"
      class="icon-btn icon-btn-bare"
      :aria-label="t('queue.convertTo', { format: t(`formats.${newTarget}`) })"
      :title="t('queue.convertTo', { format: t(`formats.${newTarget}`) })"
      @click.stop="emit('retry')"
    >
      <RefreshCw :size="20" />
    </button>
    <div class="flex items-center gap-1 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100" :class="selected && 'opacity-100'">
      <button v-if="canCancel" type="button" class="icon-btn icon-btn-bare" :aria-label="t('common.cancel')" :title="t('common.cancel')" @click.stop="emit('cancel')">
        <Square :size="20" />
      </button>
      <button v-if="canRetry" type="button" class="icon-btn icon-btn-bare" :aria-label="t('common.retry')" :title="t('common.retry')" @click.stop="emit('retry')">
        <RotateCcw :size="20" />
      </button>
      <button v-if="!canCancel" type="button" class="icon-btn icon-btn-bare" :aria-label="t('common.remove')" :title="t('common.remove')" @click.stop="emit('remove')">
        <X :size="20" />
      </button>
    </div>
    <ProgressBar v-if="active" class="absolute inset-x-3 bottom-1" :percent="percent" :label="item.name" />
  </div>
</template>

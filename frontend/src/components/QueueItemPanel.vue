<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { ArrowDown, ArrowUp, Copy, Download, FileArchive, Lock, Ungroup } from '@lucide/vue'
import type { QueueItem } from '../stores/queue'
import { useQueueStore } from '../stores/queue'
import { errorDetail, errorMessage, warningText } from '../i18n'
import { formatBytes } from '../utils/formatBytes'
import { useDownload } from '../composables/useDownload'

const props = defineProps<{ item: QueueItem }>()
const queue = useQueueStore()
const { downloadFile, downloadArchive } = useDownload()
const { t } = useI18n()
const password = ref('')
const copied = ref<string | null>(null)

watch(() => props.item.id, () => (password.value = ''))

const isGroup = computed(() => props.item.inputs.length > 1)

async function unlock() {
  if (!password.value) return
  await queue.unlock(props.item.id, password.value)
  password.value = ''
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    copied.value = text
    setTimeout(() => (copied.value = null), 1500)
  } catch {
    copied.value = null
  }
}
</script>

<template>
  <section class="flex flex-col max-h-[40%] shrink-0 gap-4 overflow-auto border-b border-mist p-4 xl:max-h-none xl:w-72 xl:border-r xl:border-b-0" :aria-label="item.name">
    <!-- Senha do PDF -->
    <form v-if="item.status === 'needsPassword'" class="flex flex-col gap-2" @submit.prevent="unlock">
      <label class="field-label flex items-center gap-2" :for="`pw-${item.id}`">
        <Lock :size="16" /> {{ t('queue.password') }}
      </label>
      <div class="flex gap-2">
        <input :id="`pw-${item.id}`" v-model="password" type="password" class="input" autocomplete="off" />
        <button type="submit" class="btn btn-primary" :disabled="!password">{{ t('queue.unlock') }}</button>
      </div>
      <p v-if="item.error?.code === 'wrong_password'" class="font-semibold" role="alert">{{ errorMessage('wrong_password') }}</p>
      <p class="hint">{{ t('queue.passwordHint') }}</p>
    </form>

    <!-- Erro -->
    <div v-if="item.error && item.status !== 'needsPassword'" class="notice" role="alert">
      <p class="font-semibold">{{ errorMessage(item.error.code) }}</p>
      <p class="hint break-words">{{ errorDetail(item.error) }}</p>
    </div>

    <!-- Ordem dos BMPs combinados -->
    <div v-if="isGroup" class="flex flex-col gap-1">
      <div class="flex items-center justify-between">
        <span class="section-title">{{ t('queue.order') }}</span>
        <button type="button" class="btn btn-ghost btn-sm" :disabled="item.status === 'converting'" @click="queue.split(item.id)">
          <Ungroup :size="16" /> {{ t('queue.split') }}
        </button>
      </div>
      <ol class="max-h-40 overflow-auto rounded border border-mist py-1">
        <li v-for="(f, i) in item.inputs" :key="f.key" class="group flex h-10 items-center gap-2 px-2">
          <span class="w-6 text-right tabular-nums text-soft">{{ i + 1 }}</span>
          <span class="flex-1 truncate" :title="f.name">{{ f.name }}</span>
          <button type="button" class="icon-btn icon-btn-bare" :aria-label="t('queue.moveUp')" :disabled="i === 0" @click="queue.moveInput(item.id, i, -1)"><ArrowUp :size="16" /></button>
          <button type="button" class="icon-btn icon-btn-bare" :aria-label="t('queue.moveDown')" :disabled="i === item.inputs.length - 1" @click="queue.moveInput(item.id, i, 1)"><ArrowDown :size="16" /></button>
        </li>
      </ol>
    </div>

    <!-- Resultado -->
    <div v-if="item.report && item.report.outputs.length" class="flex flex-col gap-1">
      <div class="flex items-center justify-between">
        <span class="section-title">{{ t('history.outputs') }}</span>
        <button v-if="item.jobId && item.report.outputs.length > 1" type="button" class="btn btn-ghost btn-sm" @click="downloadArchive([item.jobId])">
          <FileArchive :size="16" /> {{ t('outputs.downloadZip') }}
        </button>
      </div>
      <ul class="flex flex-col gap-1">
        <li v-for="o in item.report.outputs.slice(0, 5)" :key="o.name" class="rounded border border-mist px-3 py-2">
          <div class="flex items-center justify-between gap-2">
            <button
              type="button"
              class="link flex min-w-0 flex-1 items-center gap-2 text-left"
              :title="o.name"
              :aria-label="t('outputs.download', { name: o.name })"
              @click="downloadFile(item.jobId ?? '', o.name)"
            >
              <span class="truncate">{{ o.name }}</span>
              <Download :size="16" class="shrink-0" aria-hidden="true" />
            </button>
            <span class="hint shrink-0">{{ formatBytes(o.bytes) }}</span>
          </div>
          <button type="button" class="flex w-full cursor-pointer items-center gap-1 text-left font-mono text-xs text-soft hover:text-ink" :title="t('common.copy')" @click="copy(o.sha256)">
            <Copy :size="12" class="shrink-0" />
            <span class="truncate">{{ copied === o.sha256 ? t('common.copied') : `${t('history.hash')} ${o.sha256}` }}</span>
          </button>
        </li>
        <li v-if="item.report.outputs.length > 5" class="hint">+{{ item.report.outputs.length - 5 }}</li>
      </ul>
      <ul v-if="item.report.warnings.length" class="mt-1 flex flex-col gap-1">
        <li v-for="w in item.report.warnings" :key="w.code" class="text-xs">• {{ warningText(w) }}</li>
      </ul>
    </div>
  </section>
</template>

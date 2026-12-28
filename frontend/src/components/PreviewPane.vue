<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Minus, Plus } from '@lucide/vue'
import PageNavigator from './PageNavigator.vue'
import StateMessage from './StateMessage.vue'
import { api } from '../services/apiClient'
import { plain } from '../utils/json'
import { toCommandError, type CommandError, type PreviewResult } from '../types/api'
import { errorMessage } from '../i18n'
import { useQueueStore } from '../stores/queue'
import { useSettingsStore } from '../stores/settings'

const queue = useQueueStore()
const settings = useSettingsStore()
const { t } = useI18n()

const page = ref(0)
const pageCount = ref(0)
const result = ref<PreviewResult | null>(null)
const loading = ref(false)
const error = ref<CommandError | null>(null)
let requestSeq = 0
let running = false
let request: AbortController | undefined
let pending = false
let timer: ReturnType<typeof setTimeout> | undefined

const item = computed(() => queue.selected)
/** O quadro tem o formato da tela do aparelho e cabe na área; o zoom amplia só a imagem dentro dele. */
const frame = computed(() => ({ '--w': settings.profile?.width ?? 1, '--h': settings.profile?.height ?? 1 }))
const previewable = computed(
  () => !!item.value && ['ready', 'queued', 'converting', 'done', 'error', 'cancelled'].includes(item.value.status) && item.value.inputs.every((i) => i.id),
)

/** Tudo o que define a página mostrada; uma chave igual dispensa gerar a imagem de novo. */
const source = computed(() => {
  const it = item.value
  const profile = settings.profile
  if (!it || !profile || !previewable.value) return null
  return { inputs: it.inputs.map((i) => i.id ?? ''), profile, options: settings.settings.options, password: it.password }
})
const sourceKey = computed(() => JSON.stringify(source.value))

// Uma geração por vez: pedidos feitos durante outra viram um só, com a página e as opções atuais.
async function refresh() {
  if (running) {
    pending = true
    return
  }
  if (!source.value) {
    result.value = null
    return
  }
  const seq = ++requestSeq
  const key = sourceKey.value
  const wanted = page.value
  running = true
  request = new AbortController()
  loading.value = true
  try {
    const r = await api.previewPage({ ...plain(source.value), page: wanted }, request.signal)
    // Outro arquivo foi selecionado durante a geração: este resultado não serve mais.
    if (seq !== requestSeq) return
    result.value = r
    pageCount.value = r.pageCount
    error.value = null
    // A quantidade de páginas pode diminuir ao mudar as opções; o backend devolve a página válida.
    if (page.value === wanted && key === sourceKey.value) page.value = r.page
    else page.value = Math.min(page.value, r.pageCount - 1)
  } catch (e) {
    if (seq !== requestSeq) return
    error.value = toCommandError(e)
    result.value = null
  } finally {
    running = false
    if (pending) {
      pending = false
      void refresh()
    } else {
      loading.value = false
    }
  }
}

function schedule(delay = 250) {
  clearTimeout(timer)
  timer = setTimeout(refresh, delay)
}

watch([() => item.value?.id, sourceKey], ([id], [previous]) => {
  if (id === previous) {
    // Atraso para agrupar ajustes rápidos nas opções (controles deslizantes).
    schedule()
    return
  }
  // Outro arquivo: o servidor não precisa terminar a prévia do anterior.
  requestSeq++
  request?.abort()
  page.value = 0
  pageCount.value = 0
  result.value = null
  error.value = null
  schedule(0)
})
if (source.value) schedule(0)
onBeforeUnmount(() => {
  clearTimeout(timer)
  pending = false
  requestSeq++
  request?.abort()
})

function go(next: number) {
  if (next !== page.value) {
    page.value = next
    schedule(0)
  }
}

const ZOOM_MAX = 4
const zoom = ref(1)
const imageSize = computed(() => ({ height: `${zoom.value * 100}%`, maxWidth: `${zoom.value * 100}%` }))

const originalBox = ref<HTMLElement | null>(null)
const simulatedBox = ref<HTMLElement | null>(null)
/** Com zoom, rolar uma imagem leva a outra ao mesmo trecho, para comparar. */
function syncScroll(from: HTMLElement | null, to: HTMLElement | null) {
  if (!from || !to) return
  const follow = (pos: number, range: number, other: number) => (range > 0 ? (pos / range) * other : 0)
  const top = follow(from.scrollTop, from.scrollHeight - from.clientHeight, to.scrollHeight - to.clientHeight)
  const left = follow(from.scrollLeft, from.scrollWidth - from.clientWidth, to.scrollWidth - to.clientWidth)
  // A outra imagem também emite `scroll`; ignorar diferenças mínimas evita que uma puxe a outra sem parar.
  if (Math.abs(to.scrollTop - top) > 2) to.scrollTop = top
  if (Math.abs(to.scrollLeft - left) > 2) to.scrollLeft = left
}
</script>

<template>
  <section class="flex min-h-0 min-w-0 flex-1 flex-col" :aria-label="t('preview.title')">
    <header class="flex shrink-0 items-center justify-between gap-4 bg-paper px-4 py-2">
      <span class="flex items-baseline gap-3">
        <h2 class="title">{{ t('preview.title') }}</h2>
        <span v-if="loading && result" class="preview-busy hint" role="status">{{ t('preview.updating') }}</span>
      </span>
      <div class="flex items-center gap-2">
        <PageNavigator v-if="pageCount > 1" :page="page" :total="pageCount" @go="go" />
        <template v-if="result">
          <button type="button" class="icon-btn" :aria-label="t('preview.zoomOut')" :title="t('preview.zoomOut')" :disabled="zoom <= 1" @click="zoom -= 0.5"><Minus :size="20" /></button>
          <button type="button" class="icon-btn" :aria-label="t('preview.zoomIn')" :title="t('preview.zoomIn')" :disabled="zoom >= ZOOM_MAX" @click="zoom += 0.5"><Plus :size="20" /></button>
        </template>
      </div>
    </header>
    <div class="min-h-0 flex-1">
      <StateMessage v-if="!item || !previewable" kind="empty" :title="t('preview.empty')" />
      <StateMessage v-else-if="error" kind="error" :title="t('preview.error')" :hint="`${errorMessage(error.code)} ${error.message}`" />
      <StateMessage v-else-if="!result" kind="loading" :title="t('preview.loading')" />
      <div v-else class="preview-area flex h-full justify-center gap-6 px-4 pt-2 pb-4" :aria-busy="loading">
        <figure class="flex flex-col items-start gap-2">
          <figcaption class="section-title whitespace-nowrap">{{ t('preview.original') }}</figcaption>
          <div class="preview-frame box-content rounded-xs border-[3px] border-ink bg-paper" :style="frame">
            <div ref="originalBox" class="flex h-full overflow-auto" @scroll="syncScroll(originalBox, simulatedBox)">
              <img :src="`data:image/png;base64,${result.original}`" :alt="t('preview.original')" class="m-auto shrink-0 object-contain grayscale" :style="imageSize" draggable="false" />
            </div>
          </div>
        </figure>
        <figure class="flex flex-col items-start gap-2">
          <figcaption class="section-title whitespace-nowrap">{{ t('preview.simulated') }} <span class="hint">{{ result.width }}×{{ result.height }}</span></figcaption>
          <div class="preview-frame box-content rounded-xs border-[3px] border-ink bg-paper" :style="frame">
            <div ref="simulatedBox" class="flex h-full overflow-auto" @scroll="syncScroll(simulatedBox, originalBox)">
              <img
                :src="`data:image/png;base64,${result.simulated}`"
                :alt="t('preview.simulated')"
                class="m-auto shrink-0 object-contain"
                :class="zoom > 1 && '[image-rendering:pixelated]'"
                :style="{ ...imageSize, aspectRatio: `${result.width} / ${result.height}` }"
                draggable="false"
              />
            </div>
          </div>
        </figure>
      </div>
    </div>
  </section>
</template>

<style scoped>
.preview-area {
  container-type: size;
}
/* A altura vem da divisória, sem passar do tamanho real do aparelho nem da largura disponível. Os descontos
   são o título (24 + 8 px), a borda do quadro (6 px) e o vão entre os dois quadros (24 px). */
.preview-frame {
  aspect-ratio: var(--w) / var(--h);
  height: min(var(--h) * 1px, 100cqh - 38px, (50cqw - 18px) * var(--h) / var(--w));
}
/* O aviso só aparece em gerações demoradas, para não piscar nas rápidas. */
.preview-busy {
  animation: preview-busy 0s 400ms both;
}
@keyframes preview-busy {
  from { visibility: hidden; }
  to { visibility: visible; }
}
</style>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { ExternalLink } from '@lucide/vue'
import type { AppInfo } from '../types/api'
import { TECHNOLOGIES } from '../utils/technologies'

const props = defineProps<{ info: AppInfo }>()
const { t } = useI18n()

const rows = computed(() => TECHNOLOGIES.map((tech) => ({ ...tech, missing: tech.installed?.(props.info) === false })))
/** Os avisos são gerados junto com a versão final; no servidor de desenvolvimento, não existem. */
const hasNotices = import.meta.env.PROD
</script>

<template>
  <section class="flex flex-col gap-4 border-t border-mist pt-6">
    <h2 class="section-title">{{ t('technologies.title') }}</h2>
    <p class="hint">{{ t('technologies.hint') }} <template v-if="!rows.some((r) => r.missing)">{{ t('technologies.included') }}</template></p>
    <ul class="flex flex-col">
      <li v-for="r in rows" :key="r.id" class="flex flex-col gap-2 border-b border-mist px-2 py-3">
        <div class="flex flex-wrap items-baseline justify-between gap-x-4">
          <a class="link inline-flex items-center gap-1" :href="r.url" target="_blank" rel="noopener noreferrer">
            {{ r.name }} <ExternalLink :size="16" :aria-label="t('technologies.external')" />
          </a>
          <span class="hint">{{ r.license }}</span>
        </div>
        <p class="hint">{{ t(`technologies.purpose.${r.id}`) }}</p>
        <div v-if="r.missing" class="notice flex flex-col items-start gap-2" role="status">
          <p class="font-semibold">{{ t('technologies.missing', { name: r.name }) }}</p>
          <p>{{ t(`technologies.without.${r.id === 'pdfium' ? 'pdfium' : 'tesseract'}`) }}</p>
          <p class="hint">{{ t('technologies.howTo') }}</p>
          <a class="btn btn-sm" :href="r.url" target="_blank" rel="noopener noreferrer">{{ t('technologies.download', { name: r.name }) }}</a>
        </div>
      </li>
    </ul>
    <a v-if="hasNotices" class="link hint self-start" href="/licenses.txt" target="_blank">{{ t('technologies.notices') }}</a>
  </section>
</template>

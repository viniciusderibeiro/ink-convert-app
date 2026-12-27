<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { ChevronLeft, ChevronRight } from '@lucide/vue'

/** Página atual, contada a partir de zero. */
const props = defineProps<{ page: number; total: number }>()
const emit = defineEmits<{ go: [page: number] }>()
const { t } = useI18n()

function onTyped(e: Event) {
  const input = e.target as HTMLInputElement
  const typed = Math.round(Number(input.value))
  if (input.value && Number.isFinite(typed)) emit('go', Math.max(1, Math.min(props.total, typed)) - 1)
  // Se a página não mudou, o Vue não redesenha o campo com o valor corrigido.
  input.value = ''
}
</script>

<template>
  <div class="flex items-center gap-2.5">
    <span class="tabular-nums" role="status">{{ t('preview.pageOf', { page: page + 1, total }) }}</span>
    <button type="button" class="icon-btn" :aria-label="t('preview.previous')" :title="t('preview.previous')" :disabled="page === 0" @click="emit('go', page - 1)"><ChevronLeft :size="18" /></button>
    <input
      type="number"
      class="input page-input w-14 px-1 text-center"
      min="1"
      :max="total"
      :placeholder="String(page + 1)"
      :aria-label="t('preview.goTo')"
      :title="t('preview.goTo')"
      @change="onTyped"
    />
    <button type="button" class="icon-btn" :aria-label="t('preview.next')" :title="t('preview.next')" :disabled="page >= total - 1" @click="emit('go', page + 1)"><ChevronRight :size="18" /></button>
  </div>
</template>

<style scoped>
.page-input {
  appearance: textfield;
}
.page-input::-webkit-inner-spin-button {
  appearance: none;
}
</style>

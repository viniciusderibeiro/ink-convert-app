<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

defineProps<{ title: string; message: string }>()
const emit = defineEmits<{ confirm: [] }>()
const open = defineModel<boolean>('open', { required: true })
const { t } = useI18n()
const dialog = ref<HTMLDialogElement | null>(null)

// O elemento nativo já prende o foco, fecha com Esc e devolve o foco a quem abriu.
watch(open, (v) => (v ? dialog.value?.showModal() : dialog.value?.close()))

function confirm() {
  open.value = false
  emit('confirm')
}
</script>

<template>
  <dialog
    ref="dialog"
    class="m-auto w-[420px] max-w-[92vw] rounded border-2 border-ink bg-paper p-6 text-ink"
    :aria-label="title"
    @close="open = false"
  >
    <h2 class="title">{{ title }}</h2>
    <p class="mt-2 text-soft">{{ message }}</p>
    <div class="mt-6 flex justify-end gap-3">
      <button type="button" class="btn btn-ghost" @click="open = false">{{ t('common.cancel') }}</button>
      <button type="button" class="btn btn-primary" @click="confirm">{{ t('common.confirm') }}</button>
    </div>
  </dialog>
</template>

<style scoped>
dialog::backdrop {
  background: rgb(85 85 85 / 0.6);
}
</style>

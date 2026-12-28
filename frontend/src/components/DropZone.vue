<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { PackageOpen } from '@lucide/vue'
import { useShortcuts } from '../composables/useShortcuts'

defineProps<{ active?: boolean }>()
const emit = defineEmits<{ pick: [] }>()
const { t } = useI18n()
const { withShortcut } = useShortcuts()
</script>

<template>
  <button
    type="button"
    class="flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded border-[3px] border-dashed border-ink p-8 text-sm"
    :title="withShortcut(t('import.choose'), 'addFiles')" @click="emit('pick')">
    <PackageOpen :size="48" aria-hidden="true" />
    <span class="title">{{ active ? t('import.dropping') : t('import.title') }}</span>
    <span :class="!active && 'text-soft'">{{ t('import.subtitle') }}</span>
  </button>
</template>

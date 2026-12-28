import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { api } from '../services/apiClient'
import type { HistoryEntry } from '../types/api'
import { describeError } from '../i18n'

export const useHistoryStore = defineStore('history', () => {
  const entries = ref<HistoryEntry[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const filter = ref('')

  const filtered = computed(() => {
    const q = filter.value.trim().toLowerCase()
    if (!q) return entries.value
    return entries.value.filter((e) =>
      [...e.sources, ...e.outputs].some((o) => o.name.toLowerCase().includes(q)),
    )
  })

  async function load() {
    loading.value = true
    try {
      entries.value = await api.listHistory()
      error.value = null
    } catch (e) {
      error.value = describeError(e)
    } finally {
      loading.value = false
    }
  }

  async function clear() {
    try {
      await api.clearHistory()
      entries.value = []
      error.value = null
    } catch (e) {
      error.value = describeError(e)
    }
  }

  return { entries, filtered, loading, error, filter, load, clear }
})

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useSettingsStore } from '../stores/settings'
import { claimRefresh } from '../utils/refreshLimit'

// Imita a tela e-ink ao trocar de página: as cores do elemento pai se invertem e voltam aos poucos.
// O pai precisa de `relative isolate` e de um fundo opaco, para a inversão não sair dele.
const props = defineProps<{ trigger: string | null }>()
const settings = useSettingsStore()
const run = ref(0)

watch(
  () => props.trigger,
  (now) => {
    if (now !== null && settings.settings.refreshEffect && claimRefresh()) run.value++
  },
)
</script>

<template>
  <div v-if="run" :key="run" class="eink-refresh" aria-hidden="true" />
</template>

<style scoped>
.eink-refresh {
  position: absolute;
  inset: 0;
  z-index: 30;
  pointer-events: none;
  background: #fff;
  mix-blend-mode: difference;
  opacity: 0;
  animation: eink-refresh 420ms ease-in-out;
}
@keyframes eink-refresh {
  0% { opacity: 0; }
  30% { opacity: 0.85; }
  45% { opacity: 0.85; }
  100% { opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .eink-refresh {
    display: none;
  }
}
</style>

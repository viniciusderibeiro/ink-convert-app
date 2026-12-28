<script setup lang="ts">
import { computed, useId } from 'vue'
import { currentLocale } from '../../i18n'

const props = withDefaults(
  defineProps<{ label: string; min: number; max: number; step?: number; unit?: string; disabled?: boolean; digits?: number }>(),
  { step: 1, unit: '', disabled: false, digits: 0 },
)
const model = defineModel<number>({ required: true })
const id = useId()
const shown = computed(() =>
  model.value.toLocaleString(currentLocale(), { minimumFractionDigits: props.digits, maximumFractionDigits: props.digits }),
)
const filled = computed(() => ((model.value - props.min) / (props.max - props.min)) * 100)
</script>

<template>
  <div class="flex flex-col gap-2" :class="disabled && 'opacity-50'">
    <div class="flex items-center justify-between">
      <label :for="id">{{ label }}</label>
      <span class="text-soft tabular-nums">{{ shown }}{{ unit }}</span>
    </div>
    <input
      :id="id"
      v-model.number="model"
      type="range"
      class="range"
      :style="{ '--filled': `${filled}%` }"
      :min="min"
      :max="max"
      :step="step"
      :disabled="disabled"
    />
  </div>
</template>

<style scoped>
.range {
  appearance: none;
  width: 100%;
  height: 30px;
  background: transparent;
  cursor: pointer;
}
.range::-webkit-slider-runnable-track {
  box-sizing: border-box;
  height: 24px;
  border: 2px solid var(--ink);
  border-radius: 4px;
  background: linear-gradient(to right, var(--ink) var(--filled), var(--paper) var(--filled));
}
.range::-webkit-slider-thumb {
  appearance: none;
  box-sizing: border-box;
  width: 12px;
  height: 30px;
  margin-top: -5px;
  border: 3px solid var(--ink);
  border-radius: 2px;
  background: var(--paper);
}
/* O Firefox ignora a regra inteira se ela tiver um seletor do WebKit: por isso a repetição. */
.range::-moz-range-track {
  box-sizing: border-box;
  height: 24px;
  border: 2px solid var(--ink);
  border-radius: 4px;
  background: linear-gradient(to right, var(--ink) var(--filled), var(--paper) var(--filled));
}
.range::-moz-range-thumb {
  box-sizing: border-box;
  width: 12px;
  height: 30px;
  border: 3px solid var(--ink);
  border-radius: 2px;
  background: var(--paper);
}
</style>

<script setup lang="ts">
// Número inteiro. O valor só muda ao sair do campo: vazio, texto ou fora do intervalo nunca chega às preferências,
// que o servidor recusaria inteiras.
const props = withDefaults(defineProps<{ label: string; min: number; max?: number; step?: number }>(), { max: Number.MAX_SAFE_INTEGER, step: 1 })
const model = defineModel<number>({ required: true })

function onChange(e: Event) {
  const input = e.target as HTMLInputElement
  const typed = Math.round(input.valueAsNumber)
  if (Number.isFinite(typed)) model.value = Math.min(props.max, Math.max(props.min, typed))
  // Se o valor não mudou, o Vue não redesenha o campo com o número corrigido.
  input.value = String(model.value)
}
</script>

<template>
  <label class="flex flex-col gap-2">
    <span class="field-label">{{ label }}</span>
    <input type="number" class="input" :value="model" :min="min" :max="max" :step="step" @change="onChange" />
  </label>
</template>

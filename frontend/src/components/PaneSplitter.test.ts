import { expect, it } from 'vitest'
import PaneSplitter from './PaneSplitter.vue'
import { mountApp } from '../test/helpers'

it('resizes with the keyboard, within the limits', async () => {
  const w = mountApp(PaneSplitter, { label: 'Altura', modelValue: 50, min: 20, max: 52 })
  await w.trigger('keydown', { key: 'ArrowUp' })
  await w.trigger('keydown', { key: 'ArrowDown' })
  await w.trigger('keydown', { key: 'ArrowDown' })
  expect(w.emitted('update:modelValue')).toEqual([[45], [50], [52]])
})

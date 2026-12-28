import { expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import NumberField from './NumberField.vue'

it.each([
  ['120', 120],
  ['10', 50],
  ['9999', 2000],
  ['75.6', 76],
  ['', 200],
])('typing "%s" results in %d', async (typed, expected) => {
  const w = mount(NumberField, { props: { label: 'Itens', min: 50, max: 2000, modelValue: 200, 'onUpdate:modelValue': (v: number) => w.setProps({ modelValue: v }) } })
  const input = w.get('input')
  input.element.value = typed
  await input.trigger('change')
  expect(w.props('modelValue')).toBe(expected)
  expect(input.element.value).toBe(String(expected))
})

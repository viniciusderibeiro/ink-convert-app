import { expect, it } from 'vitest'
import SelectField from './SelectField.vue'
import { mountApp } from '../../test/helpers'

it('is a labelled select that emits the chosen value', async () => {
  const w = mountApp(SelectField, { label: 'Formato', modelValue: 'xtc', options: [{ value: 'xtc', label: 'XTC' }, { value: 'epub', label: 'EPUB' }] })
  expect(w.get('label').attributes('for')).toBe(w.get('select').attributes('id'))
  await w.get('select').setValue('epub')
  expect(w.emitted('update:modelValue')).toEqual([['epub']])
})

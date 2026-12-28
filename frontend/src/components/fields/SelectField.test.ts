import { describe, expect, it } from 'vitest'
import SelectField from './SelectField.vue'
import { mountApp } from '../../test/helpers'

const options = [{ value: 'xtc', label: 'XTC' }, { value: 'epub', label: 'EPUB' }, { value: 'pdf', label: 'PDF' }]
const mountSelect = (extra = {}) => mountApp(SelectField, { label: 'Formato', modelValue: 'xtc', options, ...extra })

describe('SelectField', () => {
  it('is labelled, opens a list and emits the clicked value', async () => {
    const w = mountSelect()
    const button = w.get('[role=combobox]')
    expect(w.get('label').attributes('for')).toBe(button.attributes('id'))
    expect(w.find('[role=listbox]').exists()).toBe(false)
    await button.trigger('click')
    expect(w.get('[aria-selected=true]').text()).toBe('XTC')
    await w.findAll('[role=option]')[1]!.trigger('click')
    expect(w.emitted('update:modelValue')).toEqual([['epub']])
    expect(w.find('[role=listbox]').exists()).toBe(false)
  })

  it('works with the keyboard', async () => {
    const w = mountSelect()
    const button = w.get('[role=combobox]')
    await button.trigger('keydown', { key: 'ArrowDown' })
    await button.trigger('keydown', { key: 'End' })
    expect(button.attributes('aria-activedescendant')).toBe(w.findAll('[role=option]')[2]!.attributes('id'))
    await button.trigger('keydown', { key: 'Escape' })
    expect(w.find('[role=listbox]').exists()).toBe(false)
    expect(w.emitted('update:modelValue')).toBeUndefined()
    await button.trigger('keydown', { key: 'e' })
    await button.trigger('keydown', { key: 'Enter' })
    expect(w.emitted('update:modelValue')).toEqual([['epub']])
  })

  it('closes when the focus leaves and does not open when disabled', async () => {
    const w = mountSelect()
    await w.get('[role=combobox]').trigger('click')
    await w.get('[role=combobox]').trigger('blur')
    expect(w.find('[role=listbox]').exists()).toBe(false)
    await w.setProps({ disabled: true })
    await w.get('[role=combobox]').trigger('click')
    expect(w.find('[role=listbox]').exists()).toBe(false)
  })
})

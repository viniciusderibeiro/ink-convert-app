import { describe, expect, it } from 'vitest'
import PageNavigator from './PageNavigator.vue'
import { mountApp } from '../test/helpers'

describe('PageNavigator', () => {
  it('goes to the typed page, within the document', async () => {
    const w = mountApp(PageNavigator, { page: 0, total: 10 })
    const input = w.get<HTMLInputElement>('input')
    for (const typed of ['4', '99', '-3', '']) {
      input.element.value = typed
      await input.trigger('change')
    }
    expect(w.emitted('go')).toEqual([[3], [9], [0]])
    expect(input.element.value).toBe('')
  })

  it('disables the arrows at the ends', async () => {
    const w = mountApp(PageNavigator, { page: 0, total: 2 })
    const disabled = () => w.findAll('button').map((b) => b.attributes('disabled') !== undefined)
    expect(disabled()).toEqual([true, false])
    await w.setProps({ page: 1 })
    expect(disabled()).toEqual([false, true])
  })
})

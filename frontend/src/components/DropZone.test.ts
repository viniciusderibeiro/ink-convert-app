import { beforeEach, describe, expect, it } from 'vitest'
import DropZone from './DropZone.vue'
import { freshPinia, mountApp } from '../test/helpers'

describe('DropZone', () => {
  beforeEach(freshPinia)

  it('asks for files on click and reacts to dragging', async () => {
    const w = mountApp(DropZone)
    expect(w.text()).toContain('Anexar os arquivos aqui')
    await w.get('button').trigger('click')
    expect(w.emitted('pick')).toHaveLength(1)
    await w.setProps({ active: true })
    expect(w.text()).toContain('Solte para adicionar')
  })
})

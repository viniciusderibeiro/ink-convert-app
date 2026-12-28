import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../services/apiClient', () => ({ api: { saveSettings: async (s: unknown) => s } }))
import ShortcutSettings from './ShortcutSettings.vue'
import { useSettingsStore } from '../stores/settings'
import { freshPinia, mountApp } from '../test/helpers'

describe('ShortcutSettings', () => {
  beforeEach(freshPinia)

  const open = () => {
    const w = mountApp(ShortcutSettings)
    const change = (name: string) => w.get(`[aria-label^="Mudar o atalho de ${name}:"]`)
    const press = async (name: string, init: KeyboardEventInit) => {
      await change(name).trigger('click')
      await change(name).trigger('keydown', init)
    }
    return { w, change, press, saved: () => useSettingsStore().settings.shortcuts }
  }

  it('records, removes and restores a shortcut', async () => {
    const { w, change, press, saved } = open()
    await press('Baixar tudo', { key: 'B', code: 'KeyB', ctrlKey: true, altKey: true })
    expect(saved()).toEqual({ downloadAll: 'Ctrl+Alt+B' })
    expect(change('Baixar tudo').text()).toBe('Ctrl+Alt+B')
    await w.get('[aria-label="Retirar o atalho de Baixar tudo"]').trigger('click')
    expect(change('Baixar tudo').text()).toBe('Sem atalho')
    await w.get('[aria-label="Voltar ao atalho padrão de Baixar tudo"]').trigger('click')
    expect(saved()).toEqual({})
    await press('Baixar tudo', { key: 'F9', code: 'F9' })
    await w.findAll('button').find((b) => b.text() === 'Restaurar todos')!.trigger('click')
    expect(saved()).toEqual({})
  })

  it('explains combinations that do not work and keeps the current one', async () => {
    const { w, press, saved } = open()
    for (const [init, reason] of [
      [{ key: 'a', code: 'KeyA' }, 'enquanto você digita'],
      [{ key: 't', code: 'KeyT', ctrlKey: true }, 'O navegador fica com Ctrl+T'],
      [{ key: 'i', code: 'KeyI', ctrlKey: true }, 'já é o atalho de “Paleta de comandos”'],
    ] as const) {
      await press('Baixar tudo', init)
      expect(w.get('[role=alert]').text()).toContain(reason)
      await w.get('.btn-primary').trigger('keydown', { key: 'Escape' })
    }
    expect(saved()).toEqual({})
  })

  it('recommends removing a shortcut the browser already uses', async () => {
    const { w, press, saved } = open()
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 Gecko/20100101 Firefox/140.0' })
    await press('Baixar tudo', { key: 's', code: 'KeyS', ctrlKey: true })
    vi.unstubAllGlobals()
    expect(saved()).toEqual({ downloadAll: 'Ctrl+S' })
    expect(w.text()).toContain('No Firefox, esta combinação serve para salvar a página.')
    expect(w.text()).toContain('recomendamos trocar ou retirar este atalho')
  })
})

import { describe, expect, it } from 'vitest'
import { browserConflict, comboOf, currentBrowser, DEFAULT_SHORTCUTS, isSafeCombo, type Browser } from './shortcuts'

const key = (init: KeyboardEventInit) => comboOf(new KeyboardEvent('keydown', init))

describe('keyboard shortcuts', () => {
  it('the defaults are unique and only Ctrl+I, in Firefox, is also used by a browser', () => {
    const combos = Object.values(DEFAULT_SHORTCUTS)
    expect(new Set(combos).size).toBe(combos.length)
    expect(combos.every(isSafeCombo)).toBe(true)
    const used = (['chrome', 'edge', 'firefox'] as Browser[]).flatMap((b) => combos.filter((c) => browserConflict(c, b)).map((c) => `${b} ${c}`))
    expect(used).toEqual(['firefox Ctrl+I'])
  })

  it('names the combination regardless of layout and system', () => {
    expect(key({ key: 'i', code: 'KeyI', ctrlKey: true })).toBe('Ctrl+I')
    expect(key({ key: 'i', code: 'KeyI', metaKey: true })).toBe('Ctrl+I')
    expect(key({ key: 'ш', code: 'KeyI', ctrlKey: true })).toBe('Ctrl+I')
    expect(key({ key: 'Ø', code: 'KeyO', altKey: true, shiftKey: true })).toBe('Alt+Shift+O')
    expect(key({ key: '!', code: 'Digit1', altKey: true, shiftKey: true })).toBe('Alt+Shift+1')
    expect(key({ key: 'Enter', code: 'Enter', ctrlKey: true })).toBe('Ctrl+Enter')
    expect(key({ key: 'Shift', code: 'ShiftLeft', shiftKey: true })).toBeNull()
    expect(key({ key: '@', code: 'Digit2', ctrlKey: true, altKey: true, modifierAltGraph: true })).toBeNull()
  })

  it('tells what each browser does', () => {
    expect(browserConflict('Ctrl+T', 'chrome')).toEqual({ browser: 'chrome', use: 'newTab', reserved: true })
    expect(browserConflict('Ctrl+P', 'edge')).toMatchObject({ use: 'print', reserved: false })
    expect(browserConflict('Ctrl+I', 'chrome')).toBeNull()
    expect(browserConflict('Ctrl+I', null)).toMatchObject({ browser: 'firefox' })
    expect(currentBrowser('Mozilla/5.0 Chrome/140.0 Safari/537.36 Edg/140.0')).toBe('edge')
    expect(currentBrowser('Mozilla/5.0 Chrome/140.0 Safari/537.36')).toBe('chrome')
    expect(currentBrowser('Mozilla/5.0 Gecko/20100101 Firefox/140.0')).toBe('firefox')
    expect(currentBrowser('Mozilla/5.0 Version/18 Safari/605')).toBeNull()
  })
})

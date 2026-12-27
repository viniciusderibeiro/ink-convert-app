import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../services/apiClient', () => ({ api: {} }))
const claimRefresh = vi.hoisted(() => vi.fn(() => true))
vi.mock('../utils/refreshLimit', () => ({ claimRefresh }))
import EinkRefresh from './EinkRefresh.vue'
import { useSettingsStore } from '../stores/settings'
import { freshPinia, mountApp } from '../test/helpers'

describe('EinkRefresh', () => {
  beforeEach(() => {
    freshPinia()
    claimRefresh.mockReturnValue(true)
  })

  it('flashes when the page changes, but not when it first appears', async () => {
    const w = mountApp(EinkRefresh, { trigger: 'convert' })
    expect(w.find('.eink-refresh').exists()).toBe(false)
    await w.setProps({ trigger: 'history' })
    expect(w.find('.eink-refresh').exists()).toBe(true)
  })

  it('stays still when turned off in the settings or when it flashed just now', async () => {
    const settings = useSettingsStore()
    settings.settings.refreshEffect = false
    const w = mountApp(EinkRefresh, { trigger: 'a' })
    await w.setProps({ trigger: 'b' })
    expect(w.find('.eink-refresh').exists()).toBe(false)
    settings.settings.refreshEffect = true
    claimRefresh.mockReturnValue(false)
    await w.setProps({ trigger: 'c' })
    expect(w.find('.eink-refresh').exists()).toBe(false)
  })
})

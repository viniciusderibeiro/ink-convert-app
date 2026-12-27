import { beforeEach, describe, expect, it, vi } from 'vitest'

const planWarnings = vi.fn<(...args: unknown[]) => Promise<unknown>>(async () => [{ code: 'ocr', message: 'Usará OCR' }])
vi.mock('../services/apiClient', () => ({ api: { planWarnings: (...a: unknown[]) => planWarnings(...a) } }))

import { nextTick } from 'vue'
import OptionsPanel from './OptionsPanel.vue'
import { useQueueStore } from '../stores/queue'
import { useSettingsStore } from '../stores/settings'
import { freshPinia, mountApp, profile, queueItem } from '../test/helpers'

function setup(item = queueItem()) {
  const settings = useSettingsStore()
  settings.profiles = [profile]
  const queue = useQueueStore()
  queue.items = [item]
  queue.select(item.id)
  return { settings, w: mountApp(OptionsPanel) }
}

describe('OptionsPanel', () => {
  beforeEach(freshPinia)

  it('reflows PDFs with text by default and offers the whole page', async () => {
    const { settings, w } = setup()
    expect(w.text()).toContain('Refluir texto')
    expect(w.text()).toContain('Hifenizar')
    expect(w.text()).not.toContain('Recortar margens')
    settings.settings.options.pdfLayout = 'page'
    await vi.waitFor(() => expect(w.text()).toContain('Recortar margens'))
    expect(w.text()).not.toContain('Hifenizar')
  })

  it('keeps scanned PDFs as pages', () => {
    const { w } = setup(queueItem({ hasText: false }))
    expect(w.text()).toContain('Recortar margens')
    expect(w.text()).not.toContain('Hifenizar')
  })

  it('shows only the options that apply to the conversion', async () => {
    const { settings, w } = setup()
    settings.settings.options.pdfLayout = 'page'
    await vi.waitFor(() => expect(w.text()).toContain('Recortar margens'))
    expect(w.text()).not.toContain('OCR (português e inglês)')
    settings.setTarget('txt')
    await vi.waitFor(() => expect(w.text()).toContain('OCR (português e inglês)'))
    expect(w.text()).not.toContain('Recortar margens')
  })

  it('shows text options for EPUB sources', () => {
    const { w } = setup(queueItem({ format: 'epub' }))
    expect(w.text()).toContain('Hifenizar')
    expect(w.text()).not.toContain('Recortar margens')
  })

  it('lists the warnings calculated by the backend', async () => {
    const { w } = setup()
    await vi.waitFor(() => expect(w.get('[role=note]').text()).toContain('Usará OCR'))
    expect(planWarnings).toHaveBeenCalledWith('pdf', true, expect.objectContaining({ target: 'xtch' }))
  })

  it('applies the chosen preset and shows "Nenhum" after another change', async () => {
    const { settings, w } = setup()
    const options = JSON.parse(JSON.stringify(settings.settings.options))
    options.image.contrast = 40
    settings.presets = [{ id: 'p1', name: 'Suave', profileId: profile.id, options }]
    await nextTick()
    const select = w.findAll('select').at(-1)!
    expect(select.element.value).toBe('')
    await select.setValue('p1')
    expect(settings.settings.options.image.contrast).toBe(40)
    expect(select.element.value).toBe('p1')
    settings.settings.options.image.contrast = 10
    await nextTick()
    expect(select.element.value).toBe('')
  })
})

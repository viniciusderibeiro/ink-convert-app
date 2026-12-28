import { beforeEach, describe, expect, it, vi } from 'vitest'

const previewPage = vi.fn()
vi.mock('../services/apiClient', () => ({ api: { previewPage: (r: unknown, signal: AbortSignal) => previewPage(r, signal) } }))

import PreviewPane from './PreviewPane.vue'
import { useQueueStore } from '../stores/queue'
import { useSettingsStore } from '../stores/settings'
import { freshPinia, mountApp, profile, queueItem } from '../test/helpers'

describe('PreviewPane', () => {
  beforeEach(() => {
    freshPinia()
    previewPage.mockReset()
    previewPage.mockImplementation(async (r: { page: number }) => ({
      page: r.page, pageCount: 3, original: 'AA', simulated: 'BB', width: 480, height: 800,
    }))
    useSettingsStore().profiles = [profile]
  })

  it('asks for a selection when the queue is empty', () => {
    expect(mountApp(PreviewPane).text()).toContain('Selecione um arquivo')
  })

  it('previews the selected file and changes pages', async () => {
    const w = mountApp(PreviewPane)
    const q = useQueueStore()
    q.items = [queueItem()]
    q.select('item-1')
    await vi.waitFor(() => expect(w.text()).toContain('Página 1 de 3'))
    expect(w.findAll('img').map((i) => i.attributes('src'))).toEqual(['data:image/png;base64,AA', 'data:image/png;base64,BB'])
    await w.get('[aria-label="Próxima página"]').trigger('click')
    await vi.waitFor(() => expect(w.text()).toContain('Página 2 de 3'))
  })

  it('keeps the previous page visible and the buttons enabled while generating', async () => {
    const w = mountApp(PreviewPane)
    const q = useQueueStore()
    q.items = [queueItem()]
    q.select('item-1')
    await vi.waitFor(() => expect(w.text()).toContain('Página 1 de 3'))

    const resolvers: (() => void)[] = []
    previewPage.mockClear()
    previewPage.mockImplementation((r: { page: number }) => new Promise((resolve) => {
      resolvers.push(() => resolve({ page: r.page, pageCount: 3, original: `O${r.page}`, simulated: 'BB', width: 480, height: 800 }))
    }))
    const next = w.get('[aria-label="Próxima página"]')
    await next.trigger('click')
    await vi.waitFor(() => expect(previewPage).toHaveBeenCalledTimes(1))
    expect(w.findAll('img')).toHaveLength(2)
    expect(next.attributes('disabled')).toBeUndefined()
    await next.trigger('click')
    expect(w.text()).toContain('Página 3 de 3')

    // Só uma geração por vez; ao terminar, vai direto para a última página pedida.
    await new Promise((r) => setTimeout(r, 20))
    expect(previewPage).toHaveBeenCalledTimes(1)
    resolvers[0]!()
    await vi.waitFor(() => expect(previewPage).toHaveBeenCalledTimes(2))
    resolvers[1]!()
    await vi.waitFor(() => expect(w.find('img').attributes('src')).toContain('O2'))
    expect(w.text()).toContain('Página 3 de 3')
  })

  it('does not generate again when the saved settings come back unchanged', async () => {
    const w = mountApp(PreviewPane)
    const q = useQueueStore()
    const s = useSettingsStore()
    q.items = [queueItem()]
    q.select('item-1')
    await vi.waitFor(() => expect(w.text()).toContain('Página 1 de 3'))
    previewPage.mockClear()
    s.settings = JSON.parse(JSON.stringify(s.settings))
    await new Promise((r) => setTimeout(r, 350))
    expect(previewPage).not.toHaveBeenCalled()
    s.settings.options.image.contrast = 20
    await vi.waitFor(() => expect(previewPage).toHaveBeenCalledTimes(1))
  })

  it('interrupts the preview of the previous file, but not when only the page changes', async () => {
    const w = mountApp(PreviewPane)
    const q = useQueueStore()
    q.items = [queueItem({ id: 'a' }), queueItem({ id: 'b' })]
    q.select('a')
    await vi.waitFor(() => expect(w.text()).toContain('Página 1 de 3'))
    // Como o `fetch`: só termina quando o pedido é interrompido.
    const signals: AbortSignal[] = []
    previewPage.mockImplementation((_, signal: AbortSignal) => new Promise((_resolve, reject) => {
      signals.push(signal)
      signal.addEventListener('abort', () => reject({ code: 'offline', message: '' }))
    }))
    const next = w.get('[aria-label="Próxima página"]')
    await next.trigger('click')
    await vi.waitFor(() => expect(signals).toHaveLength(1))
    await next.trigger('click')
    await new Promise((r) => setTimeout(r, 20))
    expect(signals[0]!.aborted).toBe(false)

    q.select('b')
    await vi.waitFor(() => expect(signals).toHaveLength(2))
    expect(signals[0]!.aborted).toBe(true)
    expect(w.find('[role=alert]').exists()).toBe(false)
    w.unmount()
    expect(signals[1]!.aborted).toBe(true)
  })

  it('still allows changing pages after one page fails', async () => {
    const w = mountApp(PreviewPane)
    const q = useQueueStore()
    q.items = [queueItem()]
    q.select('item-1')
    await vi.waitFor(() => expect(w.text()).toContain('Página 1 de 3'))
    previewPage.mockRejectedValueOnce({ code: 'pdf_failed', message: 'detalhe' })
    await w.get('[aria-label="Próxima página"]').trigger('click')
    await vi.waitFor(() => expect(w.find('[role=alert]').exists()).toBe(true))
    await w.get('[aria-label="Próxima página"]').trigger('click')
    await vi.waitFor(() => expect(w.findAll('img')).toHaveLength(2))
    expect(w.text()).toContain('Página 3 de 3')
  })

  it('keeps both frames in the shape of the device while zooming', async () => {
    const w = mountApp(PreviewPane)
    const q = useQueueStore()
    q.items = [queueItem()]
    q.select('item-1')
    await vi.waitFor(() => expect(w.findAll('.preview-frame')).toHaveLength(2))
    await w.get('[aria-label="Ampliar"]').trigger('click')
    expect(w.get('img').attributes('style')).toContain('height: 150%')
    for (const f of w.findAll('.preview-frame')) expect(f.attributes('style')).toBe('--w: 480; --h: 800;')
  })

  it('shows the backend error', async () => {
    previewPage.mockRejectedValue({ code: 'pdf_failed', message: 'detalhe' })
    const w = mountApp(PreviewPane)
    const q = useQueueStore()
    q.items = [queueItem()]
    q.select('item-1')
    await vi.waitFor(() => expect(w.get('[role=alert]').text()).toContain('detalhe'))
  })
})

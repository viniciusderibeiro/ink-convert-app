import { describe, expect, it } from 'vitest'
import type { AppInfo } from '../types/api'
import { mountApp } from '../test/helpers'
import TechnologyList from './TechnologyList.vue'

const info: AppInfo = { version: '1', pdfium: true, ocr: true, retentionHours: 24, formats: [] }

describe('TechnologyList', () => {
  it('credits each technology with its licence and official site', () => {
    const w = mountApp(TechnologyList, { info })
    for (const name of ['PDFium', 'Tesseract', 'Typst', 'EPUBCheck']) expect(w.text()).toContain(name)
    expect(w.findAll('a').every((a) => a.attributes('href')!.startsWith('https://') && a.attributes('rel') === 'noopener noreferrer')).toBe(true)
    expect(w.find('[role=status]').exists()).toBe(false)
  })

  it('offers the download of what is missing without blocking the rest', () => {
    const w = mountApp(TechnologyList, { info: { ...info, ocr: false } })
    const notice = w.findAll('[role=status]')
    expect(notice).toHaveLength(1)
    expect(w.text()).not.toContain('não precisa instalar nada')
    expect(notice[0]!.text()).toContain('As outras conversões funcionam normalmente')
    expect(notice[0]!.get('a').text()).toBe('Baixar o Tesseract')
  })
})

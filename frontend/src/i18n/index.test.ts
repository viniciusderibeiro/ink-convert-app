import { afterEach, describe, expect, it } from 'vitest'
import { formatBytes } from '../utils/formatBytes'
import { describeError, errorMessage, i18n, setLocale, warningText } from './index'
import { LOCALES, type MessageSchema } from './locales'
import ptBR from './locales/pt-BR'

describe('messages', () => {
  it('translates known codes and falls back to the internal error', () => {
    expect(errorMessage('wrong_password')).toBe('Senha incorreta.')
    expect(errorMessage('codigo_novo')).toBe('Erro interno.')
  })

  it('translates warnings by code, with the count, and shows unknown ones as received', () => {
    expect(warningText({ code: 'ocr_used', message: '', count: 1 })).toContain('1 página passou')
    expect(warningText({ code: 'ocr_used', message: '', count: 3 })).toContain('3 páginas passaram')
    expect(warningText({ code: 'novo', message: 'Texto do servidor' })).toBe('Texto do servidor')
  })
})

describe('another language', () => {
  afterEach(async () => {
    delete LOCALES.ru
    await setLocale('pt-BR')
  })

  it('changes texts, plurals, numbers and the page language without touching the components', async () => {
    const ru: MessageSchema = {
      ...ptBR,
      common: { ...ptBR.common, pages: '{n} страница | {n} страницы | {n} страниц' },
      errors: { ...ptBR.errors, corrupt: 'Файл повреждён.' },
    }
    LOCALES.ru = { name: 'Русский', load: async () => ru }
    await setLocale('ru')
    expect([1, 3, 5].map((n) => i18n.global.t('common.pages', n))).toEqual(['1 страница', '3 страницы', '5 страниц'])
    expect(document.documentElement.lang).toBe('ru')
    expect(formatBytes(1536)).toBe('1,5 KB')
    // O detalhe do servidor vem em português; o da interface, não.
    expect(describeError({ code: 'corrupt', message: 'página 3 fora do arquivo' })).toBe('Файл повреждён.')
    expect(describeError({ code: 'corrupt', message: 'a.pdf', local: true })).toBe('Файл повреждён. a.pdf')
  })

  it('uses the default for a language this version does not have', async () => {
    await setLocale('xx')
    expect(document.documentElement.lang).toBe('pt-BR')
    await setLocale('constructor')
    expect(errorMessage('wrong_password')).toBe('Senha incorreta.')
  })
})

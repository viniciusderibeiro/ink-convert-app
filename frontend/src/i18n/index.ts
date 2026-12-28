import { createI18n } from 'vue-i18n'
import { toCommandError, type CommandError, type Warning } from '../types/api'
import { DEFAULT_LOCALE, LOCALES, type MessageSchema } from './locales'
import ptBR from './locales/pt-BR'
import { pluralIndex } from './plural'

const pluralRules: Record<string, ReturnType<typeof pluralIndex>> = {}

export const i18n = createI18n<[MessageSchema], 'pt-BR'>({
  legacy: false,
  locale: DEFAULT_LOCALE,
  fallbackLocale: DEFAULT_LOCALE,
  messages: { 'pt-BR': ptBR },
  pluralRules,
})

// O tipo do vue-i18n só conhece os idiomas e as chaves da criação.
const global = i18n.global as unknown as {
  t: (key: string, params?: Record<string, unknown> | number) => string
  te: (key: string) => boolean
  locale: { value: string }
  availableLocales: string[]
  setLocaleMessage: (locale: string, messages: MessageSchema) => void
}

/** Idioma em uso, também para datas e números. */
export const currentLocale = () => global.locale.value

/** Troca o idioma da interface. Um código que não existe nesta versão usa o padrão. */
export async function setLocale(code: string) {
  const name = Object.hasOwn(LOCALES, code) ? code : DEFAULT_LOCALE
  if (!global.availableLocales.includes(name)) {
    const messages = await LOCALES[name]!.load()
    pluralRules[name] = pluralIndex(name)
    global.setLocaleMessage(name, messages)
  }
  global.locale.value = name
  document.documentElement.lang = name
}

/** Mensagem traduzida para um código de erro do servidor. */
export function errorMessage(code: string): string {
  const key = `errors.${code}`
  return global.t(global.te(key) ? key : 'errors.internal')
}

/** Detalhe técnico. O servidor escreve em português: em outro idioma, fica só a mensagem traduzida. */
export function errorDetail(e: CommandError): string {
  return e.local || currentLocale() === DEFAULT_LOCALE ? e.message : ''
}

/** Mensagem traduzida seguida do detalhe técnico, quando houver. */
export function describeError(e: unknown): string {
  const error = toCommandError(e)
  return `${errorMessage(error.code)} ${errorDetail(error)}`.trim()
}

/** Aviso da conversão no idioma da interface. */
export function warningText(w: Warning): string {
  const key = `warnings.${w.code}`
  return global.te(key) ? global.t(key, w.count ?? 1) : w.message
}

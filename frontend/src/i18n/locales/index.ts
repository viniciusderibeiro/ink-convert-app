// Idiomas da interface. Para incluir um: crie `<código>.ts` nesta pasta e registre-o aqui
// (passo a passo em docs/idiomas.md).
import ptBR from './pt-BR'

/** Todas as chaves são obrigatórias: um texto esquecido em outro idioma é um erro de tipos. */
export type MessageSchema = typeof ptBR

export interface Locale {
  /** Nome no próprio idioma, para quem o procura na lista. */
  name: string
  /** Baixado só por quem o escolhe. */
  load: () => Promise<MessageSchema>
}

export const DEFAULT_LOCALE = 'pt-BR'

export const LOCALES: Record<string, Locale> = {
  [DEFAULT_LOCALE]: { name: 'Português (Brasil)', load: async () => ptBR },
}

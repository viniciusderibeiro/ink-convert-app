// Atalhos de teclado: as funções, as combinações padrão e as que os navegadores já usam.

export type ShortcutAction =
  | 'palette'
  | 'addFiles'
  | 'convertAll'
  | 'cancelAll'
  | 'clearFinished'
  | 'downloadAll'
  | 'goConvert'
  | 'goHistory'
  | 'goSettings'
  | 'toggleTheme'

/** Fora a paleta, nenhuma é usada por Chrome, Edge ou Firefox (há um teste para isso). */
export const DEFAULT_SHORTCUTS: Record<ShortcutAction, string> = {
  palette: 'Ctrl+I',
  addFiles: 'Alt+Shift+O',
  convertAll: 'Ctrl+Enter',
  cancelAll: 'Alt+Shift+K',
  clearFinished: 'Alt+Shift+L',
  downloadAll: 'Alt+Shift+D',
  goConvert: 'Alt+Shift+1',
  goHistory: 'Alt+Shift+2',
  goSettings: 'Alt+Shift+3',
  toggleTheme: 'Alt+Shift+M',
}

export const SHORTCUT_ACTIONS = Object.keys(DEFAULT_SHORTCUTS) as ShortcutAction[]

const MODIFIERS = ['Control', 'Alt', 'Shift', 'Meta', 'AltGraph', 'CapsLock', 'Dead', 'Unidentified', 'Process']

function keyName(e: KeyboardEvent): string | null {
  // Pelo código físico: Shift e Alt mudam o caractere dos números e, no Mac, o das letras.
  const digit = /^(?:Digit|Numpad)(\d)$/.exec(e.code)?.[1]
  if (digit) return digit
  if (/^[a-z]$/i.test(e.key)) return e.key.toUpperCase()
  // Teclado russo, grego…: vale a letra latina da mesma tecla.
  const letter = /^Key([A-Z])$/.exec(e.code)?.[1]
  if (letter) return letter
  if (MODIFIERS.includes(e.key) || !e.key.trim()) return null
  return e.key.length === 1 ? e.key.toUpperCase() : e.key
}

/** Combinação pressionada ("Ctrl+Shift+K"), ou `null` se só houver modificadores. O ⌘ do Mac vale como Ctrl. */
export function comboOf(e: KeyboardEvent): string | null {
  // AltGr escreve caracteres (@, €) e, no Windows, chega como Ctrl+Alt.
  if (e.getModifierState?.('AltGraph')) return null
  const key = keyName(e)
  if (!key) return null
  return [(e.ctrlKey || e.metaKey) && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', key].filter(Boolean).join('+')
}

/** Sem Ctrl, Alt ou uma tecla de função, o atalho dispararia ao digitar. */
export const isSafeCombo = (combo: string) => /^(Ctrl|Alt)\+/.test(combo) || /(^|\+)F\d{1,2}$/.test(combo)

const isMac = () => /Mac|iPhone|iPad/.test(navigator.userAgent)

/** Texto mostrado, com os símbolos do Mac quando for o caso. */
export function comboLabel(combo: string): string {
  if (!isMac()) return combo
  return combo.replace('Ctrl', '⌘').replace('Alt', '⌥').replace('Shift', '⇧').replaceAll('+', ' ')
}

export type Browser = 'chrome' | 'edge' | 'firefox'
export const BROWSER_NAMES: Record<Browser, string> = { chrome: 'Chrome', edge: 'Edge', firefox: 'Firefox' }

/** `null` em outros navegadores: valem os atalhos de todos. */
export function currentBrowser(agent = navigator.userAgent): Browser | null {
  if (/Edg\//.test(agent)) return 'edge'
  if (/Firefox\//.test(agent)) return 'firefox'
  if (/Chrome\//.test(agent) && !/OPR\/|Vivaldi/.test(agent)) return 'chrome'
  return null
}

/** O que o navegador faz com a combinação (chaves de `shortcuts.uses`). */
export type BrowserUse =
  | 'addressBar' | 'bookmarks' | 'clipboard' | 'closeTab' | 'devTools' | 'downloads' | 'edit' | 'feedback' | 'find'
  | 'fullscreen' | 'history' | 'menu' | 'mute' | 'navigate' | 'newTab' | 'newWindow' | 'openFile' | 'pageInfo'
  | 'print' | 'privateWindow' | 'profile' | 'readAloud' | 'reload' | 'save' | 'screenshot' | 'sidebar' | 'source'
  | 'splitView' | 'switchTab' | 'toolbar' | 'zoom'

const ALL: Browser[] = ['chrome', 'edge', 'firefox']
const CHROMIUM: Browser[] = ['chrome', 'edge']
const digits = (prefix: string) => '123456789'.split('').map((n) => `${prefix}+${n}`)

// Fontes: ajuda do Chrome e do Edge e código do Firefox (docs/projeto/decisoes.md, D-A20).
const TABLE: [BrowserUse, string[], Browser[]][] = [
  ['newTab', ['Ctrl+T', 'Ctrl+Shift+T'], ALL],
  ['newWindow', ['Ctrl+N'], ALL],
  ['privateWindow', ['Ctrl+Shift+N'], CHROMIUM],
  ['privateWindow', ['Ctrl+Shift+P'], ['firefox']],
  ['closeTab', ['Ctrl+W', 'Ctrl+Shift+W', 'Ctrl+F4', 'Alt+F4'], ALL],
  ['closeTab', ['Ctrl+Shift+Q', 'Ctrl+Q'], ['firefox']],
  ['switchTab', ['Ctrl+Tab', 'Ctrl+Shift+Tab', 'Ctrl+PageUp', 'Ctrl+PageDown', ...digits('Ctrl')], ALL],
  ['switchTab', digits('Alt'), ['chrome', 'firefox']],
  ['switchTab', ['Ctrl+Shift+A'], ['chrome']],
  ['navigate', ['Alt+ArrowLeft', 'Alt+ArrowRight', 'Alt+Home', 'F6', 'Ctrl+F6'], ALL],
  ['navigate', ['Ctrl+[', 'Ctrl+]'], ['firefox']],
  ['reload', ['F5', 'Ctrl+F5', 'Shift+F5', 'Ctrl+R', 'Ctrl+Shift+R'], ALL],
  ['fullscreen', ['F11'], ALL],
  ['addressBar', ['Ctrl+L', 'Alt+D', 'Ctrl+K', 'Ctrl+E'], ALL],
  ['find', ['Ctrl+F', 'Ctrl+G', 'Ctrl+Shift+G', 'F3', 'Shift+F3'], ALL],
  ['print', ['Ctrl+P'], ALL],
  ['print', ['Ctrl+Shift+P'], CHROMIUM],
  ['save', ['Ctrl+S'], ALL],
  ['openFile', ['Ctrl+O'], ALL],
  ['source', ['Ctrl+U'], ALL],
  ['pageInfo', ['Ctrl+I'], ['firefox']],
  ['devTools', ['F12', 'Ctrl+Shift+I', 'Ctrl+Shift+J', 'Ctrl+Shift+C'], ALL],
  ['devTools', ['Ctrl+Shift+K', 'Ctrl+Shift+E', 'Ctrl+Shift+M'], ['firefox']],
  ['history', ['Ctrl+H', 'Ctrl+Shift+Delete'], ALL],
  ['history', ['Ctrl+Shift+H'], ['firefox']],
  ['downloads', ['Ctrl+J'], ALL],
  ['downloads', ['Ctrl+Shift+Y'], ['firefox']],
  ['bookmarks', ['Ctrl+D', 'Ctrl+Shift+D', 'Ctrl+Shift+B', 'Ctrl+Shift+O'], ALL],
  ['bookmarks', ['Ctrl+B'], ['firefox']],
  ['bookmarks', ['Alt+Shift+B', 'Ctrl+Shift+Y'], ['edge']],
  ['zoom', ['Ctrl++', 'Ctrl+=', 'Ctrl+-', 'Ctrl+0', 'Ctrl+Shift++'], ALL],
  ['menu', ['Alt+F', 'Alt+E', 'F10'], ALL],
  ['toolbar', ['Alt+Shift+T', 'Alt+Shift+A'], CHROMIUM],
  ['splitView', ['Alt+Shift+N'], ['chrome']],
  ['feedback', ['Alt+Shift+I'], CHROMIUM],
  ['profile', ['Ctrl+Shift+M'], CHROMIUM],
  ['mute', ['Ctrl+M'], ['edge', 'firefox']],
  ['readAloud', ['Ctrl+Shift+U'], ['edge']],
  ['sidebar', ['Ctrl+Shift+E'], ['edge']],
  ['screenshot', ['Ctrl+Shift+S'], ['edge', 'firefox']],
  ['clipboard', ['Ctrl+C', 'Ctrl+V', 'Ctrl+X', 'Ctrl+Shift+V'], ALL],
  ['edit', ['Ctrl+A', 'Ctrl+Z', 'Ctrl+Shift+Z', 'Ctrl+Y', 'Ctrl+Backspace', 'Ctrl+ArrowLeft', 'Ctrl+ArrowRight'], ALL],
]

/** Combinações que o navegador atende antes da página: ela nunca as recebe. */
const RESERVED = ['Ctrl+T', 'Ctrl+Shift+T', 'Ctrl+N', 'Ctrl+Shift+N', 'Ctrl+W', 'Ctrl+Shift+W', 'Ctrl+Tab', 'Ctrl+Shift+Tab', 'Alt+F4', 'Ctrl+F4']

export interface BrowserConflict {
  browser: Browser
  use: BrowserUse
  reserved: boolean
}

/** Uso da combinação no navegador atual ou, se ele for outro, no primeiro que a tiver. */
export function browserConflict(combo: string, browser: Browser | null = currentBrowser()): BrowserConflict | null {
  for (const [use, combos, browsers] of TABLE) {
    const match = browser ? browsers.find((b) => b === browser) : browsers[0]
    if (match && combos.includes(combo)) return { browser: match, use, reserved: RESERVED.includes(combo) }
  }
  return null
}

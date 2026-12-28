import { useSettingsStore } from '../stores/settings'
import { comboLabel, DEFAULT_SHORTCUTS, SHORTCUT_ACTIONS, type ShortcutAction } from '../utils/shortcuts'

/** Atalhos em vigor: os padrões com as mudanças da pessoa, gravadas nas preferências. */
export function useShortcuts() {
  const store = useSettingsStore()
  const changed = () => store.settings.shortcuts

  /** Combinação da função; vazia se a pessoa a retirou. */
  const comboFor = (action: ShortcutAction) => changed()[action] ?? DEFAULT_SHORTCUTS[action]
  const label = (action: ShortcutAction) => comboLabel(comboFor(action))
  /** Texto de um botão com o atalho, quando houver um. */
  const withShortcut = (text: string, action: ShortcutAction) => (label(action) ? `${text} (${label(action)})` : text)
  const actionFor = (combo: string | null) => (combo ? SHORTCUT_ACTIONS.find((a) => comboFor(a) === combo) : undefined)

  /** Muda ou, com `''`, retira um atalho. Só o que difere do padrão é gravado. */
  function assign(action: ShortcutAction, combo: string) {
    const next = { ...changed(), [action]: combo }
    if (combo === DEFAULT_SHORTCUTS[action]) delete next[action]
    store.settings.shortcuts = next
    store.scheduleSave(0)
  }

  function restoreAll() {
    store.settings.shortcuts = {}
    store.scheduleSave(0)
  }

  return { comboFor, label, withShortcut, actionFor, assign, restoreAll }
}

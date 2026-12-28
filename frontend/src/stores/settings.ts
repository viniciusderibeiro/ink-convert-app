import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { api } from '../services/apiClient'
import { optionsForDevice, recommendedOptions } from '../utils/deviceOptions'
import { plain, sameJson } from '../utils/json'
import type {
  AppInfo,
  ConvertOptions,
  DeviceProfile,
  Format,
  Preset,
  Settings,
  Theme,
} from '../types/api'
import { TARGET_FORMATS } from '../types/api'
import { describeError, setLocale } from '../i18n'
import { DEFAULT_LOCALE } from '../i18n/locales'

export function defaultOptions(): ConvertOptions {
  return {
    target: 'xtch',
    image: {
      orientation: 'portrait',
      cropMargins: true,
      split: 'none',
      enhance: true,
      sharpen: 0.5,
      contrast: 0,
      dither: true,
      ditherAlgorithm: 'atkinson',
      ditherStrength: 1,
      threshold: 128,
    },
    depth: 'gray4',
    text: {
      font: 'serif',
      fontSize: 9,
      marginMm: 3,
      lineHeight: 1.3,
      align: 'original',
      hyphenate: true,
    },
    pdfLayout: 'reflow',
    ocr: { enabled: true, languages: 'por+eng' },
    includeChapters: true,
  }
}

export function defaultSettings(): Settings {
  return {
    schemaVersion: 4,
    theme: 'light',
    historyLimit: 200,
    profileId: 'xteink-x4-classic',
    options: defaultOptions(),
    limits: {
      maxFileBytes: 500 * 1024 * 1024,
      maxPages: 5000,
      maxRenderDimension: 8000,
      maxImagePixels: 64_000_000,
      maxSeconds: 3600,
      maxUnpackedBytes: 1024 * 1024 * 1024,
      maxArchiveEntries: 20000,
      maxCompressionRatio: 200,
    },
    locale: DEFAULT_LOCALE,
    shortcuts: {},
  }
}

/** Formatos de saída de um dispositivo, na ordem do perfil. */
function targetsOf(profile: DeviceProfile) {
  return profile.formats.filter((f) => TARGET_FORMATS.includes(f))
}

/** Aplica o tema no elemento raiz; "system" segue a preferência do sistema operacional. */
export function applyTheme(theme: Theme, root: HTMLElement = document.documentElement) {
  const dark =
    theme === 'dark' ||
    (theme === 'system' && window.matchMedia?.('(prefers-color-scheme: dark)').matches)
  root.dataset.theme = dark ? 'dark' : 'light'
}

export const useSettingsStore = defineStore('settings', () => {
  const settings = ref<Settings>(defaultSettings())
  const profiles = ref<DeviceProfile[]>([])
  const presets = ref<Preset[]>([])
  const info = ref<AppInfo | null>(null)
  const loaded = ref(false)
  const loadError = ref<string | null>(null)

  const profile = computed<DeviceProfile | null>(
    () =>
      profiles.value.find((p) => p.id === settings.value.profileId) ?? profiles.value[0] ?? null,
  )
  const options = computed(() => settings.value.options)

  const allowedFormats = computed<Format[]>(() => (profile.value ? targetsOf(profile.value) : []))

  async function load() {
    try {
      const [s, p, pr] = await Promise.all([
        api.getSettings(),
        api.listProfiles(),
        api.listPresets(),
      ])
      settings.value = s
      await setLocale(s.locale)
      profiles.value = p.profiles
      presets.value = pr
      // Preferências antigas podem trazer um formato que saiu da lista.
      setProfile(s.profileId)
      loadError.value = null
    } catch (e) {
      loadError.value = describeError(e)
    } finally {
      loaded.value = true
      applyTheme(settings.value.theme)
    }
    api
      .appInfo()
      .then((i) => (info.value = i))
      .catch(() => {})
  }

  let timer: ReturnType<typeof setTimeout> | undefined
  /** Grava as preferências com atraso, agrupando mudanças rápidas (sliders). */
  function scheduleSave(delay = 400) {
    clearTimeout(timer)
    timer = setTimeout(save, delay)
  }

  // Uma gravação por vez: em paralelo, a mais antiga poderia chegar por último e valer.
  let writing: Promise<boolean> = Promise.resolve(true)
  /** Grava as preferências; devolve `false` (e preenche `loadError`) em caso de falha. */
  function save(): Promise<boolean> {
    clearTimeout(timer)
    writing = writing.then(write)
    return writing
  }

  async function write(): Promise<boolean> {
    const sent = JSON.stringify(settings.value)
    try {
      const saved = await api.saveSettings(plain(settings.value))
      // Só troca o objeto se o backend corrigiu algum valor e nada mudou durante a gravação: trocar
      // sempre dispararia os observadores abaixo e as preferências seriam salvas em laço.
      const unchanged = JSON.stringify(settings.value) === sent
      if (unchanged && !sameJson(saved, settings.value)) settings.value = saved
      loadError.value = null
      return true
    } catch (e) {
      loadError.value = describeError(e)
      return false
    }
  }

  function setTheme(theme: Theme) {
    settings.value.theme = theme
    applyTheme(theme)
    scheduleSave(0)
  }

  async function chooseLocale(code: string) {
    try {
      await setLocale(code)
      settings.value.locale = code
      scheduleSave(0)
    } catch (e) {
      // O idioma é baixado do servidor; sem ele, o atual continua.
      loadError.value = describeError(e)
    }
  }

  function setTarget(format: Format) {
    settings.value.options.target = format
  }

  function setProfile(id: string) {
    settings.value.profileId = id
    const p = profiles.value.find((x) => x.id === id)
    if (p && !targetsOf(p).includes(settings.value.options.target)) {
      settings.value.options.target = p.defaultFormat
    }
  }

  /** Escolha feita pela pessoa: o aparelho novo traz as opções que recomenda. */
  function chooseProfile(id: string) {
    const next = profiles.value.find((p) => p.id === id)
    settings.value.options = optionsForDevice(settings.value.options, defaultOptions(), profile.value, next)
    setProfile(id)
  }

  /** Volta tudo o que está no painel de opções ao recomendado. Os presets salvos continuam. */
  function resetOptions() {
    setProfile(defaultSettings().profileId)
    settings.value.options = recommendedOptions(defaultOptions(), profile.value)
    // O formato padrão do aplicativo pode não existir neste aparelho.
    setProfile(settings.value.profileId)
  }

  async function savePreset(name: string) {
    presets.value = await api.savePreset({
      id: '',
      name,
      profileId: settings.value.profileId,
      options: plain(settings.value.options),
    })
  }

  function applyPreset(preset: Preset) {
    settings.value.options = plain(preset.options)
    setProfile(preset.profileId)
  }

  async function deletePreset(id: string) {
    presets.value = await api.deletePreset(id)
  }

  // Mudanças de opções feitas pela interface são persistidas automaticamente.
  watch(
    () => [settings.value.options, settings.value.profileId],
    () => loaded.value && scheduleSave(),
    { deep: true },
  )

  if (typeof window !== 'undefined' && window.matchMedia) {
    window
      .matchMedia('(prefers-color-scheme: dark)')
      .addEventListener?.('change', () => applyTheme(settings.value.theme))
  }

  return {
    settings,
    profiles,
    presets,
    info,
    loaded,
    loadError,
    profile,
    options,
    allowedFormats,
    load,
    save,
    scheduleSave,
    setTheme,
    chooseLocale,
    setTarget,
    setProfile,
    chooseProfile,
    resetOptions,
    savePreset,
    applyPreset,
    deletePreset,
  }
})

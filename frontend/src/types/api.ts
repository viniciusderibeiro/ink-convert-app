// Tipos espelhando a serialização (camelCase) do servidor Rust.

export type Format = 'pdf' | 'xtc' | 'xtch' | 'epub' | 'txt' | 'bmp'
export const ALL_FORMATS: Format[] = ['pdf', 'xtc', 'xtch', 'epub', 'txt', 'bmp']
/** Formatos de saída oferecidos. O BMP só é aceito como entrada. */
export const TARGET_FORMATS: Format[] = ['pdf', 'xtc', 'xtch', 'epub', 'txt']
export const PAGED_FORMATS: Format[] = ['pdf', 'xtc', 'xtch', 'bmp']

export type Orientation = 'portrait' | 'landscape' | 'auto'
export type Split = 'none' | 'two' | 'three'
export type DitherAlgorithm = 'atkinson' | 'floydSteinberg'
export type Depth = 'mono' | 'gray4' | 'gray8'
export type FontFamily = 'serif' | 'sansSerif' | 'monospace'
export type TextAlign = 'original' | 'justify' | 'left'
export type PdfLayout = 'reflow' | 'page'
export type Theme = 'dark' | 'light' | 'system'

export interface ImageOptions {
  orientation: Orientation
  cropMargins: boolean
  split: Split
  enhance: boolean
  sharpen: number
  contrast: number
  dither: boolean
  ditherAlgorithm: DitherAlgorithm
  ditherStrength: number
  threshold: number
}

export interface TextOptions {
  font: FontFamily
  fontSize: number
  marginMm: number
  lineHeight: number
  align: TextAlign
  hyphenate: boolean
}

export interface OcrOptions {
  enabled: boolean
  languages: string
}

export interface ConvertOptions {
  target: Format
  image: ImageOptions
  depth: Depth
  text: TextOptions
  pdfLayout: PdfLayout
  ocr: OcrOptions
  includeChapters: boolean
}

export type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] }

export interface DeviceProfile {
  id: string
  name: string
  width: number
  height: number
  ppi: number
  formats: Format[]
  defaultFormat: Format
  /** Extensão exigida pelo aparelho, quando não é a comum do formato. */
  extensions?: Partial<Record<Format, string>>
  /** Opções recomendadas, só as que diferem do padrão. */
  options?: DeepPartial<ConvertOptions>
  confirmed: boolean
  notes?: string
}

export interface ProfileFile {
  version: number
  profiles: DeviceProfile[]
}

export interface Limits {
  maxFileBytes: number
  maxPages: number
  maxRenderDimension: number
  maxImagePixels: number
  maxSeconds: number
  maxUnpackedBytes: number
  maxArchiveEntries: number
  maxCompressionRatio: number
}

export interface Settings {
  schemaVersion: number
  theme: Theme
  historyLimit: number
  profileId: string
  options: ConvertOptions
  limits: Limits
  locale: string
  /** Atalhos mudados, por função; vazio: retirado. */
  shortcuts: Record<string, string>
}

export interface Preset {
  id: string
  name: string
  profileId: string
  options: ConvertOptions
}

/** Arquivo guardado no servidor. */
export interface RemoteFile {
  id: string
  name: string
}

export interface UploadedFile extends RemoteFile {
  size: number
}

export interface FileInfo {
  format: Format
  size: number
  pages: number | null
  title: string | null
  needsPassword: boolean
  hasText: boolean | null
}

export interface Warning {
  code: string
  message: string
  /** Quantidade citada no texto do aviso. */
  count?: number
}

export interface FileRef {
  name: string
  sha256: string
  bytes: number
}

export interface ConvertReport {
  sourceFormat: Format
  target: Format
  sources: FileRef[]
  outputs: FileRef[]
  pages: number
  warnings: Warning[]
  elapsedMs: number
}

export type Stage =
  | 'uploading'
  | 'validating'
  | 'reading'
  | 'layout'
  | 'ocr'
  | 'rendering'
  | 'writing'
  | 'finalizing'

export interface Progress {
  stage: Stage
  done: number
  total: number
}

export interface CommandError {
  code: string
  message: string
  /** Escrita pela interface, já no idioma dela. */
  local?: boolean
}

export interface PreviewResult {
  page: number
  pageCount: number
  original: string
  simulated: string
  width: number
  height: number
}

export type HistoryStatus = 'success' | 'error' | 'cancelled'

export interface HistoryEntry {
  id: string
  date: number
  sources: FileRef[]
  outputs: FileRef[]
  target: Format
  profileId: string
  status: HistoryStatus
  error: CommandError | null
  /** Os arquivos convertidos ainda estão no servidor. */
  available: boolean
  pages: number
  warnings: Warning[]
  elapsedMs: number
}

export interface AppInfo {
  version: string
  pdfium: boolean
  ocr: boolean
  /** Horas até o servidor apagar envios e resultados. */
  retentionHours: number
  formats: Format[]
}

export function isCommandError(e: unknown): e is CommandError {
  return typeof e === 'object' && e !== null && 'code' in e && 'message' in e
}

export function toCommandError(e: unknown): CommandError {
  if (isCommandError(e)) return e
  return { code: 'internal', message: e instanceof Error ? e.message : String(e) }
}

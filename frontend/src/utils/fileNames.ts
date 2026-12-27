import { ALL_FORMATS, type Format } from '../types/api'

/** Formato pela extensão (apenas para filtrar na interface; o backend valida o conteúdo). */
export function formatFromName(name: string): Format | null {
  const ext = name.includes('.') ? name.split('.').pop()!.toLowerCase() : ''
  return (ALL_FORMATS as string[]).includes(ext) ? (ext as Format) : null
}

/** Comparação natural ("2" antes de "10"), sem diferenciar maiúsculas. */
export function naturalCompare(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
}

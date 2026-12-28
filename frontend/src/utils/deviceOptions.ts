// Opções recomendadas por cada aparelho.
import type { ConvertOptions, DeviceProfile } from '../types/api'
import { plain } from './json'

type Tree = Record<string, unknown>

const isTree = (v: unknown): v is Tree => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Copia de `source` para `target` os campos que existem em `fields`. */
function copyFields(target: Tree, source: Tree, fields: Tree) {
  for (const [name, inner] of Object.entries(fields)) {
    const [to, from] = [target[name], source[name]]
    if (isTree(inner) && isTree(to) && isTree(from)) copyFields(to, from, inner)
    else target[name] = from
  }
}

/** As opções padrão com o que o aparelho recomenda. */
export function recommendedOptions(defaults: ConvertOptions, device: DeviceProfile | null | undefined): ConvertOptions {
  const out = plain(defaults)
  const fields = device?.options
  if (fields) copyFields(out as unknown as Tree, plain(fields) as Tree, fields as Tree)
  return out
}

/**
 * Troca de aparelho: muda só o que o antigo ou o novo recomendam; as demais escolhas da pessoa
 * continuam.
 */
export function optionsForDevice(
  current: ConvertOptions,
  defaults: ConvertOptions,
  from: DeviceProfile | null | undefined,
  to: DeviceProfile | null | undefined,
): ConvertOptions {
  const out = plain(current)
  const wanted = recommendedOptions(defaults, to)
  for (const device of [from, to]) {
    if (device?.options) copyFields(out as unknown as Tree, wanted as unknown as Tree, device.options as Tree)
  }
  return out
}

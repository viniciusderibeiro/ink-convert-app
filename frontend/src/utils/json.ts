/** Compara dois valores serializáveis, sem considerar a ordem das chaves. */
export function sameJson(a: unknown, b: unknown): boolean {
  const sorted = (_: string, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([x], [y]) => (x < y ? -1 : 1)))
      : v
  return JSON.stringify(a, sorted) === JSON.stringify(b, sorted)
}

/** Cópia simples (JSON) de um valor possivelmente reativo, para enviar ao backend. */
export function plain<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

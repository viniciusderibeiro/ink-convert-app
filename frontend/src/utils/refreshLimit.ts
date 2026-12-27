/** Intervalo mínimo entre duas piscadas. Acima de três por segundo, elas podem causar mal-estar ou
 * crises em pessoas fotossensíveis (WCAG 2.3.1). */
export const MIN_INTERVAL_MS = 600

let last = -Infinity

/** Diz se a tela pode piscar agora e, se puder, reserva a vez. Vale para a página inteira. */
export function claimRefresh(now = performance.now()): boolean {
  if (now - last < MIN_INTERVAL_MS) return false
  last = now
  return true
}

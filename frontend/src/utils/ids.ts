let counter = 0
export function uid(prefix = 'job'): string {
  counter += 1
  return `${prefix}-${Date.now().toString(36)}-${counter}`
}

/** UUID v4. `crypto.randomUUID` não existe em páginas http fora de localhost. */
export function uuid(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6]! & 0x0f) | 0x40
  bytes[8] = (bytes[8]! & 0x3f) | 0x80
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')
}

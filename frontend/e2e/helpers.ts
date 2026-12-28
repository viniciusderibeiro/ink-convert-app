import { readFile } from 'node:fs/promises'
import { expect, type Page } from '@playwright/test'

export interface TestFile { name: string; mimeType: string; buffer: Buffer }

export const file = (name: string, content: string | Buffer): TestFile => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(content as string) })

const PARAGRAPH = 'A biblioteca guardava histórias antigas, e o vento da madrugada atravessava lentamente os corredores silenciosos. '
/** Texto com capítulos; cada parágrafo ocupa algumas linhas da tela. */
export const bookText = (paragraphs = 12) =>
  Array.from({ length: paragraphs }, (_, i) => (i % 6 ? PARAGRAPH.repeat(3) : `Capítulo ${i / 6 + 1}`)).join('\n\n')

/** PDF mínimo com texto de verdade, em Helvetica. */
export function textPdf(pages = 3): Buffer {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${Array.from({ length: pages }, (_, i) => `${4 + i * 2} 0 R`).join(' ')}] /Count ${pages} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  for (let i = 0; i < pages; i++) {
    const lines = Array.from({ length: 12 }, () => '0 -22 Td (Texto de exemplo da biblioteca para testes do conversor.) Tj').join(' ')
    const content = `BT /F1 28 Tf 72 700 Td (Pagina ${i + 1}) Tj /F1 14 Tf ${lines} ET 0.6 g 72 100 200 200 re f`
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`,
      `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    )
  }
  let out = '%PDF-1.4\n'
  const offsets = objects.map((body, i) => {
    const at = out.length
    out += `${i + 1} 0 obj\n${body}\nendobj\n`
    return at
  })
  const xref = out.length
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(out, 'latin1')
}

/** Página "digitalizada": texto grande e um degradê, desenhados no navegador e gravados em BMP de 24 bits. */
export async function scannedBmp(page: Page, title = 'Biblioteca'): Promise<Buffer> {
  const [width, height] = [1000, 1400]
  const base64 = await page.evaluate(([w, h, text]) => {
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h })
    const g = canvas.getContext('2d')!
    g.fillStyle = '#f4ecd8'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#333333'
    g.font = '64px serif'
    g.fillText(text, 200, 260)
    g.font = '40px serif'
    for (let i = 0; i < 8; i++) g.fillText('Texto de exemplo para leitura', 200, 380 + i * 60)
    const fade = g.createLinearGradient(200, 0, 800, 0)
    fade.addColorStop(0, '#000')
    fade.addColorStop(1, '#fff')
    g.fillStyle = fade
    g.fillRect(200, 900, 600, 300)
    const { data } = g.getImageData(0, 0, w, h)
    const gray = new Uint8Array(w * h)
    for (let i = 0; i < gray.length; i++) gray[i] = data[i * 4 + 1]!
    let s = ''
    for (let i = 0; i < gray.length; i += 8192) s += String.fromCharCode(...gray.subarray(i, i + 8192))
    return btoa(s)
  }, [width, height, title] as [number, number, string])
  const gray = Buffer.from(base64, 'base64')
  const out = Buffer.alloc(54 + width * height * 3)
  out.write('BM')
  out.writeUInt32LE(out.length, 2)
  out.writeUInt32LE(54, 10)
  out.writeUInt32LE(40, 14)
  out.writeInt32LE(width, 18)
  out.writeInt32LE(height, 22)
  out.writeUInt16LE(1, 26)
  out.writeUInt16LE(24, 28)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) out.fill(gray[(height - 1 - y) * width + x]!, 54 + (y * width + x) * 3, 54 + (y * width + x) * 3 + 3)
  }
  return out
}

/** Abre o aplicativo com as preferências padrão. Violação da CSP ou exceção na página reprova o teste. */
export async function open(page: Page) {
  page.on('pageerror', (e) => { throw e })
  page.on('console', (m) => { if (/Content.Security.Policy/i.test(m.text())) throw new Error(m.text()) })
  await page.goto('/')
  await page.getByRole('button', { name: 'Redefinir parâmetros' }).click()
}

export const convertAll = (page: Page) => page.getByRole('button', { name: 'Converter tudo' })
export const row = (page: Page, name: string) => page.locator('[data-status]').filter({ has: page.getByText(name, { exact: true }) })

export async function add(page: Page, ...files: TestFile[]) {
  await page.locator('input[type=file]').setInputFiles(files)
}

export async function addReady(page: Page, ...files: TestFile[]) {
  await add(page, ...files)
  for (const f of files) await expect(row(page, f.name)).toHaveAttribute('data-status', 'ready')
}

export async function choose(page: Page, field: string, option: string) {
  await page.getByRole('combobox', { name: field }).click()
  await page.getByRole('option', { name: option, exact: true }).click()
}

export const chooseTarget = (page: Page, format: string) => choose(page, 'Formato de saída', format)

export async function download(page: Page, name: string): Promise<Buffer> {
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: `Baixar ${name}` }).first().click()])
  expect(d.suggestedFilename()).toBe(name)
  return readFile(await d.path())
}

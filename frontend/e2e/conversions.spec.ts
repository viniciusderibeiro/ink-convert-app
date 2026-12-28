// Todas as origens para todos os destinos, sempre pela interface. O arquivo baixado é conferido.
import { expect, test, type Page } from '@playwright/test'
import { add, addReady, bookText, chooseTarget, convertAll, download, file, open, row, scannedBmp, textPdf, type TestFile } from './helpers'

const TARGETS = ['XTC', 'XTCH', 'PDF', 'EPUB', 'TXT']
const SIGNATURE: Record<string, string> = { XTC: 'XTC\0', XTCH: 'XTCH', PDF: '%PDF', EPUB: 'PK\x03\x04' }

function check(target: string, bytes: Buffer) {
  if (target === 'TXT') expect(bytes.toString('utf8')).toMatch(/biblioteca|texto/i)
  else expect(bytes.subarray(0, 4).toString('latin1')).toBe(SIGNATURE[target])
}

/** Converte um arquivo e devolve o resultado, para servir de origem de outro teste. */
async function produce(page: Page, source: TestFile, target: string): Promise<Buffer> {
  await chooseTarget(page, target)
  await addReady(page, source)
  await convertAll(page).click()
  const bytes = await download(page, source.name.replace(/\.\w+$/, `.${target.toLowerCase()}`))
  await page.getByRole('button', { name: 'Limpar concluídos' }).click()
  return bytes
}

const SOURCES: Record<string, (page: Page) => Promise<Buffer>> = {
  'texto.txt': async () => Buffer.from(bookText()),
  'texto.pdf': async () => textPdf(),
  'digitalizada.bmp': (page) => scannedBmp(page),
  'livro.epub': (page) => produce(page, file('livro.txt', bookText()), 'EPUB'),
  'digitalizado.pdf': async (page) => produce(page, file('digitalizado.bmp', await scannedBmp(page)), 'PDF'),
  'leitor.xtc': async (page) => produce(page, file('leitor.bmp', await scannedBmp(page)), 'XTC'),
  'leitor.xtch': (page) => produce(page, file('leitor.txt', bookText()), 'XTCH'),
}

test.beforeEach(({ page }) => open(page))

for (const [name, make] of Object.entries(SOURCES)) {
  test(`${name}: converte para todos os formatos, um depois do outro`, async ({ page }) => {
    test.setTimeout(180_000)
    const stem = name.replace(/\.\w+$/, '')
    await addReady(page, file(name, await make(page)))
    for (const [i, target] of TARGETS.entries()) {
      await chooseTarget(page, target)
      // O primeiro sai por **Converter tudo**; os demais reaproveitam o arquivo já concluído.
      if (i === 0) await convertAll(page).click()
      else await page.getByRole('button', { name: `Converter para ${target}` }).click()
      await expect(row(page, name)).toHaveAttribute('data-status', /done|error/, { timeout: 60_000 })
      await expect(row(page, name), `${name} → ${target}`).toHaveAttribute('data-status', 'done')
      check(target, await download(page, `${stem}.${target.toLowerCase()}`))
    }
  })
}

test('o resultado de uma conversão serve de origem para a próxima', async ({ page }) => {
  test.setTimeout(180_000)
  let bytes: Buffer = Buffer.from(bookText())
  let from = 'txt'
  for (const target of ['EPUB', 'PDF', 'XTCH', 'XTC', 'PDF', 'TXT']) {
    bytes = await produce(page, file(`cadeia.${from}`, bytes), target)
    check(target, bytes)
    from = target.toLowerCase()
  }
})

test('conteúdo inválido em cada formato é recusado sem afetar os demais', async ({ page }) => {
  const bad = ['pdf', 'epub', 'xtc', 'xtch', 'bmp'].map((ext) => file(`falso.${ext}`, 'isto não é o que parece'))
  const cut = file('cortado.pdf', textPdf().subarray(0, 40))
  const empty = file('vazio.txt', '')
  await add(page, ...bad, cut, empty, file('bom.txt', bookText()))
  for (const f of [...bad, cut]) await expect(row(page, f.name)).toHaveAttribute('data-status', 'invalid')
  await expect(row(page, 'vazio.txt')).toHaveAttribute('data-status', /invalid|ready/)
  await expect(row(page, 'bom.txt')).toHaveAttribute('data-status', 'ready')
  await convertAll(page).click()
  await expect(row(page, 'bom.txt')).toHaveAttribute('data-status', 'done')
})

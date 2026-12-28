// Cada opção do painel muda a prévia e o arquivo gerado, e **Redefinir parâmetros** volta os dois ao inicial.
import { createHash } from 'node:crypto'
import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { addReady, bookText, choose, chooseTarget, convertAll, file, open, row, scannedBmp, textPdf } from './helpers'

interface Case { name: string; change: (page: Page) => Promise<void>; before?: (page: Page) => Promise<void>; preview?: boolean }

const slide = (label: string, value: number) => (page: Page) => page.getByLabel(label, { exact: true }).fill(String(value))
const pick = (name: string) => (page: Page) => page.getByRole('radio', { name, exact: true }).click()
const toggle = (name: string) => (page: Page) => page.getByRole('switch', { name }).click()
const target = (format: string) => (page: Page) => chooseTarget(page, format)

const SUITES: Record<string, { make: (page: Page) => Promise<Buffer>; cases: Case[] }> = {
  'opcoes.txt': {
    make: async () => Buffer.from(bookText()),
    cases: [
      { name: 'fonte sem serifa', change: pick('Sem serifa') },
      { name: 'fonte mono', change: pick('Mono') },
      { name: 'tamanho da fonte', change: slide('Tamanho (pt)', 14) },
      { name: 'margens', change: slide('Margens (mm)', 10) },
      { name: 'entrelinha', change: slide('Entrelinha', 1.8) },
      { name: 'alinhado à esquerda', change: pick('À esquerda') },
      { name: 'sem hifenização', change: toggle('Hifenizar') },
    ],
  },
  'opcoes.bmp': {
    make: (page) => scannedBmp(page),
    cases: [
      { name: 'sem recorte', change: toggle('Recortar margens') },
      { name: '2 faixas', change: pick('2 faixas') },
      { name: '3 faixas', change: pick('3 faixas') },
      { name: 'paisagem', change: pick('Paisagem') },
      { name: 'sem realce', change: toggle('Realçar texto') },
      { name: 'nitidez', change: slide('Nitidez', 0) },
      { name: 'contraste', change: slide('Contraste', 60) },
      { name: 'sem pontilhamento', change: toggle('Pontilhamento (dithering)') },
      { name: 'Floyd-Steinberg', change: pick('Floyd-Steinberg') },
      { name: 'intensidade', change: slide('Intensidade', 0.3) },
      { name: 'limiar', before: async (p) => { await target('XTC')(p); await toggle('Pontilhamento (dithering)')(p) }, change: slide('Limiar do preto', 64) },
      { name: 'PDF em 1 bit', before: target('PDF'), change: pick('2 (1 bit)') },
      { name: 'PDF em 256 tons', before: target('PDF'), change: pick('256 (8 bits)') },
    ],
  },
  'opcoes.pdf': {
    make: async () => textPdf(),
    cases: [
      { name: 'página inteira', change: pick('Página inteira') },
      // O sumário vem dos títulos do PDF; fica no arquivo, não na página.
      { name: 'sem sumário', change: toggle('Incluir sumário'), preview: false },
    ],
  },
}

const simulated = (page: Page) => page.getByAltText('Prévia no dispositivo').getAttribute('src')

/** Converte com as preferências que a interface gravou e devolve o hash do resultado, sem a data de criação. */
async function hash(request: APIRequestContext, name: string, bytes: Buffer) {
  const upload = await (await request.post(`/api/files?name=${name}`, { data: bytes })).json()
  const settings = await (await request.get('/api/settings')).json()
  const { profiles } = await (await request.get('/api/profiles')).json()
  const jobId = crypto.randomUUID()
  const response = await request.post('/api/jobs', {
    data: { jobId, inputs: [upload.id], profile: profiles[0], options: settings.options, password: null },
  })
  const last = JSON.parse((await response.text()).trim().split('\n').at(-1)!)
  expect(last.event).toBe('done')
  const output = await (await request.get(`/api/outputs/${jobId}/${encodeURIComponent(last.data.outputs[0].name)}`)).body()
  // Nos contêineres XTC e XTCH, a data fica nos metadados (cabeçalho de 56 bytes + 0xF0).
  if (output.subarray(0, 3).toString() === 'XTC') output.fill(0, 296, 300)
  return createHash('sha256').update(output).digest('hex')
}

const saved = async (request: APIRequestContext) => JSON.stringify((await (await request.get('/api/settings')).json()).options)

/** Faz a mudança e espera a gravação automática das preferências. */
async function apply(page: Page, change: (page: Page) => Promise<void>) {
  const before = await saved(page.request)
  await change(page)
  await expect.poll(() => saved(page.request)).not.toBe(before)
}

test.beforeEach(({ page }) => open(page))

for (const [name, { make, cases }] of Object.entries(SUITES)) {
  test(`${name}: todas as opções mudam o resultado`, async ({ page }) => {
    test.setTimeout(240_000)
    const bytes = await make(page)
    await addReady(page, file(name, bytes))
    await expect(page.getByAltText('Prévia no dispositivo')).toBeVisible()
    for (const c of cases) {
      await test.step(c.name, async () => {
        if (c.before) await apply(page, c.before)
        await expect(page.getByText('Atualizando…')).toHaveCount(0)
        await page.waitForTimeout(400)
        await expect(page.locator('.preview-area')).toHaveAttribute('aria-busy', 'false')
        const [image, original] = [await simulated(page), await hash(page.request, name, bytes)]
        await apply(page, c.change)
        if (c.preview !== false) await expect.poll(() => simulated(page), c.name).not.toBe(image)
        expect(await hash(page.request, name, bytes), c.name).not.toBe(original)
        await apply(page, (p) => p.getByRole('button', { name: 'Redefinir parâmetros' }).click())
        if (!c.before) {
          await expect.poll(() => simulated(page), c.name).toBe(image)
          expect(await hash(page.request, name, bytes), c.name).toBe(original)
        }
      })
    }
  })
}

test('sem OCR, uma página digitalizada não vira texto; com OCR, vira', async ({ page }) => {
  await chooseTarget(page, 'TXT')
  await addReady(page, file('ocr.bmp', await scannedBmp(page)))
  await page.getByRole('switch', { name: /OCR/ }).click()
  await convertAll(page).click()
  await expect(row(page, 'ocr.bmp')).toHaveAttribute('data-status', 'error')
  await page.getByRole('switch', { name: /OCR/ }).click()
  await page.getByRole('button', { name: 'Tentar de novo' }).click()
  await expect(row(page, 'ocr.bmp')).toHaveAttribute('data-status', 'done')
})

for (const height of [600, 1000]) {
  test(`o botão de redefinir fica no fim do painel, sem rolar (janela de ${height} px)`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height })
    const panel = (await page.getByRole('complementary', { name: 'Opções' }).boundingBox())!
    const button = (await page.getByRole('button', { name: 'Redefinir parâmetros' }).boundingBox())!
    expect(panel.y + panel.height - (button.y + button.height)).toBeLessThanOrEqual(20)
    expect(button.y + button.height).toBeLessThanOrEqual(height)
  })
}

test('redefinir volta tudo o que está no painel e mantém os presets', async ({ page }) => {
  const initial = await saved(page.request)
  const reset = page.getByRole('button', { name: 'Redefinir parâmetros' })
  await choose(page, 'Dispositivo', 'Xteink X4 Pro (480×800)')
  await chooseTarget(page, 'XTC')
  for (const change of [pick('Mono'), slide('Tamanho (pt)', 15), slide('Margens (mm)', 9), slide('Entrelinha', 2), pick('Justificado'), toggle('Hifenizar'), toggle('Incluir sumário'), slide('Contraste', 50)]) await change(page)
  await page.getByLabel('Nome do preset').fill('Tudo mudado')
  await page.getByRole('button', { name: 'Salvar como preset' }).click()
  await expect(page.getByRole('combobox', { name: 'Selecionar preset' })).toContainText('Tudo mudado')
  await page.getByLabel('Nome do preset').fill('Rascunho')

  await reset.click()
  await expect(page.getByRole('combobox', { name: 'Dispositivo' })).toContainText('X4 Classic')
  await expect(page.getByRole('combobox', { name: 'Formato de saída' })).toContainText('XTCH')
  await expect(page.getByRole('combobox', { name: 'Selecionar preset' })).toContainText('Nenhum')
  await expect(page.getByLabel('Nome do preset')).toHaveValue('')
  await expect(page.getByRole('radio', { name: 'Serifada' })).toBeChecked()
  await expect.poll(() => saved(page.request)).toBe(initial)

  // O preset salvo continua e ainda pode ser aplicado e excluído.
  await choose(page, 'Selecionar preset', 'Tudo mudado')
  await expect(page.getByLabel('Tamanho (pt)')).toHaveValue('15')
  await reset.click()
  await page.keyboard.press('Alt+Shift+Digit3')
  await page.getByRole('button', { name: 'Excluir Tudo mudado' }).click()
  await expect(page.getByText('Nenhum preset salvo.')).toBeVisible()
})

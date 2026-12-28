// O que uma pessoa pode fazer além de converter: fila, senha, cancelamento, prévia, histórico e preferências.
import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { add, addReady, bookText, chooseTarget, convertAll, download, file, open, row, scannedBmp, textPdf } from './helpers'

const PROTECTED = `${process.env.FIXTURES ?? '../backend/core/tests/fixtures'}/password-protected.pdf`

test.beforeEach(({ page }) => open(page))

test('PDF com senha: recusa a errada, aceita a certa e converte', async ({ page }) => {
  await add(page, file('senha.pdf', readFileSync(PROTECTED)))
  await expect(row(page, 'senha.pdf')).toHaveAttribute('data-status', 'needsPassword')
  await expect(convertAll(page)).toBeDisabled()
  await page.getByLabel('Senha do PDF').fill('errada')
  await page.getByRole('button', { name: 'Desbloquear' }).click()
  await expect(page.getByRole('alert')).toContainText('Senha incorreta')
  await page.getByLabel('Senha do PDF').fill('senha123')
  await page.getByRole('button', { name: 'Desbloquear' }).click()
  await expect(row(page, 'senha.pdf')).toHaveAttribute('data-status', 'ready')
  await chooseTarget(page, 'TXT')
  await convertAll(page).click()
  expect((await download(page, 'senha.txt')).toString()).toContain('protegido')
})

test('cancela uma conversão longa, tenta de novo e cancela a fila', async ({ page }) => {
  await addReady(page, file('longo.txt', bookText(6000)), file('espera.txt', bookText()))
  await convertAll(page).click()
  await expect(row(page, 'longo.txt')).toHaveAttribute('data-status', 'converting')
  await expect(row(page, 'espera.txt')).toHaveAttribute('data-status', 'queued')
  await expect(convertAll(page)).toBeDisabled()
  await page.getByRole('button', { name: 'Cancelar tudo' }).click()
  for (const name of ['longo.txt', 'espera.txt']) await expect(row(page, name)).toHaveAttribute('data-status', 'cancelled')
  await row(page, 'espera.txt').hover()
  await row(page, 'espera.txt').getByRole('button', { name: 'Tentar de novo' }).click()
  await expect(row(page, 'espera.txt')).toHaveAttribute('data-status', 'done')
})

test('fila: ignora repetidos e formatos estranhos, remove e limpa', async ({ page }) => {
  const one = file('um.txt', 'Um texto.')
  await addReady(page, one, file('dois.txt', 'Outro texto.'))
  await add(page, file('planilha.xlsx', 'x'))
  await expect(page.getByText('1 arquivo ignorado')).toBeVisible()
  await expect(page.locator('[data-status]')).toHaveCount(2)
  // Teclado: seta seleciona, Delete remove.
  await page.getByRole('listbox', { name: 'Fila' }).focus()
  await page.keyboard.press('ArrowDown')
  await expect(row(page, 'dois.txt')).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('Delete')
  await expect(page.locator('[data-status]')).toHaveCount(1)
  // Dois cliques seguidos não convertem duas vezes.
  await convertAll(page).dblclick()
  await expect(row(page, 'um.txt')).toHaveAttribute('data-status', 'done')
  await page.getByRole('button', { name: 'Limpar concluídos' }).click()
  await expect(page.getByText('Anexar os arquivos aqui')).toBeVisible()
})

test('BMPs combinados: ordem natural, reordenar e separar', async ({ page }) => {
  const bmp = await scannedBmp(page)
  await add(page, file('p10.bmp', bmp), file('p2.bmp', bmp), file('p1.bmp', bmp))
  await expect(row(page, 'p1.bmp +2')).toHaveAttribute('data-status', 'ready')
  const names = page.getByRole('listitem').locator('span.truncate')
  await expect(names).toHaveText(['p1.bmp', 'p2.bmp', 'p10.bmp'])
  await page.getByRole('button', { name: 'Mover para baixo' }).first().click()
  await expect(names).toHaveText(['p2.bmp', 'p1.bmp', 'p10.bmp'])
  await page.getByRole('button', { name: 'Separar BMPs' }).click()
  await expect(page.locator('[data-status=ready]')).toHaveCount(3)
})

test('prévia: páginas, página digitada, zoom e troca de arquivo', async ({ page }) => {
  await addReady(page, file('longo.txt', bookText(60)), file('curto.pdf', textPdf(1)))
  const status = page.getByText(/^Página \d+ de \d+$/)
  await expect(status).toHaveText(/^Página 1 de/)
  await page.getByRole('button', { name: 'Próxima página' }).click()
  await expect(status).toHaveText(/^Página 2 de/)
  await page.getByLabel('Ir para a página').fill('9999')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Próxima página' })).toBeDisabled()
  await page.getByLabel('Ir para a página').fill('-5')
  await page.keyboard.press('Enter')
  await expect(status).toHaveText(/^Página 1 de/)
  for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Ampliar' }).click()
  await expect(page.getByRole('button', { name: 'Ampliar' })).toBeDisabled()
  await row(page, 'curto.pdf').click()
  await expect(page.getByAltText('Prévia no dispositivo')).toBeVisible()
})

test('histórico: filtra, baixa de novo, confirma antes de apagar', async ({ page }) => {
  await addReady(page, file('historia.txt', bookText()))
  await convertAll(page).click()
  await expect(row(page, 'historia.txt')).toHaveAttribute('data-status', 'done')
  await page.keyboard.press('Alt+Shift+Digit2')
  await page.getByLabel('Filtrar por nome').fill('historia')
  await expect(page.getByRole('article').first()).toContainText('historia.txt')
  await download(page, 'historia.xtch')
  await page.getByLabel('Filtrar por nome').fill('não existe')
  await expect(page.getByRole('article')).toHaveCount(0)
  await page.getByLabel('Filtrar por nome').fill('')
  await page.getByRole('button', { name: 'Limpar histórico' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click()
  await expect(page.getByRole('article').first()).toBeVisible()
  await page.getByRole('button', { name: 'Limpar histórico' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Confirmar' }).click()
  await expect(page.getByText('Nenhuma conversão registrada')).toBeVisible()
})

test('apagar um número em Configurações não impede de gravar as opções', async ({ page }) => {
  await page.keyboard.press('Alt+Shift+Digit3')
  await page.getByLabel('Itens guardados').fill('')
  await page.getByLabel('Número máximo de páginas').fill('')
  await page.keyboard.press('Alt+Shift+Digit1')
  await page.getByLabel('Contraste', { exact: true }).fill('35')
  await expect.poll(async () => (await (await page.request.get('/api/settings')).json()).options.image.contrast).toBe(35)
  await addReady(page, file('depois.txt', 'Texto.'))
})

test('não há animação ao abrir nem ao trocar de tela', async ({ page }) => {
  await page.reload()
  for (const key of ['Alt+Shift+Digit2', 'Alt+Shift+Digit3', 'Alt+Shift+Digit1']) {
    await page.keyboard.press(key)
    expect(await page.evaluate(() => document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).length)).toBe(0)
  }
  await page.keyboard.press('Alt+Shift+Digit3')
  await expect(page.getByText(/e-ink/i)).toHaveCount(0)
})

test('API: pedidos malformados recebem erro claro, sem derrubar o servidor', async ({ request }) => {
  const { profiles } = await (await request.get('/api/profiles')).json()
  const { options } = await (await request.get('/api/settings')).json()
  const ghost = '00000000-0000-4000-8000-000000000000'
  const job = (data: object) => request.post('/api/jobs', { data: { jobId: crypto.randomUUID(), inputs: [ghost], profile: profiles[0], options, ...data } })
  const answers = {
    'arquivo inexistente': [await job({}), 404],
    'nenhum arquivo': [await job({ inputs: [] }), 422],
    'identificador inválido': [await job({ inputs: ['../../etc/passwd'] }), 422],
    'formato inexistente': [await job({ options: { ...options, target: 'docx' } }), 422],
    'caminho fora da pasta': [await request.get(`/api/outputs/${ghost}/..%2F..%2Fsettings.json`), 404],
    'JSON quebrado': [await request.post('/api/jobs', { headers: { 'content-type': 'application/json' }, data: Buffer.from('{') }), 400],
    'envio sem extensão': [await request.post('/api/files?name=arquivo', { data: 'x' }), 422],
    'preset sem nome': [await request.post('/api/presets', { data: { id: '', name: '  ', profileId: 'x', options } }), 422],
    'rota inexistente': [await request.get('/api/nada'), 404],
  } as const
  for (const [name, [response, status]] of Object.entries(answers)) expect(response.status(), name).toBe(status)
  expect((await request.get('/api/health')).status()).toBe(204)
})

test('mudar e retirar atalhos vale na hora e depois de recarregar', async ({ page, browserName }) => {
  await page.keyboard.press('Alt+Shift+Digit3')
  const change = (name: string) => page.getByRole('button', { name: `Mudar o atalho de ${name}:` })
  // O Firefox usa Ctrl+I; os demais navegadores, não.
  await expect(page.getByText('ver as informações da página')).toHaveCount(browserName === 'firefox' ? 1 : 0)
  await change('Ir para Histórico').click()
  await page.keyboard.press('Control+Alt+h')
  await expect(change('Ir para Histórico')).toHaveText('Ctrl+Alt+H')
  await page.getByRole('button', { name: 'Retirar o atalho de Ir para Conversão' }).click()
  await expect.poll(async () => (await (await page.request.get('/api/settings')).json()).shortcuts).toEqual({ goHistory: 'Ctrl+Alt+H', goConvert: '' })
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Fila' })).toBeVisible()
  await page.keyboard.press('Control+Alt+h')
  await expect(page.getByRole('heading', { name: 'Histórico' })).toBeVisible()
  await page.keyboard.press('Alt+Shift+Digit1')
  await expect(page.getByRole('heading', { name: 'Histórico' })).toBeVisible()
  await page.keyboard.press('Alt+Shift+Digit3')
  await page.getByRole('button', { name: 'Restaurar todos' }).click()
  await expect.poll(async () => (await (await page.request.get('/api/settings')).json()).shortcuts).toEqual({})
})

test('as tecnologias aparecem com licença, site oficial e avisos de copyright', async ({ page }) => {
  await page.keyboard.press('Alt+Shift+Digit3')
  await expect(page.getByRole('link', { name: /^PDFium/ })).toHaveAttribute('href', /^https:/)
  await expect(page.getByText(/não foi encontrado nesta instalação/)).toHaveCount(0)
  const notices = await page.request.get('/licenses.txt')
  expect(await notices.text()).toMatch(/Copyright[\s\S]*Permission is hereby granted/)
  expect(await (await page.request.get('/licenses-lexend.txt')).text()).toContain('SIL Open Font License')
})

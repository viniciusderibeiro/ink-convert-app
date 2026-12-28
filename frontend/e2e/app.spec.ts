// Ponta a ponta no aplicativo entregue: navegador → nginx → API.
import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

const txt = (name: string, text = 'Era uma vez um livro.\n\nFim.') => ({ name, mimeType: 'text/plain', buffer: Buffer.from(text) })

const convertButton = (page: Page) => page.getByRole('button', { name: 'Converter tudo' })

async function add(page: Page, ...files: ReturnType<typeof txt>[]) {
  await page.locator('input[type=file]').setInputFiles(files)
}

async function chooseTarget(page: Page, format: string) {
  await page.getByRole('combobox', { name: 'Formato de saída' }).click()
  await page.getByRole('option', { name: format, exact: true }).click()
}

test.beforeEach(async ({ page }) => {
  // Qualquer violação da CSP ou exceção na página reprova o teste.
  page.on('pageerror', (e) => { throw e })
  page.on('console', (m) => { if (/Content.Security.Policy/i.test(m.text())) throw new Error(m.text()) })
  await page.goto('/')
  await expect(page.getByText('Anexar os arquivos aqui')).toBeVisible()
})

test('envia, pré-visualiza, converte e baixa', async ({ page }) => {
  await add(page, txt('Ação & café.txt'))
  await expect(page.getByText('Pronto', { exact: true })).toBeVisible()
  await expect(page.getByAltText('Prévia no dispositivo')).toBeVisible()
  await chooseTarget(page, 'XTCH')
  await convertButton(page).click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Baixar Ação & café.xtch' }).first().click(),
  ])
  expect(download.suggestedFilename()).toBe('Ação & café.xtch')
  const bytes = await readFile(await download.path())
  expect(bytes.subarray(0, 4).toString('latin1')).toBe('XTCH')
})

test('baixa vários resultados em um ZIP e os mantém no histórico', async ({ page }) => {
  await add(page, txt('um.txt'), txt('dois.txt', 'Outro texto.'))
  await expect(page.getByText('Pronto', { exact: true })).toHaveCount(2)
  await chooseTarget(page, 'EPUB')
  await convertButton(page).click()
  await expect(page.getByText('Concluído', { exact: true })).toHaveCount(2)
  const [zip] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Baixar tudo' }).click()])
  expect(zip.suggestedFilename()).toBe('InkConvert.zip')

  // Recarregar a página perde a fila, mas não os resultados.
  await page.reload()
  await page.getByRole('button', { name: 'Histórico' }).click()
  const [again] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Baixar dois.epub' }).first().click(),
  ])
  expect(again.suggestedFilename()).toBe('dois.epub')
})

test('converte um arquivo já concluído para outro formato', async ({ page }) => {
  await add(page, txt('um.txt'), txt('dois.txt', 'Outro texto.'))
  await expect(page.getByText('Pronto', { exact: true })).toHaveCount(2)
  await chooseTarget(page, 'XTCH')
  await convertButton(page).click()
  await expect(page.getByText('Concluído', { exact: true })).toHaveCount(2)
  await expect(page.getByRole('button', { name: /^Converter para/ })).toHaveCount(0)
  await chooseTarget(page, 'EPUB')
  await page.getByRole('option', { name: /dois\.txt/ }).getByRole('button', { name: 'Converter para EPUB' }).click()
  await expect(page.getByRole('button', { name: 'Baixar dois.epub' }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Baixar um.xtch' }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Converter para EPUB' })).toHaveCount(1)
  await convertButton(page).click()
  await expect(page.getByRole('button', { name: 'Baixar um.epub' }).first()).toBeVisible()
  await expect(convertButton(page)).toBeDisabled()
})

test('aceita arquivos arrastados e recusa conteúdo que não corresponde à extensão', async ({ page }) => {
  const data = await page.evaluateHandle(() => {
    const d = new DataTransfer()
    d.items.add(new File(['isto não é um PDF'], 'falso.pdf'))
    return d
  })
  await page.dispatchEvent('body', 'drop', { dataTransfer: data })
  await expect(page.getByText('Inválido', { exact: true })).toBeVisible()
  await expect(page.getByRole('alert').first()).toBeVisible()
  await expect(convertButton(page)).toBeDisabled()
})

test('mantém as preferências depois de recarregar', async ({ page }) => {
  await page.keyboard.press('Alt+Shift+Digit3')
  await expect(page.getByRole('heading', { name: 'Configurações' })).toBeVisible()
  await page.getByRole('radio', { name: 'Escuro' }).click()
  await page.getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(page.getByText('Configurações salvas')).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

test('abre a paleta de comandos com Ctrl+I', async ({ page }) => {
  await page.keyboard.press('Control+i')
  await page.getByRole('combobox', { name: 'Digite um comando…' }).fill('tema escur')
  await expect(page.getByRole('dialog').getByRole('option')).toHaveCount(1)
  await page.keyboard.press('Enter')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

test('o servidor recusa pedidos de outros sites', async ({ request }) => {
  const response = await request.delete('/api/history', { headers: { origin: 'https://exemplo.com' } })
  expect(response.status()).toBe(403)
})

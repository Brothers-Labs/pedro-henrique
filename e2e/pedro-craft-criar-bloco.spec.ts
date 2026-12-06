import { expect, test, type Locator, type Page } from '@playwright/test';

const GRID_SIZE = 16;
const BLUE = 'rgb(30, 99, 214)';
const YELLOW = 'rgb(253, 216, 53)';
const BLANK = 'rgb(247, 247, 247)';

/** O centro do quadradinho (x, y) do quadro, na tela. */
async function cellCenter(board: Locator, x: number, y: number): Promise<{ readonly x: number; readonly y: number }> {
  // O mouse só toca o que está na tela: o quadro inteiro precisa estar visível antes de medir.
  await board.scrollIntoViewIfNeeded();
  const box = await board.boundingBox();

  if (!box) {
    throw new Error('O quadro de pintura não apareceu na tela.');
  }

  const cell = box.width / GRID_SIZE;

  return { x: box.x + (x + 0.5) * cell, y: box.y + (y + 0.5) * cell };
}

function cell(board: Locator, x: number, y: number): Locator {
  return board.locator('.board__cell').nth(y * GRID_SIZE + x);
}

async function chooseColor(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'Escolher cor' }).click();
  await page.getByRole('radio', { name, exact: true }).click();
}

test('Criar bloco: pinta, usa o balde, desfaz, refaz, salva como pistão e o bloco aparece na mochila do Criativo', async ({ page }) => {
  test.slow();
  await page.goto('/jogos/pedro-craft');
  await page.getByRole('link', { name: 'Criar bloco' }).click();
  await expect(page.getByRole('heading', { name: 'Criar bloco', level: 1 })).toBeVisible();

  const board = page.getByRole('img', { name: /Quadro de pintura/ });

  await page.getByRole('button', { name: 'Escolher opção' }).click();
  await page.getByRole('radio', { name: 'O bloco todo' }).click();
  await expect(page.getByText('Pintando: O bloco todo')).toBeVisible();

  // Pincel: um traço azul arrastado de um lado ao outro da segunda linha.
  await chooseColor(page, 'Azul');
  await page.getByRole('button', { name: 'Pincel' }).click();
  const start = await cellCenter(board, 1, 1);
  const end = await cellCenter(board, 6, 1);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 3 });
  await page.mouse.up();
  for (const x of [1, 3, 6]) {
    await expect(cell(board, x, 1)).toHaveCSS('background-color', BLUE);
  }
  await expect(cell(board, 7, 1)).toHaveCSS('background-color', BLANK);

  // Balde: o fundo branco inteiro fica amarelo; o traço azul continua.
  await page.getByRole('button', { name: 'Balde' }).click();
  await chooseColor(page, 'Amarelo');
  const corner = await cellCenter(board, 15, 15);
  await page.mouse.click(corner.x, corner.y);
  await expect(cell(board, 0, 0)).toHaveCSS('background-color', YELLOW);
  await expect(cell(board, 15, 15)).toHaveCSS('background-color', YELLOW);
  await expect(cell(board, 3, 1)).toHaveCSS('background-color', BLUE);

  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(cell(board, 15, 15)).toHaveCSS('background-color', BLANK);
  await expect(cell(board, 3, 1)).toHaveCSS('background-color', BLUE);
  await page.getByRole('button', { name: 'Refazer' }).click();
  await expect(cell(board, 15, 15)).toHaveCSS('background-color', YELLOW);
  await page.screenshot({ path: test.info().outputPath('craft-criar-bloco.png'), fullPage: true });

  // O que é: o desenho vira um pistão, que sobe e desce com a alavanca.
  await expect(page.getByRole('radio', { name: 'Bloco', exact: true })).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('radio', { name: 'Pistão', exact: true }).click();
  await expect(page.getByText('Ligue a alavanca e o braço do pistão sobe')).toBeVisible();

  await page.getByRole('textbox', { name: 'Nome do bloco' }).fill('Bloco do Pedro');
  await page.getByRole('button', { name: 'Salvar bloco' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Pronto! "Bloco do Pedro" está na mochila do modo Criativo.' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Meus blocos (1 de 12)' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pintar o bloco Bloco do Pedro' })).toBeVisible();
  await expect(page.locator('.saved').filter({ hasText: 'Bloco do Pedro' })).toContainText('Pistão');

  // O pistão salvo é um bloco de verdade: o mundo abre com ele, e ele está na mochila do Criativo.
  await page.getByRole('link', { name: 'Voltar' }).click();
  await page.getByRole('textbox', { name: 'Nome do mundo' }).fill('Mundo do Bloco');
  await page.getByRole('radio', { name: /^Criativo\b/ }).click();
  await page.getByRole('button', { name: 'Criar mundo' }).click();
  await expect(page.getByRole('button', { name: 'Pausar', exact: true })).toBeVisible({ timeout: 60_000 });
  await page.getByRole('button', { name: 'Abrir a mochila' }).click();
  await expect(page.getByText('Todos os itens: toque para pegar')).toBeVisible();
  const paintedBlock = page.getByRole('button', { name: 'Pegar Bloco do Pedro', exact: true });
  await expect(paintedBlock).toBeVisible();
  await paintedBlock.click();
  await page.screenshot({ path: test.info().outputPath('craft-criar-bloco-mochila.png') });
});

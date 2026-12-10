import { expect, test } from '@playwright/test';
import { savedLevels } from './maker-storage';

const ROW_Y = 112;

test('Maker copies and pastes a resource with Ctrl+C/Ctrl+V and a character with Ctrl+Shift+C/Ctrl+Shift+V, then the hero crouches', async ({ page }) => {
  test.slow();
  await page.goto('/jogos/pedro-maker/criar');
  await page.getByRole('textbox', { name: 'Nome da fase' }).fill('Fase de Copiar');
  await page.getByRole('textbox', { name: 'Nome da fase' }).press('Tab');
  const grid = page.getByRole('application', { name: /Grade da fase/ });
  const place = async (tab: string, label: string, x: number): Promise<void> => {
    await page.getByRole('tab', { name: tab, exact: true }).click();
    const piece = page.getByRole('button', { name: label, exact: true });
    await piece.click();
    await expect(piece).toHaveAttribute('aria-pressed', 'true');
    await grid.click({ position: { x, y: ROW_Y } });
  };

  await page.getByRole('button', { name: 'Atalhos', exact: true }).click();
  const shortcuts = page.getByRole('region', { name: 'Atalhos do teclado' });
  await expect(shortcuts.getByText('Colar o personagem onde está o mouse')).toBeVisible();
  await shortcuts.getByRole('button', { name: 'Fechar', exact: true }).click();

  await place('Portais', 'Cano vermelho', 208);
  await place('Inimigos', 'Planta Cantora', 272);
  await page.getByRole('button', { name: 'Selecionar', exact: true }).click();

  // O cano vermelho é um recurso: Ctrl+Shift+C avisa e não guarda nada como personagem.
  await grid.click({ position: { x: 208, y: ROW_Y } });
  await page.keyboard.press('Control+Shift+C');
  await expect(page.getByText('Cano vermelho é um recurso: copie com Ctrl + C.')).toBeVisible();
  await page.keyboard.press('Control+C');
  await expect(page.getByText('📋 Recurso copiado: Cano vermelho. Cole com Ctrl + V.')).toBeVisible();

  await grid.click({ position: { x: 272, y: ROW_Y } });
  await page.keyboard.press('Control+Shift+C');
  await expect(page.getByText('📋 Personagem copiado: Planta Cantora. Cole com Ctrl + Shift + V.')).toBeVisible();

  // Copiar o personagem não apagou o recurso: cada um cola onde o mouse está.
  await grid.hover({ position: { x: 400, y: ROW_Y } });
  await page.keyboard.press('Control+V');
  await expect(page.getByText('📋 Pronto! Cano vermelho na fase.')).toBeVisible();
  await grid.hover({ position: { x: 464, y: ROW_Y } });
  await page.keyboard.press('Control+Shift+V');
  await expect(page.getByText('📋 Pronto! Planta Cantora na fase.')).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('copy-paste-editor.png') });

  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect.poll(async () => (await savedLevels(page))
    .find((level) => level.name === 'Fase de Copiar')?.objects
    .flatMap((object) => {
      if (object.type === 'warp-pipe') {
        return [`warp-pipe:${object.properties?.pair}`];
      }

      return object.type === 'singing-plant' ? [object.type] : [];
    })
    .sort())
    .toEqual(['singing-plant', 'singing-plant', 'warp-pipe:C', 'warp-pipe:C']);

  await page.getByRole('button', { name: 'Testar', exact: true }).click();
  const pause = page.getByRole('button', { name: 'Pausar', exact: true });
  await expect(pause).toBeVisible({ timeout: 60_000 });

  // S e a seta para baixo agacham sem rolar a página nem parar o jogo.
  const scrollBefore = await page.evaluate(() => window.scrollY);
  await page.keyboard.down('ArrowDown');
  await page.keyboard.down('KeyS');
  await page.waitForTimeout(400);
  await page.screenshot({ path: test.info().outputPath('copy-paste-crouching.png') });
  await page.keyboard.up('KeyS');
  await page.keyboard.up('ArrowDown');
  expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore);
  await expect(pause).toBeVisible();
});

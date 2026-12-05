import { expect, test } from '@playwright/test';
import { savedLevels } from './maker-storage';

/** Só as peças deste teste: a fase nova já vem com chão, início e portal. */
const PLACED_TYPES: ReadonlySet<string> = new Set([
  'warp-pipe',
  'flower-coin-small',
  'flower-coin-medium',
  'flower-coin-large',
  'jumping-seed',
  'singing-plant',
  'power-up',
]);

test('Maker saves the pipes G and H, the flower coins, the jumping seed, the singing plant and the new powers, and plays the level', async ({ page }) => {
  test.slow();
  await page.goto('/jogos/pedro-maker/criar');
  await page.getByRole('textbox', { name: 'Nome da fase' }).fill('Fase do Jardim');
  await page.getByRole('textbox', { name: 'Nome da fase' }).press('Tab');
  const grid = page.getByRole('application', { name: /Grade da fase/ });
  const place = async (tab: string, label: string, x: number): Promise<void> => {
    await page.getByRole('tab', { name: tab, exact: true }).click();
    const piece = page.getByRole('button', { name: label, exact: true });
    await piece.click();
    await expect(piece).toHaveAttribute('aria-pressed', 'true');
    await grid.click({ position: { x, y: 112 } });
  };

  await place('Portais', 'Cano G virado para a direita', 208);
  await place('Portais', 'Cano H virado para a esquerda', 240);
  await place('Itens', 'Moeda Flor Pequena', 272);
  await place('Itens', 'Moeda Flor Média', 304);
  await place('Itens', 'Moeda Flor Grande', 336);
  await place('Itens', 'Semente Saltitante', 368);
  await place('Inimigos', 'Planta Cantora', 400);
  await place('Cogumelos', 'Cogumelo Cereja de Elefante', 432);
  await place('Cogumelos', 'Flor Estrela Azul', 464);
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();

  await expect.poll(async () => (await savedLevels(page))
    .find((level) => level.name === 'Fase do Jardim')?.objects
    .flatMap((object) => {
      const detail = object.properties?.pair ?? object.properties?.powerUp;

      return PLACED_TYPES.has(object.type) ? [detail ? `${object.type}:${detail}` : object.type] : [];
    })
    .sort())
    .toEqual([
      'flower-coin-large',
      'flower-coin-medium',
      'flower-coin-small',
      'jumping-seed',
      'power-up:blue-star-flower',
      'power-up:elephant-mushroom',
      'singing-plant',
      'warp-pipe:G',
      'warp-pipe:H',
    ]);
  await page.screenshot({ path: test.info().outputPath('garden-editor.png') });
  await page.getByRole('button', { name: 'Testar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Pausar', exact: true })).toBeVisible({ timeout: 60_000 });
  await page.screenshot({ path: test.info().outputPath('garden-playing.png') });
});

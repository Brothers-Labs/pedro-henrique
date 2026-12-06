import { expect, type Page, test } from '@playwright/test';
import { savedLevels } from './maker-storage';

const LEVEL_NAME = 'Fase dos Dois Finais';

async function savedPortalCount(page: Page): Promise<number | undefined> {
  return (await savedLevels(page)).find((level) => level.name === LEVEL_NAME)?.objects.filter((object) => object.type === 'portal').length;
}

test('Maker editor places two finals with the "2 finais" button and goes back to one with "1 final"', async ({ page }) => {
  test.slow();
  await page.goto('/jogos/pedro-maker/criar');
  await page.getByRole('textbox', { name: 'Nome da fase' }).fill(LEVEL_NAME);
  await page.getByRole('textbox', { name: 'Nome da fase' }).press('Tab');

  await page.getByRole('tab', { name: 'Portais', exact: true }).click();
  const finals = page.getByRole('group', { name: 'Quantos finais a fase tem' });
  const oneFinal = finals.getByRole('button', { name: '1 final', exact: true });
  const twoFinals = finals.getByRole('button', { name: '2 finais', exact: true });

  await expect(oneFinal).toHaveAttribute('aria-pressed', 'true');
  await twoFinals.click();
  await expect(twoFinals).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.notice')).toContainText('é preciso passar pelos dois');

  const portal = page.getByRole('button', { name: 'Portal final', exact: true });
  await portal.click();
  await expect(portal).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('application', { name: /Grade da fase/ }).click({ position: { x: 208, y: 112 } });
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect.poll(() => savedPortalCount(page)).toBe(2);
  await page.screenshot({ path: test.info().outputPath('two-finals-editor.png') });

  await page.getByRole('tab', { name: 'Bandeiras', exact: true }).click();
  await expect(twoFinals).toHaveAttribute('aria-pressed', 'true');
  await oneFinal.click();
  await expect(oneFinal).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.notice')).toContainText('voltou a ter 1 final');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect.poll(() => savedPortalCount(page)).toBe(1);
});

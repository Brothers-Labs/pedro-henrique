import { expect, test } from '@playwright/test';

/**
 * A day inside the season of `season.config.ts` (2026-10-14 to 2026-12-03): the
 * pass is only for sale while the season runs, and this test is about the adult
 * gate, not the calendar.
 */
const DURING_THE_SEASON = new Date('2026-11-15T12:00:00-03:00');

test('the season pass asks for an adult before a real payment', async ({ page }) => {
  await page.clock.setFixedTime(DURING_THE_SEASON);
  await page.goto('/pedro-aventura/passe');
  await page.getByRole('button', { name: /Pagar R\$\s*1,99/ }).click();

  const passDialog = page.getByRole('dialog', { name: 'Passe VIP' });

  await expect(passDialog.getByRole('heading', { name: 'Chame um adulto' })).toBeVisible();
  await expect(passDialog.getByRole('link', { name: 'Entrar na conta' })).toHaveAttribute('href', '/entrar');
  await passDialog.getByRole('button', { name: 'Fechar o pagamento' }).click();
  await expect(passDialog).toBeHidden();
  await expect(page.getByRole('button', { name: /Liberar por 199/ })).toBeVisible();
});

test('the plans keep their Pix checkout with the plan picker', async ({ page }) => {
  // A página de planos lista todas as seções do site com animações de entrada: abrir e fechar pesa nas máquinas lentas.
  test.slow();
  await page.goto('/planos');
  await page.getByRole('button', { name: /Assinar o Completo/ }).click();

  const planDialog = page.getByRole('dialog', { name: 'Plano Completo' });

  await expect(planDialog.getByText('Valor a pagar')).toBeVisible();
  await expect(planDialog.getByText('por mês')).toBeVisible();

  // O rádio nativo fica escondido atrás do cartão do plano: o toque é no rótulo.
  await planDialog.locator('label', { hasText: 'Plano Premium' }).click();
  await expect(page.getByRole('dialog', { name: 'Plano Premium' })).toBeVisible();
});

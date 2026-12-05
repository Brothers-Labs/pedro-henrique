import { expect, test } from '@playwright/test';

test('Harbor merges, collects, cooks, saves the profile and guards real money behind an adult', async ({ page }) => {
  await page.goto('/jogos/pedro-harbor');
  await expect(page.getByRole('heading', { name: 'PEDRO HARBOR' })).toBeVisible();
  const resources = page.getByRole('list', { name: 'Recursos' });
  const tabs = page.getByRole('navigation', { name: 'Partes do porto' });

  // Tocar num item e depois no igual junta os dois.
  await page.getByRole('button', { name: 'Casa 1: Camarão, nível 1' }).click();
  await expect(page.getByText('Junte dois para fazer: 🐟 Peixinho')).toBeVisible();
  await page.getByRole('button', { name: 'Casa 2: Camarão, nível 1' }).click();
  await expect(page.getByRole('button', { name: 'Casa 2: Peixinho, nível 2' })).toBeVisible();

  // Arrastar um item até o igual também junta.
  await page.evaluate(() => document.fonts.ready);
  await page
    .getByRole('button', { name: 'Casa 8: Broto, nível 1' })
    .dragTo(page.getByRole('button', { name: 'Casa 9: Broto, nível 1' }));
  await expect(page.getByRole('button', { name: 'Casa 9: Cenoura, nível 2' })).toBeVisible();

  await page.getByRole('button', { name: 'Casa 15: Moeda, nível 1' }).click();
  await page.getByRole('button', { name: 'Coletar 5 moedas' }).click();
  await expect(page.getByText('+5 moedas!')).toBeVisible();
  await expect(resources.getByText(/25\s*moedas/)).toBeVisible();

  await page.getByRole('button', { name: /Rede de pesca/ }).click();
  await expect(resources.getByText(/99\/100/)).toBeVisible();
  await expect(page.getByRole('list', { name: 'Pedidos' }).locator(':scope > li')).toHaveCount(3);

  await tabs.getByRole('link', { name: 'Construir', exact: true }).click();
  await page.getByRole('button', { name: 'Consertar as tábuas por 30 moedas' }).click();
  await expect(page.getByText(/Faltam moedas/)).toBeVisible();

  await tabs.getByRole('link', { name: 'Eventos', exact: true }).click();
  await expect(page.getByText('Evento da semana')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Prêmios do evento' }).locator(':scope > li')).toHaveCount(4);

  await tabs.getByRole('link', { name: 'Perfil', exact: true }).click();
  await page.getByRole('textbox', { name: 'Nome' }).fill('Pedrinho');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Nome salvo!')).toBeVisible();
  await page.getByRole('button', { name: 'Rosto 🐳' }).click();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Pedrinho' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Rosto 🐳' })).toHaveAttribute('aria-pressed', 'true');

  await tabs.getByRole('link', { name: 'Loja', exact: true }).click();
  await page.getByRole('button', { name: 'Pegar presente' }).click();
  await expect(page.getByText('Presente do dia recebido!')).toBeVisible();
  await page.getByRole('button', { name: 'Comprar 100 de energia por 10 joias' }).click();
  await expect(page.getByRole('button', { name: 'Comprar 100 de energia por 20 joias' })).toBeVisible();

  await page.getByRole('button', { name: /Comprar 50 joias por R\$\s*1,99/ }).click();
  const gate = page.getByRole('dialog', { name: /Pergunta para um adulto/ });
  const answer = gate.getByRole('textbox', { name: /Quanto é/ });

  await answer.fill('1');
  await gate.getByRole('button', { name: 'Continuar' }).click();
  await expect(gate.getByText('Resposta errada. Tente esta outra conta.')).toBeVisible();

  const question = (await gate.getByText(/Quanto é \d+ × \d+\?/).textContent()) ?? '';
  const [first, second] = (question.match(/\d+/g) ?? []).map(Number);
  await answer.fill(String(first * second));
  await gate.getByRole('button', { name: 'Continuar' }).click();

  const pixDialog = page.getByRole('dialog', { name: /Punhado de Joias/ });
  await expect(pixDialog.getByRole('heading', { name: 'Chame um adulto' })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('pedro-harbor.png'), fullPage: true });
});

import { expect, test } from '@playwright/test';

test('Obby creates a character, guards the shop, plays and shows the chat bubble above the name', async ({ page }) => {
  await page.goto('/jogos/pedro-obby');
  await expect(page.getByRole('heading', { name: 'PEDRO OBBY' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Etapas do obby' }).locator(':scope > li')).toHaveCount(4);
  const tabs = page.getByRole('navigation', { name: 'Partes do obby' });

  // Criar personagem: o que não foi comprado leva para a loja.
  await tabs.getByRole('link', { name: 'Criar personagem', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Chapéu: Coroa, 60 Pedrocoins na loja' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Nome' }).fill('Lia');
  await page.getByRole('button', { name: 'Camiseta: Verde' }).click();
  await expect(page.getByRole('button', { name: 'Camiseta: Verde' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Salvar personagem' }).click();

  // Personagens: o novo já vem escolhido.
  await expect(page).toHaveURL(/\/jogos\/pedro-obby\/personagens$/);
  await expect(page.getByText('Personagem salvo!')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Personagens salvos' }).locator(':scope > li')).toHaveCount(2);
  await expect(page.getByRole('list', { name: 'Seu jogo' }).getByText('Lia')).toBeVisible();

  // Loja: sem Pedrocoins, nada de compra.
  await tabs.getByRole('link', { name: 'Loja', exact: true }).click();
  await page.getByRole('button', { name: 'Comprar Coroa por 60 Pedrocoins' }).click();
  await expect(page.getByText(/Faltam Pedrocoins/)).toBeVisible();

  // Responder: as instruções do Pedro.
  await tabs.getByRole('link', { name: 'Responder', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Como responder no chat' })).toBeVisible();

  // Testar: clicar no jogo, apertar uma letra e mandar a fala.
  await tabs.getByRole('link', { name: 'Testar', exact: true }).click();
  const game = page.getByRole('img', { name: /Obby do Pedro/ });
  await expect(game).toBeVisible();
  await expect(page.getByRole('list', { name: 'Painel da partida' }).getByText('Etapa 1/4')).toBeVisible();
  await expect(page.locator('.tag__name')).toHaveText('Lia');

  await game.click();
  await page.keyboard.press('o');
  const chatInput = page.getByRole('textbox', { name: 'Escreva para falar no chat' });
  await expect(chatInput).toBeFocused();
  await expect(chatInput).toHaveValue('o');
  await chatInput.press('i');
  await chatInput.press('Enter');

  await expect(page.locator('.tag__bubble')).toHaveText('oi');
  await expect(page.getByRole('list', { name: 'Conversa' })).toContainText('Lia: oi');
  await expect(chatInput).toBeHidden();

  // As setas continuam mexendo o boneco depois de falar.
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(300);
  await page.keyboard.up('ArrowRight');
  await page.screenshot({ path: test.info().outputPath('pedro-obby.png') });

  await page.keyboard.press('Escape');
  const pause = page.getByRole('dialog', { name: 'Pausado' });
  await expect(pause).toBeVisible();
  await pause.getByRole('button', { name: 'Sair' }).click();
  await expect(page).toHaveURL(/\/jogos\/pedro-obby$/);

  // O recarregamento baixa de novo as partes do jogo; com a máquina cheia isso demora.
  await page.reload();
  await expect(page.getByRole('heading', { name: 'PEDRO OBBY' })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('link', { name: /Testar com Lia/ })).toBeVisible();
});

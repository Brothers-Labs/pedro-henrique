import { expect, type Locator, type Page, test } from '@playwright/test';

type Box = NonNullable<Awaited<ReturnType<Locator['boundingBox']>>>;

/**
 * A posição da folha, depois que a página para de se arrumar.
 *
 * Logo depois de carregar, fontes e estilos ainda empurram a folha alguns
 * pixels: o mouse do Playwright vai à posição medida, e um toque medido cedo
 * demais cai fora da folha. Espera as fontes e duas medições iguais seguidas.
 */
async function settledBox(page: Page, canvas: Locator): Promise<Box> {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));

  let previous: Box | null = null;

  await expect
    .poll(async () => {
      const current = await canvas.boundingBox();
      const isSettled = current !== null && JSON.stringify(current) === JSON.stringify(previous);

      previous = current;

      return isSettled;
    })
    .toBe(true);

  if (!previous) {
    throw new Error('A folha do Pedro Paint não está visível.');
  }

  return previous;
}

/** Arrasta o mouse na folha, em posições relativas (0–1), com passos intermediários. */
async function drag(page: Page, canvas: Locator, from: readonly [number, number], to: readonly [number, number]): Promise<void> {
  // O mouse do Playwright não rola a página sozinho, como o clique faz.
  await canvas.scrollIntoViewIfNeeded();
  const box = await settledBox(page, canvas);

  await page.mouse.move(box.x + box.width * from[0], box.y + box.height * from[1]);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * to[0], box.y + box.height * to[1], { steps: 12 });
  await page.mouse.up();
}

async function tap(page: Page, canvas: Locator, at: readonly [number, number]): Promise<void> {
  const box = await settledBox(page, canvas);

  await canvas.click({ position: { x: box.width * at[0], y: box.height * at[1] } });
}

test('Pedro Paint paints with every kind of tool, keeps the draft and saves to the drawings folder', async ({ page }) => {
  // O fluxo inteiro, com duas recargas e uma navegação, passa de 90 s no SwiftShader do CI.
  test.slow();

  await page.goto('/pedro-paint');
  await page.evaluate(() => localStorage.removeItem('pedro-henrique:pedro-paint-draft:v1'));
  await page.reload();

  await expect(page.getByRole('heading', { level: 1, name: /Pedro Paint/ })).toBeVisible();

  const canvas = page.getByRole('img', { name: /Quadro do Pedro Paint/ });
  const paper = page.locator('.studio__paper');
  const tools = page.getByRole('group', { name: 'Ferramentas' });

  await drag(page, canvas, [0.1, 0.2], [0.4, 0.3]);
  await expect(paper).toHaveAttribute('data-mark-count', '1');

  await tools.getByRole('button', { name: 'Quadrado' }).click();
  await page.getByRole('button', { name: 'Cheio' }).click();
  await drag(page, canvas, [0.55, 0.55], [0.8, 0.85]);
  await expect(paper).toHaveAttribute('data-mark-count', '2');

  await tools.getByRole('button', { name: 'Balde' }).click();
  await page.getByRole('button', { name: 'Amarelo', exact: true }).click();
  await tap(page, canvas, [0.05, 0.9]);
  await expect(paper).toHaveAttribute('data-mark-count', '3');

  await page.getByRole('button', { name: /Espelho desligado/ }).click();
  await tools.getByRole('button', { name: 'Carimbo' }).click();
  await page.getByRole('button', { name: 'Carimbo 🦖' }).click();
  await tap(page, canvas, [0.2, 0.6]);
  await expect(paper).toHaveAttribute('data-mark-count', '5');

  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(paper).toHaveAttribute('data-mark-count', '3');
  await page.getByRole('button', { name: 'Refazer' }).click();
  await expect(paper).toHaveAttribute('data-mark-count', '5');

  // O rascunho é gravado logo depois do último toque e volta ao recarregar: espera a gravação com as 5 marcas.
  await expect
    .poll(() =>
      page.evaluate(() => {
        const draft = JSON.parse(localStorage.getItem('pedro-henrique:pedro-paint-draft:v1') ?? '{"papers":[[]]}') as {
          papers: unknown[][];
        };

        return draft.papers[0]?.length ?? 0;
      }),
    )
    .toBe(5);
  await page.reload();
  await expect(paper).toHaveAttribute('data-mark-count', '5');

  // Formas novas e papéis: a estrela entra no papel 1 (o espelho volta desligado
  // depois de recarregar), e o papel novo começa em branco.
  await tools.getByRole('button', { name: 'Estrela' }).click();
  await drag(page, canvas, [0.6, 0.1], [0.75, 0.35]);
  await expect(paper).toHaveAttribute('data-mark-count', '6');

  const papers = page.getByRole('group', { name: 'Papéis' });
  await papers.getByRole('button', { name: 'Novo papel' }).click();
  await expect(papers.getByRole('button', { name: 'Papel 2' })).toHaveAttribute('aria-pressed', 'true');
  await expect(paper).toHaveAttribute('data-mark-count', '0');
  await papers.getByRole('button', { name: 'Descartar papel' }).click();
  await expect(papers.getByRole('button', { name: 'Papel 2' })).toHaveCount(0);
  await expect(paper).toHaveAttribute('data-mark-count', '6');

  await page.getByRole('textbox', { name: 'Nome do quadro' }).fill('Quadro do teste');
  await page.getByRole('button', { name: 'Guardar quadro' }).click();
  await expect(page.getByText('“Quadro do teste” foi para a sua pasta.')).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('pedro-paint.png'), fullPage: true });

  await page.getByRole('button', { name: 'Ver em Meus desenhos' }).click();
  await expect(page.getByRole('img', { name: 'Desenho: Quadro do teste' })).toBeInViewport();

  // A gaveta Desenhos saiu do menu; o endereço antigo leva ao Pedro Paint, com a mesma pasta.
  await expect(page.getByRole('link', { name: 'Desenhos', exact: true })).toHaveCount(0);
  await page.goto('/desenhos');
  await expect(page).toHaveURL(/\/pedro-paint$/);
  await expect(page.locator('#minha-pasta').getByText('Quadro do teste')).toBeVisible();
});

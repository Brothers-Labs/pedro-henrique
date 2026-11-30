import { HARBOR_AREAS } from './harbor-areas.data';
import { HARBOR_EVENTS } from './harbor-events.data';
import { HARBOR_GENERATORS, ITEM_CHAINS, maxLevelOf } from './harbor-items.data';
import { HARBOR_CUSTOMERS, HARBOR_RECIPES } from './harbor-kitchen.data';
import { GEM_PACKS, SHOP_OFFERS } from './harbor-shop.data';

function expectUniqueIds(ids: readonly string[]): void {
  expect(new Set(ids).size).withContext(ids.join(', ')).toBe(ids.length);
}

describe('Pedro Harbor — tabelas do jogo', () => {
  it('não repete ids em nenhuma tabela', () => {
    expectUniqueIds(ITEM_CHAINS.map((chain) => chain.id));
    expectUniqueIds(HARBOR_RECIPES.map((recipe) => recipe.id));
    expectUniqueIds(HARBOR_CUSTOMERS.map((customer) => customer.id));
    expectUniqueIds(HARBOR_AREAS.flatMap((area) => [area.id, ...area.tasks.map((task) => task.id)]));
    expectUniqueIds(HARBOR_EVENTS.map((event) => event.id));
    expectUniqueIds([...SHOP_OFFERS.map((offer) => offer.id), ...GEM_PACKS.map((pack) => pack.id)]);
  });

  it('dá um valor de coleta a cada degrau das cadeias de prêmio', () => {
    for (const chain of ITEM_CHAINS) {
      if (chain.kind === 'reward') {
        expect(chain.values.length).withContext(chain.id).toBe(chain.stages.length);
      }
    }
  });

  it('pede só ingredientes que existem e que algum gerador já aberto pode fazer', () => {
    for (const recipe of HARBOR_RECIPES) {
      for (const ingredient of recipe.ingredients) {
        const generator = HARBOR_GENERATORS.find((candidate) => candidate.chainId === ingredient.chainId);

        expect(ingredient.level).withContext(recipe.id).toBeLessThanOrEqual(maxLevelOf(ingredient.chainId));
        expect(generator?.unlockLevel).withContext(recipe.id).toBeLessThanOrEqual(recipe.unlockLevel);
      }
    }
  });

  it('tem pratos para quem acabou de chegar', () => {
    expect(HARBOR_RECIPES.filter((recipe) => recipe.unlockLevel === 1).length).toBeGreaterThanOrEqual(3);
  });

  it('organiza os degraus dos eventos em ordem crescente de pontos', () => {
    for (const event of HARBOR_EVENTS) {
      const points = event.tiers.map((tier) => tier.points);

      expect(points).withContext(event.id).toEqual([...points].sort((first, second) => first - second));
    }
  });

  it('vende as joias pelos valores combinados com o Pedro', () => {
    expect(GEM_PACKS.map(({ gems, priceInCents }) => ({ gems, priceInCents }))).toEqual([
      { gems: 50, priceInCents: 199 },
      { gems: 100, priceInCents: 499 },
    ]);
  });
});

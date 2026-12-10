import { HEROES } from '../../pedro-maker/config/hero.config';
import type { CraftCatalog } from '../content/craft-catalog';
import { loadTestCatalog } from '../testing/craft-test-content';
import { creatureBoxes } from './creature-models';

describe('Modelos dos bonecos do PedroCraft', () => {
  const DOLLS = ['verity', 'falsity', 'cruelty', 'lovity', 'obesity', 'squareity', 'pointy', 'curiosity', 'negativity'] as const;
  let catalog: CraftCatalog;

  beforeAll(async () => {
    catalog = await loadTestCatalog();
  });

  it('cada boneco tem os pés no chão e o topo perto da altura dele', () => {
    for (const id of DOLLS) {
      const boxes = creatureBoxes(catalog.creature(id), false);
      const lowest = Math.min(...boxes.map((part) => part.y - part.height / 2));
      const highest = Math.max(...boxes.map((part) => part.y + part.height / 2));

      expect(lowest).withContext(id).toBeCloseTo(0, 5);
      expect(highest).withContext(id).toBeGreaterThan(catalog.creature(id).height - 0.1);
    }
  });

  it('os bonecos do Pedro Maker ficam de pé no chão, na altura do creatures.json, sem passar do espaço de um bloco', () => {
    for (const hero of HEROES) {
      const definition = catalog.creature(`boneco-${hero.id}`);
      const boxes = creatureBoxes(definition, false);
      const lowest = Math.min(...boxes.map((part) => part.y - part.height / 2));
      const highest = Math.max(...boxes.map((part) => part.y + part.height / 2));
      const frontmost = Math.min(...boxes.map((part) => part.z - part.depth / 2));
      const backmost = Math.max(...boxes.map((part) => part.z + part.depth / 2));

      expect(lowest).withContext(hero.id).toBeCloseTo(0, 5);
      expect(highest).withContext(hero.id).toBeCloseTo(definition.height, 5);
      expect(Math.abs(frontmost)).withContext(hero.id).toBeLessThan(0.6);
      expect(backmost).withContext(hero.id).toBeLessThan(0.6);
    }
  });

  it('cada boneco do Maker é diferente dos outros', () => {
    const looks = HEROES.map((hero) => JSON.stringify(creatureBoxes(catalog.creature(`boneco-${hero.id}`), false)));

    expect(new Set(looks).size).toBe(HEROES.length);
  });

  it('cada boneco usa todas as cores dele: corpo, cara e enfeite', () => {
    for (const id of DOLLS) {
      const definition = catalog.creature(id);
      const painted = new Set(creatureBoxes(definition, false).map((part) => part.color));

      expect(definition.colors.filter((color) => !painted.has(color))).withContext(id).toEqual([]);
    }
  });

  it('os bonecos do desenho do Pedro são bolinhas nas cores do desenho', () => {
    const bodies = ['verity', 'falsity', 'cruelty', 'lovity'].map((id) => catalog.creature(id).colors[0]);

    expect(bodies).toEqual(['#ffc23a', '#3356ff', '#ff3333', '#ff3cf5']);
  });

  it('cada boneco-bolinha tem um desenho próprio', () => {
    const looks = DOLLS.map((id) => JSON.stringify(creatureBoxes(catalog.creature(id), false)));

    expect(new Set(looks).size).toBe(DOLLS.length);
  });

  it('a Curiosity tem a lágrima na cara e o ponto de interrogação flutuando acima da cabeça', () => {
    const definition = catalog.creature('curiosity');
    const [, tear, , question] = definition.colors;
    const boxes = creatureBoxes(definition, false);
    const body = boxes.filter((part) => part.color === definition.colors[0]);
    const top = Math.max(...body.map((part) => part.y + part.height / 2));

    expect(boxes.some((part) => part.color === tear && part.z < 0)).withContext('a lágrima').toBeTrue();
    expect(boxes.filter((part) => part.color === question).every((part) => part.y - part.height / 2 > top)).withContext('a interrogação').toBeTrue();
  });

  it('a Negativity tem o sinal de menos na testa, acima dos olhos', () => {
    const definition = catalog.creature('negativity');
    const boxes = creatureBoxes(definition, false);
    const marks = boxes.filter((part) => part.color === definition.colors[1]);
    const highestEye = Math.max(...boxes.filter((part) => part.color === '#ffffff').map((part) => part.y));
    const minus = marks.reduce((highest, part) => (part.y > highest.y ? part : highest));

    expect(minus.y).toBeGreaterThan(highestEye);
    expect(minus.width).withContext('um traço deitado').toBeGreaterThan(minus.height * 3);
  });

  it('o Obesity segura um hambúrguer do lado de fora do corpo', () => {
    const definition = catalog.creature('obesity');
    const bun = definition.colors[1];
    const buns = creatureBoxes(definition, false).filter((part) => part.color === bun);

    expect(buns.length).toBeGreaterThan(0);
    expect(buns.every((part) => part.x > definition.width / 2)).toBeTrue();
  });
});

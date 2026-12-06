import { createGrid, paintPixel } from '../block-editor/pixel-grid';
import { bestTools, infiniteSupplies } from '../engine/simulation/infinite-supplies';
import type { CraftContent } from '../models/content.model';
import type { CustomBlock } from '../models/custom-block.model';
import { fetchPublishedContentFiles } from '../testing/craft-test-content';
import { CraftCatalog } from './craft-catalog';
import { customBlockDefinition, withCustomBlocks } from './custom-block-content';
import { parseCraftContent } from './parse-content';

const RED = '#e53935';
const BLUE = '#1e63d6';

const CASTLE: CustomBlock = {
  id: 'custom-1',
  name: 'Castelo',
  kind: 'block',
  design: { top: paintPixel(createGrid(RED), { x: 0, y: 0 }, BLUE), side: createGrid(BLUE) },
};

describe('Blocos pintados no conteúdo do PedroCraft', () => {
  let content: CraftContent;

  beforeAll(async () => {
    content = parseCraftContent(await fetchPublishedContentFiles());
  });

  it('sem blocos pintados, o conteúdo continua o mesmo', () => {
    expect(withCustomBlocks(content, [])).toBe(content);
  });

  it('vira bloco, item que coloca o bloco e drop que devolve o item, como um bloco do JSON', () => {
    const catalog = new CraftCatalog(withCustomBlocks(content, [CASTLE]));
    const block = catalog.block('custom-1');

    expect(block.name).toBe('Castelo');
    expect(block.solid).toBeTrue();
    expect(catalog.item('custom-1').places).toBe('custom-1');
    expect(catalog.item('custom-1').icon).toEqual({ type: 'block', block: 'custom-1' });
    expect(catalog.lootTable(block.drops ?? '').entries).toEqual([{ item: 'custom-1', min: 1, max: 1, chance: 1 }]);
    expect(catalog.blockCount).toBe(content.blocks.length + 2);
  });

  it('pinta o topo com o desenho do topo e os lados e a base com o dos lados', () => {
    const block = customBlockDefinition(CASTLE);

    expect(block.textures.top).toEqual({ pattern: 'pixels', colors: CASTLE.design.top, detail: null, label: null });
    expect(block.textures.side.colors).toBe(CASTLE.design.side);
    expect(block.textures.bottom).toBe(block.textures.side);
    expect(block.mapColor).withContext('a cor que mais aparece no topo').toBe(RED);
  });

  it('o bloco é quebrado com a mão e devolve o próprio bloco', () => {
    const block = customBlockDefinition(CASTLE);

    expect(block.tool).toBeNull();
    expect(block.minTier).toBe(0);
    expect(block.hardness).not.toBeNull();
  });

  it('o pistão pintado vira os dois jeitos do Pistão do jogo, com o desenho da criança', () => {
    const catalog = new CraftCatalog(withCustomBlocks(content, [{ ...CASTLE, kind: 'piston' }]));
    const retracted = catalog.block('custom-1');
    const extended = catalog.block('custom-1-extended');

    expect(retracted.piston).toEqual(catalog.block('piston').piston);
    expect(retracted.circuit).toEqual({ role: 'receiver', powered: false, switchesInto: 'custom-1-extended' });
    expect(extended.circuit).toEqual({ role: 'receiver', powered: true, switchesInto: 'custom-1' });
    expect(extended.textures).toEqual(retracted.textures);
    expect(extended.drops).withContext('quebrado esticado, devolve o mesmo pistão').toBe('custom-1');
    expect(catalog.hasItem('custom-1-extended')).withContext('só o recolhido vai para a mochila').toBeFalse();
  });

  it('o bloco de construir pintado não é peça de circuito', () => {
    const block = new CraftCatalog(withCustomBlocks(content, [CASTLE])).block('custom-1');

    expect(block.circuit).toBeNull();
    expect(block.piston).toBeNull();
  });

  it('recusa um bloco do JSON com o id reservado aos blocos pintados', () => {
    const clashing: CraftContent = { ...content, blocks: [...content.blocks, { ...content.blocks[0], id: 'custom-9' }] };

    expect(() => withCustomBlocks(clashing, [CASTLE])).toThrowError(/reservado para os blocos pintados/);
  });

  it('no baú infinito, os blocos pintados ficam com os enfeites, sem empurrar ferramentas e recursos', () => {
    const plain = new CraftCatalog(content);
    const painted = new CraftCatalog(withCustomBlocks(content, [CASTLE]));
    const items = (catalog: CraftCatalog): readonly (string | undefined)[] => infiniteSupplies(catalog).map((slot) => slot?.item);

    expect(bestTools(painted)).toEqual(bestTools(plain));
    expect(items(painted).slice(0, 20)).toEqual(items(plain).slice(0, 20));
  });
});

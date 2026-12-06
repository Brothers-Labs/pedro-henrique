import { type BlockDesign, CUSTOM_BLOCK_NAME_MAX_LENGTH, type CustomBlock, MAX_CUSTOM_BLOCKS } from '../models/custom-block.model';
import { createBlankDesign } from './block-design';
import {
  addCustomBlock,
  canAddCustomBlock,
  EMPTY_LIBRARY,
  normalizeBlockName,
  parseCustomBlockLibrary,
  removeCustomBlock,
  serializeCustomBlocks,
  suggestedBlockName,
  updateCustomBlock,
} from './custom-block-library';
import { createGrid } from './pixel-grid';

const RED_DESIGN: BlockDesign = { top: createGrid('#e53935'), side: createGrid('#e53935') };

/** Guarda e lê de volta, como o aparelho faria. */
function roundTrip(value: unknown): ReturnType<typeof parseCustomBlockLibrary> {
  return parseCustomBlockLibrary(JSON.parse(JSON.stringify(value)) as unknown);
}

function fullLibrary(): ReturnType<typeof parseCustomBlockLibrary> {
  let library = EMPTY_LIBRARY;

  for (let index = 0; index < MAX_CUSTOM_BLOCKS; index += 1) {
    library = addCustomBlock(library, '', createBlankDesign(), 'block')?.library ?? library;
  }

  return library;
}

describe('Blocos pintados guardados no aparelho', () => {
  it('dá ao bloco novo o id custom-<n> e o nome "Meu bloco <n>" quando a criança não escreve nada', () => {
    const first = addCustomBlock(EMPTY_LIBRARY, '   ', RED_DESIGN, 'block');
    const second = first ? addCustomBlock(first.library, 'Castelo', RED_DESIGN, 'block') : null;

    expect(first?.block).toEqual({ id: 'custom-1', name: 'Meu bloco 1', kind: 'block', design: RED_DESIGN });
    expect(second?.block.id).toBe('custom-2');
    expect(second?.block.name).toBe('Castelo');
    expect(second ? suggestedBlockName(second.library) : '').toBe('Meu bloco 3');
  });

  it(`guarda até ${MAX_CUSTOM_BLOCKS} blocos`, () => {
    const library = fullLibrary();

    expect(library.blocks.length).toBe(MAX_CUSTOM_BLOCKS);
    expect(canAddCustomBlock(library)).toBeFalse();
    expect(addCustomBlock(library, 'Mais um', RED_DESIGN, 'block')).toBeNull();
  });

  it('pintar de novo troca o desenho, o nome e o que o bloco é, com o mesmo id', () => {
    const added = addCustomBlock(EMPTY_LIBRARY, 'Castelo', createBlankDesign(), 'block');
    const library = added ? updateCustomBlock(added.library, 'custom-1', 'Castelo vermelho', RED_DESIGN, 'piston') : EMPTY_LIBRARY;

    expect(library.blocks).toEqual([{ id: 'custom-1', name: 'Castelo vermelho', kind: 'piston', design: RED_DESIGN }]);
    expect(updateCustomBlock(library, 'custom-1', '', RED_DESIGN, 'piston').blocks[0].name).withContext('nome apagado fica o de antes').toBe('Castelo vermelho');
  });

  it('o número de um bloco apagado não volta: o próximo bloco ganha um id novo', () => {
    const added = addCustomBlock(EMPTY_LIBRARY, '', RED_DESIGN, 'block');
    const library = added ? removeCustomBlock(added.library, 'custom-1') : EMPTY_LIBRARY;

    expect(library.blocks).toEqual([]);
    expect(addCustomBlock(library, '', RED_DESIGN, 'block')?.block.id).toBe('custom-2');
  });

  it('arruma o nome digitado: sem espaços sobrando e com tamanho de cartão', () => {
    expect(normalizeBlockName('  Casa   da   vovó ', 'x')).toBe('Casa da vovó');
    expect(normalizeBlockName('a'.repeat(40), 'x').length).toBe(CUSTOM_BLOCK_NAME_MAX_LENGTH);
    expect(normalizeBlockName('', 'Meu bloco 4')).toBe('Meu bloco 4');
  });

  describe('lendo o que veio do aparelho', () => {
    it('lê de volta exatamente o que guardou', () => {
      const added = addCustomBlock(EMPTY_LIBRARY, 'Castelo', RED_DESIGN, 'piston');
      const library = added ? added.library : EMPTY_LIBRARY;

      expect(parseCustomBlockLibrary(JSON.parse(serializeCustomBlocks(library)) as unknown)).toEqual(library);
    });

    it('sem nada aproveitável, começa com a lista vazia', () => {
      expect(parseCustomBlockLibrary(null)).toBe(EMPTY_LIBRARY);
      expect(parseCustomBlockLibrary('blocos')).toBe(EMPTY_LIBRARY);
      expect(parseCustomBlockLibrary({ version: 99, nextNumber: 1, blocks: [] })).toBe(EMPTY_LIBRARY);
      expect(parseCustomBlockLibrary({ version: 1, nextNumber: 1, blocks: 'nenhum' })).toBe(EMPTY_LIBRARY);
    });

    it('tira só o bloco estragado e mantém os outros', () => {
      const good: CustomBlock = { id: 'custom-2', name: 'Castelo', kind: 'block', design: RED_DESIGN };
      const library = roundTrip({
        version: 1,
        nextNumber: 5,
        blocks: [
          good,
          { id: 'stone', name: 'Pedra', design: RED_DESIGN },
          { id: 'custom-3', name: 'Sem desenho' },
          { id: 'custom-4', name: 'Desenho pela metade', design: { top: RED_DESIGN.top.slice(10), side: RED_DESIGN.side } },
          { id: 'custom-5', name: 42, design: RED_DESIGN },
          { ...good, name: 'Repetido' },
        ],
      });

      expect(library.blocks).toEqual([good]);
      expect(library.nextNumber).toBe(5);
    });

    it('o bloco guardado antes do pistão, sem "kind", continua sendo o bloco de construir', () => {
      const library = roundTrip({
        version: 1,
        nextNumber: 4,
        blocks: [
          { id: 'custom-1', name: 'Antigo', design: RED_DESIGN },
          { id: 'custom-2', name: 'Pistão', kind: 'piston', design: RED_DESIGN },
          { id: 'custom-3', name: 'Do futuro', kind: 'foguete', design: RED_DESIGN },
        ],
      });

      expect(library.blocks.map((block) => block.kind)).toEqual(['block', 'piston', 'block']);
    });

    it('o próximo número nunca repete um bloco guardado, mesmo com o contador estragado', () => {
      const block = { id: 'custom-7', name: 'Castelo', design: RED_DESIGN };

      expect(roundTrip({ version: 1, nextNumber: 2, blocks: [block] }).nextNumber).toBe(8);
      expect(roundTrip({ version: 1, nextNumber: 'muitos', blocks: [block] }).nextNumber).toBe(8);
      expect(roundTrip({ version: 1, nextNumber: -4, blocks: [] }).nextNumber).toBe(1);
    });

    it('arruma o nome guardado e não passa do limite de blocos', () => {
      const blocks = Array.from({ length: MAX_CUSTOM_BLOCKS + 3 }, (_, index) => ({
        id: `custom-${index + 1}`,
        name: index === 0 ? '   ' : `Bloco ${index + 1}`,
        design: RED_DESIGN,
      }));
      const library = roundTrip({ version: 1, nextNumber: 1, blocks });

      expect(library.blocks.length).toBe(MAX_CUSTOM_BLOCKS);
      expect(library.blocks[0].name).toBe('Meu bloco 1');
    });
  });
});

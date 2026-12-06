import { TestBed } from '@angular/core/testing';

import { createBlankDesign } from '../block-editor/block-design';
import { createGrid } from '../block-editor/pixel-grid';
import { type BlockDesign, MAX_CUSTOM_BLOCKS } from '../models/custom-block.model';
import { CUSTOM_BLOCKS_STORAGE_KEY, CustomBlocksService } from './custom-blocks.service';

const RED_DESIGN: BlockDesign = { top: createGrid('#e53935'), side: createGrid('#e53935') };

describe('Blocos pintados no aparelho', () => {
  beforeEach(() => localStorage.removeItem(CUSTOM_BLOCKS_STORAGE_KEY));
  afterEach(() => localStorage.removeItem(CUSTOM_BLOCKS_STORAGE_KEY));

  const freshService = (): CustomBlocksService => {
    TestBed.resetTestingModule();

    return TestBed.inject(CustomBlocksService);
  };

  it('guarda o bloco novo e o encontra de novo depois de recarregar a página', () => {
    const result = freshService().create('Castelo', RED_DESIGN, 'block');
    const reloaded = freshService();

    expect(result.type).toBe('saved');
    expect(reloaded.blocks()).toEqual([{ id: 'custom-1', name: 'Castelo', kind: 'block', design: RED_DESIGN }]);
    expect(reloaded.find('custom-1')?.name).toBe('Castelo');
    expect(reloaded.suggestedName()).toBe('Meu bloco 2');
  });

  it('pintar de novo guarda o desenho novo, e o que o bloco é, no mesmo bloco', () => {
    const service = freshService();

    service.create('', createBlankDesign(), 'block');

    const result = service.update('custom-1', 'Castelo', RED_DESIGN, 'piston');

    expect(result.type === 'saved' ? result.block.id : null).toBe('custom-1');
    expect(freshService().blocks()).toEqual([{ id: 'custom-1', name: 'Castelo', kind: 'piston', design: RED_DESIGN }]);
  });

  it('o bloco apagado enquanto era pintado é guardado como bloco novo, sem perder o desenho', () => {
    const service = freshService();

    service.create('Castelo', createBlankDesign(), 'block');
    service.remove('custom-1');

    const result = service.update('custom-1', 'Castelo', RED_DESIGN, 'block');

    expect(result.type === 'saved' ? result.block.id : null).toBe('custom-2');
  });

  it(`avisa quando já tem ${MAX_CUSTOM_BLOCKS} blocos`, () => {
    const service = freshService();

    for (let index = 0; index < MAX_CUSTOM_BLOCKS; index += 1) {
      service.create('', createBlankDesign(), 'block');
    }

    expect(service.canCreate()).toBeFalse();
    expect(service.create('Mais um', RED_DESIGN, 'block')).toEqual({ type: 'full' });
  });

  it('apaga o bloco do aparelho', () => {
    const service = freshService();

    service.create('Castelo', RED_DESIGN, 'block');

    expect(service.remove('custom-1')).toBeTrue();
    expect(freshService().blocks()).toEqual([]);
  });

  it('quando o aparelho não guarda, avisa e não mostra um bloco que sumiria ao recarregar', () => {
    const service = freshService();

    spyOn(Storage.prototype, 'setItem').and.throwError('cheio');
    spyOn(console, 'warn');

    expect(service.create('Castelo', RED_DESIGN, 'block')).toEqual({ type: 'storage-error' });
    expect(service.blocks()).toEqual([]);
  });

  it('guardado estragado não derruba nada: começa com a lista vazia', () => {
    localStorage.setItem(CUSTOM_BLOCKS_STORAGE_KEY, '{ isto não é JSON');
    spyOn(console, 'warn');

    expect(freshService().blocks()).toEqual([]);
  });
});

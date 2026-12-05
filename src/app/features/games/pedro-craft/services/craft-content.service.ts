import { inject, Injectable } from '@angular/core';

import { CraftCatalog } from '../content/craft-catalog';
import { CRAFT_CONTENT_GATEWAY } from '../content/craft-content.gateway';
import { withCustomBlocks } from '../content/custom-block-content';
import type { CraftContent } from '../models/content.model';
import { CustomBlocksService } from './custom-blocks.service';

/**
 * Conteúdo do PedroCraft, carregado uma vez por visita.
 *
 * As telas pedem o catálogo quantas vezes quiserem; a busca dos JSON
 * acontece só na primeira. Se ela falhar (sem internet, JSON quebrado), a
 * próxima tentativa busca de novo em vez de repetir o erro guardado.
 *
 * O catálogo, esse sim, é montado a cada pedido: os blocos pintados em
 * "Criar bloco" mudam durante a visita, e o mundo aberto depois de pintar já
 * precisa trazer o bloco novo.
 */
@Injectable({ providedIn: 'root' })
export class CraftContentService {
  private readonly gateway = inject(CRAFT_CONTENT_GATEWAY);
  private readonly customBlocks = inject(CustomBlocksService);
  private pending: Promise<CraftContent> | null = null;

  async load(): Promise<CraftCatalog> {
    this.pending ??= this.gateway.loadContent().catch((error: unknown) => {
      this.pending = null;
      throw error;
    });

    const content = await this.pending;

    return new CraftCatalog(withCustomBlocks(content, this.customBlocks.blocks()));
  }
}

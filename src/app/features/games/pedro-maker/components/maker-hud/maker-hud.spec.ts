import { TestBed } from '@angular/core/testing';

import { DEFAULT_LOOK, paletteFor } from '../../config/character.config';
import type { HudState } from '../../models/session.model';
import { MakerHud } from './maker-hud';

const HUD: HudState = {
  hearts: 2,
  maxHearts: 3,
  lives: 5,
  coins: 12,
  crystalsFound: 0,
  crystalsTotal: 0,
  coinFraction: 0,
  hasShield: false,
  keys: 0,
};

describe('Placar do Pedro Maker', () => {
  function render(hud: HudState, heroCount: number): HTMLElement {
    const fixture = TestBed.createComponent(MakerHud);
    const heroes = [paletteFor(DEFAULT_LOOK, 'pedro'), paletteFor(DEFAULT_LOOK, 'gui'), paletteFor(DEFAULT_LOOK, 'mario')];

    fixture.componentRef.setInput('hud', hud);
    fixture.componentRef.setInput('label', 'Fase 1');
    fixture.componentRef.setInput('heroes', heroes.slice(0, heroCount));
    fixture.detectChanges();

    return fixture.nativeElement as HTMLElement;
  }

  it('mostra a turma, o × e o número de vidas', () => {
    const host = render(HUD, 2);
    const lives = host.querySelector('.hud__lives')!;

    expect(lives.querySelectorAll('app-pedro-figure').length).toBe(2);
    expect(lives.querySelector('.hud__times')?.textContent).toBe('×');
    expect(lives.querySelector('.hud__lives-count')?.textContent?.trim()).toBe('5');
    expect(lives.getAttribute('aria-label')).toBe('5 vidas');
  });

  it('lê "1 vida" no singular', () => {
    const host = render({ ...HUD, lives: 1 }, 1);

    expect(host.querySelector('.hud__lives')?.getAttribute('aria-label')).toBe('1 vida');
  });

  it('mostra as moedas inteiras sem vírgula', () => {
    const pill = render(HUD, 1).querySelector('.hud__coins');

    expect(pill?.textContent).toContain('12');
    expect(pill?.textContent).not.toContain(',');
    expect(pill?.getAttribute('aria-label')).toBe('12 moedas');
  });

  it('mostra o décimo das Moedas Flor pequenas com vírgula, no mesmo contador', () => {
    const pill = render({ ...HUD, coinFraction: 3 }, 1).querySelector('.hud__coins');

    expect(pill?.textContent).toContain('12,3');
    expect(pill?.getAttribute('aria-label')).toBe('12,3 moedas');
  });

  it('lê "1 moeda" no singular', () => {
    expect(render({ ...HUD, coins: 1 }, 1).querySelector('.hud__coins')?.getAttribute('aria-label')).toBe('1 moeda');
  });
});

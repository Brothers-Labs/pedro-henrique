import { EDITOR_PIECES } from './object-catalog';
import { WARP_PIPE_PAIRS, warpPipeLook } from './warp-pipes.config';

describe('canos mágicos de A a H', () => {
  it('dá a cada letra a cara que o Pedro pediu', () => {
    expect(WARP_PIPE_PAIRS).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);
    expect(warpPipeLook('A').orientation).toBe('up');
    expect(warpPipeLook('B').orientation).toBe('down');
    expect(warpPipeLook('C').label).toBe('vermelho');
    expect(warpPipeLook('D').label).toBe('azul');
    expect(warpPipeLook('E').label).toBe('amarelo');
    expect(warpPipeLook('F').isGlass).toBeTrue();
    expect(warpPipeLook('G').orientation).toBe('right');
    expect(warpPipeLook('H').orientation).toBe('left');
  });

  it('só o cano F é de vidro, e as cores do C, D e E são diferentes do verde', () => {
    expect(WARP_PIPE_PAIRS.filter((pair) => warpPipeLook(pair).isGlass)).toEqual(['F']);

    const bodies = ['A', 'C', 'D', 'E', 'F'].map((pair) => warpPipeLook(pair).palette.body);

    expect(new Set(bodies).size).toBe(bodies.length);
  });

  it('mantém o cano verde de pé para pares com nome e cano sem letra', () => {
    expect(warpPipeLook('caverna')).toBe(warpPipeLook('A'));
    expect(warpPipeLook(null)).toBe(warpPipeLook('A'));
    expect(warpPipeLook(undefined)).toBe(warpPipeLook('A'));
    expect(warpPipeLook('toString')).toBe(warpPipeLook('A'));
  });

  it('põe os oito canos no editor, só com a palavra Cano e a cara no nome, sem a letra', () => {
    const pipes = EDITOR_PIECES.filter((piece) => piece.type === 'warp-pipe');

    expect(pipes.map((piece) => piece.label)).toEqual([
      'Cano normal',
      'Cano de cabeça pra baixo',
      'Cano vermelho',
      'Cano azul',
      'Cano amarelo',
      'Cano transparente',
      'Cano virado para a direita',
      'Cano virado para a esquerda',
    ]);
    expect(pipes.map((piece) => piece.properties?.pair)).toEqual([...WARP_PIPE_PAIRS]);
  });
});

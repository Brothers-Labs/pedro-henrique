import { type MusicNote, parseMusicNote } from '../../models/content.model';
import { loadTestCatalog } from '../../testing/craft-test-content';
import { blockMusicNote, musicNotePitch, musicNoteSeconds } from './music-notes';

const note = (label: string): MusicNote => {
  const parsed = parseMusicNote(label);

  if (!parsed) {
    throw new Error(`nota inválida no teste: ${label}`);
  }

  return parsed;
};

describe('Notas musicais do PedroCraft', () => {
  it('lê a figura, a letra e o acidente do label', () => {
    expect(parseMusicNote('eighth-c')).toEqual({ duration: 'eighth', letter: 'c', accidental: null, isHigh: false });
    expect(parseMusicNote('dotted-half-b')).toEqual({ duration: 'dotted-half', letter: 'b', accidental: null, isHigh: false });
    expect(parseMusicNote('half-f-sharp')).toEqual({ duration: 'half', letter: 'f', accidental: 'sharp', isHigh: false });
    expect(parseMusicNote('half-f-flat')).toEqual({ duration: 'half', letter: 'f', accidental: 'flat', isHigh: false });
    expect(parseMusicNote('whole-f-high')).toEqual({ duration: 'whole', letter: 'f', accidental: null, isHigh: true });
    expect(parseMusicNote('eighth-f-flat-high')).toEqual({ duration: 'eighth', letter: 'f', accidental: 'flat', isHigh: true });
  });

  it('recusa o que não é nota', () => {
    for (const label of ['', 'quarter', 'quarter-h', 'quarter-C', 'sixteenth-c', 'half-f-natural', 'dotted-quarter-c', 'half-f-sharp-flat', ' half-c', 'half-f-high-sharp', 'half-high']) {
      expect(parseMusicNote(label)).withContext(label).toBeNull();
    }
  });

  it('dá a altura MIDI na oitava do dó central, com o sustenido subindo e o bemol descendo meio tom, e a nota alta uma oitava acima', () => {
    expect(['c', 'd', 'e', 'f', 'g', 'a', 'b'].map((letter) => musicNotePitch(note(`quarter-${letter}`)))).toEqual([60, 62, 64, 65, 67, 69, 71]);
    expect(musicNotePitch(note('half-f-sharp'))).toBe(66);
    expect(musicNotePitch(note('half-f-flat'))).toBe(64);
    expect(musicNotePitch(note('quarter-c-flat'))).toBe(59);
    expect(musicNotePitch(note('quarter-f-high'))).toBe(77);
    expect(musicNotePitch(note('quarter-f-sharp-high'))).toBe(78);
  });

  it('cada figura dura o seu número de tempos, e o ponto alonga a nota pela metade', () => {
    const seconds = ['eighth', 'quarter', 'half', 'dotted-half', 'whole', 'dotted-whole'].map((duration) => musicNoteSeconds(note(`${duration}-c`)));

    expect(seconds).toEqual([0.25, 0.5, 1, 1.5, 2, 3]);
  });

  it('só os blocos de nota tocam', async () => {
    const catalog = await loadTestCatalog();

    expect(blockMusicNote(catalog.block('note-whole-a'))).toEqual({ duration: 'whole', letter: 'a', accidental: null, isHigh: false });
    expect(blockMusicNote(catalog.block('letter-a'))).toBeNull();
    expect(blockMusicNote(catalog.block('stone'))).toBeNull();
  });
});

import {
  type BlockDefinition,
  type MusicNote,
  type NoteAccidental,
  type NoteDuration,
  type NoteLetter,
  parseMusicNote,
} from '../../models/content.model';

/** As notas naturais na oitava do dó central, em números MIDI: o dó é o 60. */
const NATURAL_PITCHES: Readonly<Record<NoteLetter, number>> = { c: 60, d: 62, e: 64, f: 65, g: 67, a: 69, b: 71 };

const ACCIDENTAL_SEMITONES: Readonly<Record<NoteAccidental, number>> = { sharp: 1, flat: -1 };

const OCTAVE_SEMITONES = 12;

/** Quantos tempos cada figura dura, com a semínima valendo um tempo. */
const DURATION_BEATS: Readonly<Record<NoteDuration, number>> = {
  eighth: 0.5,
  quarter: 1,
  half: 2,
  'dotted-half': 3,
  whole: 4,
  'dotted-whole': 6,
};

/** 120 tempos por minuto: a colcheia é um toque curto e a semibreve pontuada ainda acaba em 3 segundos. */
const SECONDS_PER_BEAT = 0.5;

/** A altura da nota em número MIDI, com o sustenido, o bemol e a oitava de cima aplicados. */
export function musicNotePitch(note: MusicNote): number {
  const accidental = note.accidental ? ACCIDENTAL_SEMITONES[note.accidental] : 0;

  return NATURAL_PITCHES[note.letter] + accidental + (note.isHigh ? OCTAVE_SEMITONES : 0);
}

/** Quanto tempo a nota soa, em segundos. */
export function musicNoteSeconds(note: MusicNote): number {
  return DURATION_BEATS[note.duration] * SECONDS_PER_BEAT;
}

/** A nota que o bloco toca; `null` para os blocos que não são de nota. */
export function blockMusicNote(block: BlockDefinition): MusicNote | null {
  const face = block.textures.side;

  return face.detail === 'note' && face.label ? parseMusicNote(face.label) : null;
}

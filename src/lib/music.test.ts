/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Pruebas automatizadas del motor musical de LM.
 * Principio obligatorio #5: Implementar pruebas para las reglas del motor musical.
 */

import { describe, it, expect } from 'vitest';
import {
  createNote,
  noteToMidi,
  midiToNote,
  transposeNote,
  intervalBetween,
  buildScale,
  buildChord,
  transposeChord,
  transposeKey,
} from './music';

describe('createNote / noteToMidi / midiToNote', () => {
  it('C4 es MIDI 60', () => {
    expect(noteToMidi('C', 4)).toBe(60);
  });

  it('MIDI 60 es C4', () => {
    const { name, octave } = midiToNote(60);
    expect(name).toBe('C');
    expect(octave).toBe(4);
  });

  it('createNote devuelve nota con MIDI correcto', () => {
    const c = createNote('C', 4);
    expect(c.midi).toBe(60);
    expect(c.name).toBe('C');
    expect(c.octave).toBe(4);
  });

  it('Do central en latino', () => {
    const c = createNote('C', 4);
    expect(c.latinName).toBe('Do');
  });

  it('C#4 es MIDI 61', () => {
    expect(noteToMidi('C#', 4)).toBe(61);
  });

  it('Lanza error con nota inválida', () => {
    expect(() => noteToMidi('X' as any, 4)).toThrow();
  });
});

describe('transposeNote', () => {
  it('Transpone C4 un semitono arriba -> C#4', () => {
    const c = createNote('C', 4);
    const cSharp = transposeNote(c, 1);
    expect(cSharp.name).toBe('C#');
    expect(cSharp.octave).toBe(4);
  });

  it('Transpone B4 un semitono arriba -> C5', () => {
    const b = createNote('B', 4);
    const c5 = transposeNote(b, 1);
    expect(c5.name).toBe('C');
    expect(c5.octave).toBe(5);
  });

  it('Transpone C4 siete semitonos -> G4 (quinta justa)', () => {
    const c = createNote('C', 4);
    const g = transposeNote(c, 7);
    expect(g.name).toBe('G');
    expect(g.octave).toBe(4);
  });
});

describe('intervalBetween', () => {
  it('C -> E es tercera mayor (4 semitonos)', () => {
    const iv = intervalBetween(createNote('C', 4), createNote('E', 4));
    expect(iv.semitones).toBe(4);
    expect(iv.quality).toBe('major');
    expect(iv.number).toBe(3);
    expect(iv.name).toBe('tercera mayor');
    expect(iv.symbol).toBe('M3');
  });

  it('C -> G es quinta justa (7 semitonos)', () => {
    const iv = intervalBetween(createNote('C', 4), createNote('G', 4));
    expect(iv.semitones).toBe(7);
    expect(iv.quality).toBe('perfect');
    expect(iv.number).toBe(5);
    expect(iv.name).toBe('quinta justa');
    expect(iv.symbol).toBe('P5');
  });

  it('C -> C es unísono justo (0 semitonos)', () => {
    const iv = intervalBetween(createNote('C', 4), createNote('C', 4));
    expect(iv.semitones).toBe(0);
    expect(iv.quality).toBe('perfect');
    expect(iv.number).toBe(1);
    expect(iv.symbol).toBe('P1');
  });

  it('C -> Bb es séptima menor (10 semitonos)', () => {
    const iv = intervalBetween(createNote('C', 4), createNote('Bb', 4, 'C'));
    expect(iv.semitones).toBe(10);
    expect(iv.quality).toBe('minor');
    expect(iv.symbol).toBe('m7');
  });
});

describe('buildScale', () => {
  it('Escala de Do mayor tiene 7 notas y fórmula correcta', () => {
    const scale = buildScale('C', 'major', 4);
    expect(scale.root.name).toBe('C');
    expect(scale.type).toBe('major');
    expect(scale.notes.length).toBe(7);
    expect(scale.notes.map((n) => n.name)).toEqual([
      'C', 'D', 'E', 'F', 'G', 'A', 'B',
    ]);
    expect(scale.degrees).toEqual(['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']);
  });

  it('Escala de La menor natural', () => {
    const scale = buildScale('A', 'minor-natural', 4);
    expect(scale.notes.map((n) => n.name)).toEqual([
      'A', 'B', 'C', 'D', 'E', 'F', 'G',
    ]);
  });

  it('Escala de Re mayor tiene F# y C#', () => {
    const scale = buildScale('D', 'major', 4);
    expect(scale.notes.map((n) => n.name)).toEqual([
      'D', 'E', 'F#', 'G', 'A', 'B', 'C#',
    ]);
  });

  it('Escala de Fa mayor tiene Bb (contexto tonal)', () => {
    const scale = buildScale('F', 'major', 4);
    expect(scale.notes.map((n) => n.name)).toEqual([
      'F', 'G', 'A', 'Bb', 'C', 'D', 'E',
    ]);
  });
});

describe('buildChord', () => {
  it('Acorde C mayor: C E G', () => {
    const chord = buildChord('C', 'major', 4);
    expect(chord.name).toBe('C');
    expect(chord.type).toBe('major');
    expect(chord.notes.map((n) => n.name)).toEqual(['C', 'E', 'G']);
    expect(chord.symbol).toBe('C');
  });

  it('Acorde C menor: C Eb G (contexto tonal)', () => {
    const chord = buildChord('C', 'minor', 4);
    expect(chord.name).toBe('Cm');
    expect(chord.notes.map((n) => n.name)).toEqual(['C', 'Eb', 'G']);
    expect(chord.symbol).toBe('Cm');
  });

  it('Acorde Cmaj7: C E G B', () => {
    const chord = buildChord('C', 'maj7', 4);
    expect(chord.name).toBe('Cmaj7');
    expect(chord.notes.map((n) => n.name)).toEqual(['C', 'E', 'G', 'B']);
    expect(chord.symbol).toBe('CΔ7');
  });

  it('Acorde C7: C E G Bb (contexto tonal C)', () => {
    const chord = buildChord('C', '7', 4);
    expect(chord.notes.map((n) => n.name)).toEqual(['C', 'E', 'G', 'Bb']);
  });

  it('Acorde Dm7b5: D F Ab C (contexto tonal D)', () => {
    const chord = buildChord('D', 'm7b5', 4);
    expect(chord.name).toBe('Dm7b5');
    expect(chord.notes.map((n) => n.name)).toEqual(['D', 'F', 'Ab', 'C']);
  });

  it('Acorde Csus2: C D G', () => {
    const chord = buildChord('C', 'sus2', 4);
    expect(chord.notes.map((n) => n.name)).toEqual(['C', 'D', 'G']);
  });

  it('Acorde Cdim7: C Eb Gb Bbb (enarmónicamente A)', () => {
    const chord = buildChord('C', 'dim7', 4);
    expect(chord.name).toBe('Cdim7');
    expect(chord.notes.length).toBe(4);
  });
});

describe('transposeChord', () => {
  it('Transpone C mayor 7 semitonos -> G mayor', () => {
    const cmaj = buildChord('C', 'major', 4);
    const gmaj = transposeChord(cmaj, 7);
    expect(gmaj.root.name).toBe('G');
    expect(gmaj.type).toBe('major');
    expect(gmaj.notes.map((n) => n.name)).toEqual(['G', 'B', 'D']);
  });

  it('Mantiene el tipo de acorde al transponer', () => {
    const cmaj7 = buildChord('C', 'maj7', 4);
    const dmaj7 = transposeChord(cmaj7, 2);
    expect(dmaj7.type).toBe('maj7');
    expect(dmaj7.root.name).toBe('D');
  });
});

describe('transposeKey', () => {
  it('Transpone una nota de Do a Sol manteniendo el grado relativo', () => {
    const e = createNote('E', 4); // III de Do mayor
    const b = transposeKey(e, 'C', 'G'); // debería ser B (III de Sol mayor)
    expect(b.name).toBe('B');
  });
});

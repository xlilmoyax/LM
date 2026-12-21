/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Motor musical de LM — independiente de la interfaz gráfica.
 * Única fuente de verdad para cálculos musicales: notas, intervalos, escalas y acordes.
 *
 * Reglas:
 * - Una altura sonora puede tener varios nombres (enarmonía).
 * - El contexto tonal determina la escritura correcta (sostenido vs bemol).
 * - Todos los cálculos son determinísticos y verificables.
 */

import type { Note, Interval, Chord, Scale, NoteName, LatinNoteName, ChordType, ScaleType } from '../types';

/* ==================== TABLA DE NOTAS (cromática) ==================== */

/**
 * Secuencia cromática ascendente con nombres anglosajones preferidos (sostenidos).
 */
const CHROMATIC_SHARP: NoteName[] = [
  'C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B',
];

/**
 * Secuencia cromática ascendente con nombres latinos preferidos (sostenidos).
 */
const CHROMATIC_LATIN_SHARP: LatinNoteName[] = [
  'Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si',
];

/**
 * Secuencia cromática ascendente con bemoles (para contextos que lo requieren).
 */
const CHROMATIC_FLAT: NoteName[] = [
  'C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B',
];

const CHROMATIC_LATIN_FLAT: LatinNoteName[] = [
  'Do', 'Reb', 'Re', 'Mib', 'Mi', 'Fa', 'Solb', 'Sol', 'Lab', 'La', 'Sib', 'Si',
];

const SEMITONES_PER_OCTAVE = 12;

/* ==================== ENARMONÍA ==================== */

/**
 * Mapa de nombres enarmónicos equivalentes por altura (índice cromático 0-11).
 * Cada entrada: [nombre sostenido, nombre bemol].
 */
const ENHARMONIC_MAP: Record<number, [NoteName, NoteName]> = {
  0: ['C', 'C'],
  1: ['C#', 'Db'],
  2: ['D', 'D'],
  3: ['D#', 'Eb'],
  4: ['E', 'E'],
  5: ['F', 'F'],
  6: ['F#', 'Gb'],
  7: ['G', 'G'],
  8: ['G#', 'Ab'],
  9: ['A', 'A'],
  10: ['A#', 'Bb'],
  11: ['B', 'B'],
};

/* ==================== ARMADURAS DE CLAVE (KEY SIGNATURES) ==================== */

/**
 * Alteraciones por tonalidad mayor y su relativa menor.
 * flats: notas que se escriben con bemol en esa tonalidad.
 * sharps: notas que se escriben con sostenido en esa tonalidad.
 */
const KEY_SIGNATURES: Record<string, { flats: NoteName[]; sharps: NoteName[] }> = {
  C:  { flats: [], sharps: [] },
  G:  { flats: [], sharps: ['F#'] },
  D:  { flats: [], sharps: ['F#', 'C#'] },
  A:  { flats: [], sharps: ['F#', 'C#', 'G#'] },
  E:  { flats: [], sharps: ['F#', 'C#', 'G#', 'D#'] },
  B:  { flats: [], sharps: ['F#', 'C#', 'G#', 'D#', 'A#'] },
  'F#': { flats: [], sharps: ['F#', 'C#', 'G#', 'D#', 'A#', 'E#'] },
  'C#': { flats: [], sharps: ['F#', 'C#', 'G#', 'D#', 'A#', 'E#', 'B#'] },
  F:  { flats: ['Bb'], sharps: [] },
  'Bb': { flats: ['Bb', 'Eb'], sharps: [] },
  'Eb': { flats: ['Bb', 'Eb', 'Ab'], sharps: [] },
  'Ab': { flats: ['Bb', 'Eb', 'Ab', 'Db'], sharps: [] },
  'Db': { flats: ['Bb', 'Eb', 'Ab', 'Db', 'Gb'], sharps: [] },
  'Gb': { flats: ['Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb'], sharps: [] },
  'Cb': { flats: ['Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb', 'Fb'], sharps: [] },
};

/**
 * Nombres latinos de las notas base para armaduras.
 */
const LATIN_BASE: Partial<Record<NoteName, LatinNoteName>> = {
  C: 'Do', 'C#': 'Do#', Db: 'Reb', D: 'Re', 'D#': 'Re#', Eb: 'Mib', E: 'Mi',
  F: 'Fa', 'F#': 'Fa#', Gb: 'Solb', G: 'Sol', 'G#': 'Sol#', Ab: 'Lab',
  A: 'La', 'A#': 'La#', Bb: 'Sib', B: 'Si',
};

/**
 * Devuelve el nombre enarmónico correcto para una altura (índice cromático 0-11)
 * dado un contexto tonal. Si el contexto tiene bemoles y la nota está en ellos,
 * se usa el bemol; si tiene sostenidos y la nota está en ellos, se usa el
 * sostenido; si no, se usa el predeterminado (sostenido).
 */
export function resolveNoteName(index: number, keyContext?: NoteName): NoteName {
  const keySig = keyContext ? KEY_SIGNATURES[keyContext] : null;
  const [sharpName, flatName] = ENHARMONIC_MAP[index];

  // Si son iguales (C, D, E, F, G, A, B) no hay elección.
  if (sharpName === flatName) return sharpName;

  if (keySig?.flats.includes(flatName)) return flatName;
  if (keySig?.sharps.includes(sharpName)) return sharpName;

  // Predeterminado: sostenido.
  return sharpName;
}

/**
 * Obtiene el nombre latino de una nota dado su nombre anglosajón.
 */
export function latinNameOf(name: NoteName): LatinNoteName | undefined {
  return LATIN_BASE[name];
}

/* ==================== UTILIDADES DE NOTAS ==================== */

/**
 * Convierte un número MIDI a nombre de nota y octava.
 * Respetará el contexto tonal si se provee (keyContext).
 */
export function midiToNote(
  midi: number,
  keyContext?: NoteName,
): { name: NoteName; octave: number; index: number } {
  const index = ((midi % SEMITONES_PER_OCTAVE) + SEMITONES_PER_OCTAVE) % SEMITONES_PER_OCTAVE;
  const octave = Math.floor(midi / SEMITONES_PER_OCTAVE) - 1;
  return { name: resolveNoteName(index, keyContext), octave, index };
}

/**
 * Nombres de notas con alteraciones dobles (enarmónicamente equivalentes a notas naturales).
 * Se mapean a su índice cromático equivalente.
 */
const DOUBLE_ACCIDENTAL_TO_INDEX: Record<string, number> = {
  'E#': 5, // enarmónico a F
  'B#': 0, // enarmónico a C
  'Cb': 11, // enarmónico a B
  'Fb': 4, // enarmónico a E
};

/**
 * Convierte nombre de nota + octava a número MIDI.
 * Acepta nombres con sostenido, bemol y alteraciones dobles.
 */
export function noteToMidi(name: NoteName, octave: number = 4): number {
  const sharpIndex = CHROMATIC_SHARP.indexOf(name);
  const flatIndex = CHROMATIC_FLAT.indexOf(name);
  const doubleIndex = DOUBLE_ACCIDENTAL_TO_INDEX[name];
  const index = sharpIndex !== -1 ? sharpIndex : flatIndex !== -1 ? flatIndex : doubleIndex;
  if (index === undefined) throw new Error(`Nota no válida: ${name}`);
  return (octave + 1) * SEMITONES_PER_OCTAVE + index;
}

/**
 * Crea una Note a partir de nombre y octava, con contexto tonal opcional.
 */
export function createNote(name: NoteName, octave: number = 4, keyContext?: NoteName): Note {
  const midi = noteToMidi(name, octave);
  const index = ((midi % SEMITONES_PER_OCTAVE) + SEMITONES_PER_OCTAVE) % SEMITONES_PER_OCTAVE;
  const oct = Math.floor(midi / SEMITONES_PER_OCTAVE) - 1;
  const resolvedName = resolveNoteName(index, keyContext);
  const isFlat = CHROMATIC_FLAT.includes(resolvedName);
  const latinIndex = index;
  return {
    midi,
    name: resolvedName,
    latinName: isFlat ? CHROMATIC_LATIN_FLAT[latinIndex] : CHROMATIC_LATIN_SHARP[latinIndex],
    octave: oct,
    accidental: resolvedName.includes('#') ? 'sharp' : resolvedName.includes('b') ? 'flat' : 'natural',
    enharmonic: getEnharmonic(resolvedName),
  };
}

/**
 * Devuelve el nombre enarmónico más común de una nota.
 */
function getEnharmonic(name: NoteName): NoteName | undefined {
  const reverse: Record<string, NoteName> = {
    'C#': 'Db', 'Db': 'C#',
    'D#': 'Eb', 'Eb': 'D#',
    'F#': 'Gb', 'Gb': 'F#',
    'G#': 'Ab', 'Ab': 'G#',
    'A#': 'Bb', 'Bb': 'A#',
  };
  return reverse[name];
}

/**
 * Intervalos que, dentro de un acorde o escala diatónica, se escriben preferentemente
 * con bemol cuando existe la alternativa enarmónica (segunda menor, tercera menor,
 * quinta disminuida, sexta menor, séptima menor).
 */
const PREFER_FLAT_INTERVALS = new Set([1, 3, 6, 8, 10]);

/**
 * Resuelve el nombre de nota para un paso dado, respetando contexto tonal y la regla
 * de preferir bemol en intervalos menores/disminuidos (precisión musical).
 */
function resolveStepName(
  index: number,
  semitonesFromRoot: number,
  keyContext?: NoteName,
): NoteName {
  const [sharpName, flatName] = ENHARMONIC_MAP[index];

  // Si no hay alternativa enarmónica, devolver el nombre directo.
  if (sharpName === flatName) return sharpName;

  // Regla de precisión: intervalos menores/disminuidos se escriben con bemol.
  if (PREFER_FLAT_INTERVALS.has(semitonesFromRoot)) return flatName;

  // Contexto tonal (armadura de clave).
  const keySig = keyContext ? KEY_SIGNATURES[keyContext] : null;
  if (keySig?.flats.includes(flatName)) return flatName;
  if (keySig?.sharps.includes(sharpName)) return sharpName;

  // Predeterminado: sostenido.
  return sharpName;
}

/**
 * Transpone una nota por un número de semitonos.
 * Mantiene el contexto tonal si se provee y aplica regla de bemol para intervalos
 * menores/disminuidos cuando `preferFlat` es verdadero.
 */
export function transposeNote(
  note: Note,
  semitones: number,
  keyContext?: NoteName,
  preferFlat = false,
): Note {
  const newMidi = note.midi + semitones;
  const index = ((newMidi % SEMITONES_PER_OCTAVE) + SEMITONES_PER_OCTAVE) % SEMITONES_PER_OCTAVE;
  const octave = Math.floor(newMidi / SEMITONES_PER_OCTAVE) - 1;

  let name: NoteName;
  if (preferFlat) {
    name = resolveStepName(index, semitones, keyContext);
    // Crear la nota directamente con el nombre ya resuelto para evitar que
    // createNote lo vuelva a resolver (y lo sobreescriba con sostenido).
    return {
      midi: newMidi,
      name,
      latinName: latinNameOf(name),
      octave,
      accidental: name.includes('#') ? 'sharp' : name.includes('b') ? 'flat' : 'natural',
      enharmonic: getEnharmonic(name),
    };
  }

  name = resolveNoteName(index, keyContext);
  return createNote(name, octave, keyContext);
}

/* ==================== INTERVALOS ==================== */

/**
 * Tabla de intervalos simples (dentro de una octava) por semitonos.
 */
const SIMPLE_INTERVALS: Array<[number, 'perfect' | 'major' | 'minor' | 'augmented' | 'diminished', number, string, string]> = [
  [0, 'perfect', 1, 'unísono justo', 'P1'],
  [1, 'minor', 2, 'segunda menor', 'm2'],
  [1, 'augmented', 1, 'unísono aumentado', 'A1'],
  [2, 'major', 2, 'segunda mayor', 'M2'],
  [2, 'diminished', 3, 'tercera disminuida', 'd3'],
  [3, 'minor', 3, 'tercera menor', 'm3'],
  [3, 'augmented', 2, 'segunda aumentada', 'A2'],
  [4, 'major', 3, 'tercera mayor', 'M3'],
  [4, 'diminished', 4, 'cuarta disminuida', 'd4'],
  [5, 'perfect', 4, 'cuarta justa', 'P4'],
  [6, 'augmented', 4, 'cuarta aumentada', 'A4'],
  [6, 'diminished', 5, 'quinta disminuida', 'd5'],
  [7, 'perfect', 5, 'quinta justa', 'P5'],
  [8, 'minor', 6, 'sexta menor', 'm6'],
  [8, 'augmented', 5, 'quinta aumentada', 'A5'],
  [9, 'major', 6, 'sexta mayor', 'M6'],
  [10, 'minor', 7, 'séptima menor', 'm7'],
  [10, 'augmented', 6, 'sexta aumentada', 'A6'],
  [11, 'major', 7, 'séptima mayor', 'M7'],
  [11, 'diminished', 8, 'octava disminuida', 'd8'],
  [12, 'perfect', 8, 'octava justa', 'P8'],
];

/**
 * Calcula el intervalo entre dos notas (distancia en semitonos).
 */
export function intervalBetween(from: Note, to: Note): Interval {
  let semitones = to.midi - from.midi;
  while (semitones < 0) semitones += SEMITONES_PER_OCTAVE;
  while (semitones > 12) semitones -= SEMITONES_PER_OCTAVE;

  const entry = SIMPLE_INTERVALS.find(([s]) => s === semitones);
  if (!entry) throw new Error(`No se pudo determinar el intervalo para ${semitones} semitonos.`);

  const [s, quality, number, name, symbol] = entry;
  return { semitones: s, quality, number, name, symbol };
}

/**
 * Devuelve el nombre legible de un intervalo dado sus semitonos.
 */
export function intervalName(semitones: number): string {
  const entry = SIMPLE_INTERVALS.find(([s]) => s === semitones);
  return entry ? entry[3] : `${semitones} semitonos`;
}

/* ==================== ESCALAS ==================== */

/**
 * Fórmulas interválicas (en semitonos desde la tónica) por tipo de escala.
 */
const SCALE_FORMULAS: Record<ScaleType, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  'minor-natural': [0, 2, 3, 5, 7, 8, 10],
  'minor-harmonic': [0, 2, 3, 5, 7, 8, 11],
  'minor-melodic': [0, 2, 3, 5, 7, 9, 11],
  'pentatonic-major': [0, 2, 4, 7, 9],
  'pentatonic-minor': [0, 3, 5, 7, 10],
  blues: [0, 3, 5, 6, 7, 10],
  chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  'whole-tone': [0, 2, 4, 6, 8, 10],
  diminished: [0, 2, 3, 5, 6, 8, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  locrian: [0, 1, 3, 5, 6, 8, 10],
  ionian: [0, 2, 4, 5, 7, 9, 11],
};

const SCALE_DEGREES: Record<ScaleType, string[]> = {
  major: ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'],
  'minor-natural': ['I', 'II', 'bIII', 'IV', 'V', 'bVI', 'bVII'],
  'minor-harmonic': ['I', 'II', 'bIII', 'IV', 'V', 'bVI', 'VII'],
  'minor-melodic': ['I', 'II', 'bIII', 'IV', 'V', 'VI', 'VII'],
  'pentatonic-major': ['I', 'II', 'III', 'V', 'VI'],
  'pentatonic-minor': ['I', 'bIII', 'IV', 'V', 'bVII'],
  blues: ['I', 'bIII', 'IV', 'bV', 'V', 'bVII'],
  chromatic: ['I', 'bII', 'II', 'bIII', 'III', 'IV', 'bV', 'V', 'bVI', 'VI', 'bVII', 'VII'],
  'whole-tone': ['I', 'II', 'III', '#IV', '#V', '#VI'],
  diminished: ['I', 'II', 'bIII', 'IV', 'bV', '#V', 'VI', 'VII'],
  dorian: ['I', 'II', 'bIII', 'IV', 'V', 'VI', 'bVII'],
  phrygian: ['I', 'bII', 'bIII', 'IV', 'V', 'bVI', 'bVII'],
  lydian: ['I', 'II', 'III', '#IV', 'V', 'VI', 'VII'],
  mixolydian: ['I', 'II', 'III', 'IV', 'V', 'VI', 'bVII'],
  aeolian: ['I', 'II', 'bIII', 'IV', 'V', 'bVI', 'bVII'],
  locrian: ['I', 'bII', 'bIII', 'IV', 'bV', 'bVI', 'bVII'],
  ionian: ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'],
};

/**
 * Construye una escala a partir de tónica y tipo.
 * Respetará el contexto tonal de la tónica para la escritura enarmónica.
 */
export function buildScale(root: NoteName, type: ScaleType, octave: number = 4): Scale {
  const rootNote = createNote(root, octave, root);
  const semitones = SCALE_FORMULAS[type];
  const degrees = SCALE_DEGREES[type];
  const notes: Note[] = semitones.map((s) => transposeNote(rootNote, s, root, true));

  return {
    root: rootNote,
    type,
    formula: semitones.map((s) => ({
      semitones: s,
      quality: 'perfect' as const,
      number: 1,
      name: '',
      symbol: '',
    })),
    notes,
    degrees,
    chords: [],
  };
}

/**
 * Armoniza una escala: devuelve los acordes diatónicos sobre cada grado.
 */
export function harmonizeScale(scale: Scale): Chord[] {
  const chords: Chord[] = [];
  const n = scale.notes.length;

  for (let i = 0; i < n; i++) {
    const root = scale.notes[i];
    const third = scale.notes[(i + 2) % n];
    const fifth = scale.notes[(i + 4) % n];
    const seventh = scale.notes[(i + 6) % n];

    const notes = [root, third, fifth, seventh];
    const chord = buildChordFromNotes(root, notes);
    chords.push(chord);
  }

  return chords;
}

/* ==================== ACORDES ==================== */

/**
 * Fórmulas interválicas (semitonos desde la raíz) por tipo de acorde.
 */
const CHORD_FORMULAS: Record<ChordType, number[]> = {
  major: [0, 4, 7],
  minor: [0, 3, 7],
  diminished: [0, 3, 6],
  augmented: [0, 4, 8],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  '7': [0, 4, 7, 10],
  maj7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
  'm7b5': [0, 3, 6, 10],
  dim7: [0, 3, 6, 9],
  '9': [0, 4, 7, 10, 14],
  'maj9': [0, 4, 7, 11, 14],
  'm9': [0, 3, 7, 10, 14],
  '11': [0, 4, 7, 10, 14, 17],
  '13': [0, 4, 7, 10, 14, 17, 21],
  altered: [0, 4, 7, 10, 13, 14],
};

const CHORD_NAMES: Record<ChordType, (root: string) => string> = {
  major: (r) => `${r}`,
  minor: (r) => `${r}m`,
  diminished: (r) => `${r}dim`,
  augmented: (r) => `${r}aug`,
  sus2: (r) => `${r}sus2`,
  sus4: (r) => `${r}sus4`,
  '7': (r) => `${r}7`,
  maj7: (r) => `${r}maj7`,
  m7: (r) => `${r}m7`,
  'm7b5': (r) => `${r}m7b5`,
  dim7: (r) => `${r}dim7`,
  '9': (r) => `${r}9`,
  'maj9': (r) => `${r}maj9`,
  'm9': (r) => `${r}m9`,
  '11': (r) => `${r}11`,
  '13': (r) => `${r}13`,
  altered: (r) => `${r}alt`,
};

const CHORD_SYMBOLS: Record<ChordType, (root: string) => string> = {
  major: (r) => r,
  minor: (r) => `${r}m`,
  diminished: (r) => `${r}°`,
  augmented: (r) => `${r}+`,
  sus2: (r) => `${r}sus2`,
  sus4: (r) => `${r}sus4`,
  '7': (r) => `${r}7`,
  maj7: (r) => `${r}Δ7`,
  m7: (r) => `${r}m7`,
  'm7b5': (r) => `${r}ø7`,
  dim7: (r) => `${r}°7`,
  '9': (r) => `${r}9`,
  'maj9': (r) => `${r}Δ9`,
  'm9': (r) => `${r}m9`,
  '11': (r) => `${r}11`,
  '13': (r) => `${r}13`,
  altered: (r) => `${r}alt`,
};

/**
 * Construye un acorde a partir de tónica y tipo.
 * Usa el contexto tonal de la tónica para escribir bien (ej. Cm → C Eb G, no C D# G).
 */
export function buildChord(root: NoteName, type: ChordType, octave: number = 4, inversion: number = 0): Chord {
  const rootNote = createNote(root, octave, root);
  const semitones = CHORD_FORMULAS[type];
  const notes = semitones.map((s) => transposeNote(rootNote, s, root, true));

  const formula: Interval[] = semitones.map((s) => ({
    semitones: s,
    quality: 'perfect' as const,
    number: 1,
    name: intervalName(s),
    symbol: '',
  }));

  const invNotes = [...notes];
  for (let k = 0; k < inversion; k++) {
    const first = invNotes.shift();
    if (first) invNotes.push(transposeNote(first, 12, root));
  }

  const name = CHORD_NAMES[type](root);
  const symbol = CHORD_SYMBOLS[type](root);

  return {
    root: rootNote,
    type,
    formula,
    notes: invNotes,
    inversion,
    voicing: 'closed',
    name,
    symbol,
  };
}

/**
 * Construye un acorde a partir de una lista de notas (detecta tipo aproximado).
 */
export function buildChordFromNotes(root: Note, notes: Note[]): Chord {
  const intervals = notes.map((n) => intervalBetween(root, n).semitones).sort((a, b) => a - b);
  const semitoneSet = intervals.join(',');

  let type: ChordType = 'major';
  for (const [t, formula] of Object.entries(CHORD_FORMULAS) as [ChordType, number[]][]) {
    if (formula.join(',') === semitoneSet) {
      type = t;
      break;
    }
  }

  return buildChord(root.name as NoteName, type, root.octave, 0);
}

/**
 * Transpone un acorde por un número de semitonos.
 */
export function transposeChord(chord: Chord, semitones: number): Chord {
  const newRoot = transposeNote(chord.root, semitones, chord.root.name);
  return buildChord(newRoot.name as NoteName, chord.type, newRoot.octave, chord.inversion);
}

/* ==================== TRANSPOSICIÓN DE TONALIDAD ==================== */

/**
 * Transpone una nota de una tonalidad origen a una destino manteniendo el grado.
 */
export function transposeKey(note: Note, fromKey: NoteName, toKey: NoteName): Note {
  const fromMidi = noteToMidi(fromKey, note.octave);
  const toMidi = noteToMidi(toKey, note.octave);
  const shift = toMidi - fromMidi;
  return transposeNote(note, shift, toKey);
}

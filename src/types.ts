/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Tipos de dominio para LM — Plataforma de teoría musical, acordes y armonía.
 * Única fuente de verdad para la representación musical.
 */

/* ==================== PANTALLAS ==================== */

export type Screen =
  | 'home'
  | 'notas-intervalos'
  | 'acordes'
  | 'escalas'
  | 'circulo-quintas'
  | 'progresiones'
  | 'analizador'
  | 'transpositor'
  | 'entrenamiento'
  | 'academia'
  | 'login'
  | 'registro'
  | 'perfil';

/* ==================== NOTAS ==================== */

export type NoteName =
  | 'C' | 'C#' | 'Db' | 'D' | 'D#' | 'Eb' | 'E' | 'F' | 'F#' | 'Gb' | 'G' | 'G#' | 'Ab' | 'A' | 'A#' | 'Bb' | 'B'
  | 'E#' | 'B#' | 'Cb' | 'Fb';

export type LatinNoteName =
  | 'Do' | 'Do#' | 'Reb' | 'Re' | 'Re#' | 'Mib' | 'Mi' | 'Fa' | 'Fa#' | 'Solb' | 'Sol' | 'Sol#' | 'Lab' | 'La' | 'La#' | 'Sib' | 'Si';

export type Accidental = 'natural' | 'sharp' | 'flat' | 'double-sharp' | 'double-flat';

export interface Note {
  /** Altura sonora en notación MIDI (0-127). */
  midi: number;
  /** Nombre anglosajón (ej. C, C#, Db, D...). */
  name: NoteName;
  /** Nombre latino (ej. Do, Do#, Reb, Re...). Puede no existir para notas con alteraciones dobles. */
  latinName?: LatinNoteName;
  /** Octava (ej. 4 para Do central). */
  octave: number;
  /** Alteración de la nota. */
  accidental: Accidental;
  /** Nombre enarmónico equivalente (opcional). */
  enharmonic?: NoteName;
}

export interface NoteInput {
  name: NoteName;
  octave?: number;
}

/* ==================== INTERVALOS ==================== */

export type IntervalQuality = 'perfect' | 'major' | 'minor' | 'augmented' | 'diminished';

export interface Interval {
  /** Distancia en semitonos desde la nota base. */
  semitones: number;
  /** Calidad del intervalo. */
  quality: IntervalQuality;
  /** Número del intervalo (1 = unísono, 2 = segunda, ... 8 = octava, >8 compuesto). */
  number: number;
  /** Nombre legible (ej. "tercera mayor", "quinta justa"). */
  name: string;
  /** Nombre corto (ej. "M3", "P5"). */
  symbol: string;
}

/* ==================== ACORDES ==================== */

export type ChordType =
  | 'major' | 'minor' | 'diminished' | 'augmented'
  | 'sus2' | 'sus4'
  | '7' | 'maj7' | 'm7' | 'm7b5' | 'dim7'
  | '9' | 'maj9' | 'm9'
  | '11' | '13'
  | 'altered';

export type Voicing = 'open' | 'closed';

export interface Chord {
  root: Note;
  type: ChordType;
  /** Fórmulas interválicas desde la raíz. */
  formula: Interval[];
  /** Notas que lo componen. */
  notes: Note[];
  /** Inversión: 0 = posición fundamental, 1 = primera, etc. */
  inversion: number;
  /** Posición abierta o cerrada. */
  voicing: Voicing;
  /** Nombre completo del acorde. */
  name: string;
  /** Cifrado (americano o latino según configuración). */
  symbol: string;
}

/* ==================== ESCALAS ==================== */

export type ScaleType =
  | 'major'
  | 'minor-natural'
  | 'minor-harmonic'
  | 'minor-melodic'
  | 'pentatonic-major'
  | 'pentatonic-minor'
  | 'blues'
  | 'chromatic'
  | 'whole-tone'
  | 'diminished'
  | 'dorian'
  | 'phrygian'
  | 'lydian'
  | 'mixolydian'
  | 'aeolian'
  | 'locrian'
  | 'ionian';

export interface Scale {
  root: Note;
  type: ScaleType;
  /** Fórmula interválica de la escala. */
  formula: Interval[];
  /** Notas de la escala. */
  notes: Note[];
  /** Grados (I, II, III...). */
  degrees: string[];
  /** Acordes que se pueden construir sobre cada grado. */
  chords: Chord[];
}

/* ==================== PROGRESIONES ==================== */

export interface ProgressionChord {
  id: string;
  chord: Chord;
  romanNumeral: string;      // I, II, V7, etc.
  function?: string;         // T, S, D, etc.
  inversion?: number;
  durationBeats?: number;
}

export interface Progression {
  id: string;
  key: Note;                 // tonalidad
  name: string;
  chords: ProgressionChord[];
  createdAt: string;
  updatedAt: string;
}

/* ==================== USUARIO ==================== */

export type UserLevel = 'beginner' | 'intermediate' | 'advanced';
export type Membership = 'gold' | 'plata' | 'bronce' | 'ninguno';

export interface RegisteredUser {
  id: string;
  fullname: string;
  email: string;
  level: UserLevel;
  membership: Membership;
  createdAt: string;
  favoriteChords?: string[];       // IDs de acordes favoritos
  savedProgressions?: string[];    // IDs de progresiones guardadas
}

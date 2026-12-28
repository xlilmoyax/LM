/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Contratos y tipos del motor MusicXML LM — ETAPA 4.5.
 *
 * Este módulo es independiente de React, VexFlow y de la interfaz.
 * El modelo LM (`ScoreDocument`) sigue siendo la única fuente de verdad.
 */

import type {
  Articulation,
  Clef,
  DynamicMark,
  KeySignatureNotation,
  NoteValue,
  TempoMark,
  TimeSignatureNotation,
} from '../music-notation';
import type { ScoreDocument, ScoreDocumentLayout } from '../music-notation/score-document';

/* ==================== VERSIONES ================== */

export const MUSICXML_ENGINE_VERSION = '4.5.0';
export const MUSICXML_DEFAULT_VERSION = '4.0';

/* ==================== LÍMITES DE SEGURIDAD ================== */

export interface MusicXmlLimits {
  /** Tamaño máximo del texto XML en caracteres. */
  maxInputChars: number;
  /** Número máximo de elementos XML. */
  maxElements: number;
  /** Profundidad máxima del árbol XML. */
  maxDepth: number;
  /** Número máximo de compases por parte. */
  maxMeasuresPerPart: number;
  /** Número máximo de notas (incluidos acordes) por documento. */
  maxNotes: number;
  /** Número máximo de advertencias acumuladas. */
  maxWarnings: number;
}

export const MUSICXML_DEFAULT_LIMITS: MusicXmlLimits = {
  maxInputChars: 2_000_000,
  maxElements: 50_000,
  maxDepth: 64,
  maxMeasuresPerPart: 2_000,
  maxNotes: 50_000,
  maxWarnings: 500,
};

/* ==================== ERRORES Y ADVERTENCIAS ================== */

export type MusicXmlErrorCode =
  | 'EMPTY_INPUT'
  | 'INPUT_TOO_LARGE'
  | 'MXL_NOT_SUPPORTED'
  | 'UNSAFE_XML_DOCTYPE'
  | 'ENTITY_EXPANSION_BLOCKED'
  | 'EXTERNAL_REFERENCE_BLOCKED'
  | 'PROCESSING_INSTRUCTION_BLOCKED'
  | 'UNSAFE_XML_CONSTRUCT'
  | 'INVALID_CHARACTERS'
  | 'XML_DEPTH_LIMIT'
  | 'XML_ELEMENT_LIMIT'
  | 'XML_MALFORMED'
  | 'INVALID_ROOT'
  | 'UNSUPPORTED_SCORETIMEWISE'
  | 'MISSING_PART_LIST'
  | 'MISSING_PART'
  | 'INVALID_MEASURE'
  | 'INVALID_NOTE'
  | 'INVALID_DIVISIONS'
  | 'UNSUPPORTED_CLEF'
  | 'UNSUPPORTED_KEY_SIGNATURE'
  | 'UNSUPPORTED_TIME_SIGNATURE'
  | 'UNSUPPORTED_NOTE_VALUE'
  | 'UNSUPPORTED_ALTERATION'
  | 'UNSUPPORTED_TUPLET'
  | 'UNSUPPORTED_GRACE_NOTE'
  | 'UNSUPPORTED_CUE_NOTE'
  | 'UNSUPPORTED_UNPITCHED'
  | 'UNSUPPORTED_DURATION'
  | 'MEASURE_LIMIT_EXCEEDED'
  | 'NOTE_LIMIT_EXCEEDED'
  | 'INVALID_SCORE_DOCUMENT'
  | 'UNREPRESENTABLE_DIVISION'
  | 'UNREPRESENTABLE_DURATION'
  | 'EXPORT_FAILED';

export type MusicXmlWarningCode =
  | 'DEFAULT_ATTRIBUTES_APPLIED'
  | 'UNSUPPORTED_ELEMENT'
  | 'UNSUPPORTED_ATTRIBUTE'
  | 'UNSUPPORTED_DIRECTION'
  | 'UNSUPPORTED_DYNAMIC'
  | 'UNSUPPORTED_ARTICULATION'
  | 'UNSUPPORTED_TEMPO'
  | 'UNSUPPORTED_BEAM'
  | 'UNSUPPORTED_BARLINE'
  | 'UNSUPPORTED_REPEAT'
  | 'UNSUPPORTED_ENDING'
  | 'UNSUPPORTED_CLEF_CHANGE'
  | 'UNSUPPORTED_KEY_CHANGE'
  | 'UNSUPPORTED_TIME_CHANGE'
  | 'UNSUPPORTED_MID_MEASURE_ATTRIBUTE'
  | 'PICKUP_MEASURE_PRESERVED_AS_INCOMPLETE'
  | 'MEASURE_NUMBER_REINDEXED'
  | 'MEASURE_COUNT_MISMATCH'
  | 'MEASURE_REST_NORMALIZED'
  | 'IMPLICIT_REST_INSERTED'
  | 'TUPLET_INFERRED_FROM_TIME_MODIFICATION'
  | 'BEAM_GROUPING_NORMALIZED'
  | 'TIE_NOTATION_MISMATCH'
  | 'UNRESOLVED_TIE'
  | 'TIE_PITCH_MISMATCH'
  | 'UNSUPPORTED_SLUR'
  | 'SLUR_UNMATCHED'
  | 'TIE_IN_CHORD_PARTIAL'
  | 'ACCIDENTAL_MISMATCH'
  | 'DIRECTION_WITHOUT_EVENT'
  | 'CHORD_SYMBOL_NOT_EXPORTED'
  | 'TEMPO_FIELD_NOT_EXPORTED'
  | 'VOICE_DISPLAY_NOT_EXPORTED'
  | 'LAYOUT_NOT_EXPORTED'
  | 'TIE_CROSS_SYSTEM_NOT_REPRESENTABLE'
  | 'PICKUP_FLAG_NOT_EXPLICIT'
  | 'FORWARD_GAP_EXPORTED'
  | 'INFERRED_WRITTEN_VALUE'
  | 'METADATA_NOT_EXPORTED'
  | 'UNSUPPORTED_MARKING_NOT_EXPORTED'
  | 'WARNING_LIMIT_REACHED';

export interface MusicXmlErrorDetails {
  [key: string]: unknown;
}

export interface MusicXmlWarning {
  code: MusicXmlWarningCode;
  message: string;
  partId?: string;
  measureNumber?: number;
  staffNumber?: number;
  eventId?: string;
  element?: string;
  originalMeasureNumber?: string;
}

export interface MusicXmlUnsupportedFeature {
  element: string;
  description: string;
  partId?: string;
  measureNumber?: number;
  originalMeasureNumber?: string;
  staffNumber?: number;
}

/* ==================== METADATOS DE DOCUMENTO ================== */

export interface MusicXmlInstrumentMetadata {
  id: string;
  name: string;
}

export interface MusicXmlPartMetadata {
  id: string;
  name: string;
  abbreviation?: string;
  /** Identificadores de pentagrama LM asociados a esta parte. */
  staffIds: string[];
  instruments: MusicXmlInstrumentMetadata[];
}

export interface MusicXmlDocumentMetadata {
  title?: string;
  composer?: string;
  sourceVersion?: string;
  parts: MusicXmlPartMetadata[];
  /** Números de compás originales de MusicXML, en orden. */
  originalMeasureNumbers?: string[];
}

/* ==================== MODELO RAW (PARSER) ================== */

export interface RawMusicXmlUnsupported {
  element: string;
  context: string;
  partId?: string;
  originalMeasureNumber?: string;
  staffNumber?: number;
}

export interface RawMusicXmlScore {
  version?: string;
  workTitle?: string;
  movementTitle?: string;
  composer?: string;
  partList: RawMusicXmlPartList;
  parts: RawMusicXmlPart[];
  unsupported: RawMusicXmlUnsupported[];
}

export interface RawMusicXmlPartList {
  parts: RawScorePart[];
  groups: RawPartGroup[];
}

export interface RawScorePart {
  id: string;
  name: string;
  abbreviation?: string;
  instruments: RawScoreInstrument[];
}

export interface RawScoreInstrument {
  id: string;
  name: string;
}

export interface RawPartGroup {
  type: string;
  number?: string;
  symbol?: string;
  barline?: string;
}

export interface RawMusicXmlPart {
  id: string;
  measures: RawMusicXmlMeasure[];
}

export interface RawMusicXmlMeasure {
  number: string;
  implicit: boolean;
  elements: RawMeasureElement[];
}

export type RawMeasureElement =
  | RawAttributesElement
  | RawNoteElement
  | RawBackupForwardElement
  | RawDirectionElement
  | RawBarlineElement;

export interface RawAttributesElement {
  kind: 'attributes';
  divisions?: number;
  keys: RawKeyChange[];
  time?: RawTimeChange;
  staves?: number;
  clefs: RawClefChange[];
  hasTranspose: boolean;
}

export interface RawKeyChange {
  fifths?: number;
  mode?: string;
  staffNumber?: number;
  nonTraditional: boolean;
}

export interface RawTimeChange {
  beats: string;
  beatType: number;
  staffNumber?: number;
  symbol?: string;
  senzaMisura: boolean;
}

export interface RawClefChange {
  sign: string;
  line?: number;
  staffNumber?: number;
  octaveChange?: number;
}

export interface RawNotePitch {
  step: string;
  alter?: number;
  octave: number;
}

export type RawNoteContent =
  | { kind: 'pitch'; pitch: RawNotePitch }
  | { kind: 'rest'; measureRest: boolean }
  | { kind: 'unpitched' };

export interface RawTimeModification {
  actualNotes: number;
  normalNotes: number;
}

export interface RawTupletMarker {
  type: 'start' | 'stop';
  number?: string;
  bracket?: boolean;
  showNumber?: string;
}

export interface RawSlurMarker {
  type: 'start' | 'stop';
  number?: string;
  placement?: string;
}

export interface RawBeamValue {
  number: number;
  value: string;
}

export interface RawNoteElement {
  kind: 'note';
  content: RawNoteContent;
  grace: boolean;
  cue: boolean;
  chord: boolean;
  duration?: number;
  voice?: string;
  type?: string;
  dots: number;
  accidental?: string;
  timeModification?: RawTimeModification;
  staff?: number;
  chordTieStarts: boolean;
  chordTieStops: boolean;
  tiedStarts: boolean;
  tiedStops: boolean;
  beams: RawBeamValue[];
  slurs: RawSlurMarker[];
  tuplets: RawTupletMarker[];
  articulations: string[];
  fermata: boolean;
  hasLyric: boolean;
  hasOrnaments: boolean;
  hasTechnical: boolean;
  hasStem: boolean;
  hasNotehead: boolean;
  hasPlay: boolean;
  hasInstrument: boolean;
  otherUnsupported: string[];
}

export interface RawBackupForwardElement {
  kind: 'backup' | 'forward';
  duration: number;
}

export interface RawDynamicsDirection {
  kind: 'dynamics';
  values: string[];
  otherText?: string;
}

export interface RawMetronomeDirection {
  kind: 'metronome';
  beatUnit: string;
  beatUnitDots: number;
  perMinute: number;
  parentheses?: boolean;
}

export interface RawWordsDirection {
  kind: 'words';
  text: string;
}

export interface RawOtherDirection {
  kind: 'other';
  name: string;
  text?: string;
}

export type RawDirectionType =
  | RawDynamicsDirection
  | RawMetronomeDirection
  | RawWordsDirection
  | RawOtherDirection;

export interface RawDirectionElement {
  kind: 'direction';
  placement?: string;
  staff?: number;
  offset?: number;
  voice?: string;
  types: RawDirectionType[];
  soundTempo?: number;
  hasUnsupportedSound: boolean;
}

export interface RawBarlineElement {
  kind: 'barline';
  location: string;
  barStyle?: string;
  repeat?: { direction: string; times?: number };
  ending?: { number: string; type: string };
  hasSegnoOrCoda: boolean;
}

/* ==================== MODELO NORMALIZADO ================== */

export interface NormalizedPitch {
  step: string;
  alter: number;
  octave: number;
  accidentalPrinted?: string;
  tieStart: boolean;
  tieStop: boolean;
  articulations: string[];
  fermata: boolean;
}

export interface NormalizedNoteEvent {
  kind: 'note' | 'rest';
  startBeat: number;
  durationBeats: number;
  writtenValue: NoteValue;
  dots: number;
  /** Número de puntillos tal como aparecía en MusicXML (para diagnóstico). */
  pitches: NormalizedPitch[];
  tuplet?: { actualNotes: number; normalNotes: number };
  beams: RawBeamValue[];
  slurs: RawSlurMarker[];
  tupletMarkers: RawTupletMarker[];
  voiceLabel: string;
}

export interface NormalizedTupletGroup {
  markerNumber?: string;
  events: number[];
  actualNotes: number;
  normalNotes: number;
  baseValue: NoteValue;
  dots: number;
  inferred: boolean;
}

export interface NormalizedVoiceMeasure {
  xmlVoice: string;
  events: NormalizedNoteEvent[];
  tupletGroups: NormalizedTupletGroup[];
}

export interface NormalizedStaffMeasure {
  staffNumber: number;
  voices: NormalizedVoiceMeasure[];
}

export interface NormalizedKeyTimeClefChange {
  key?: KeySignatureNotation;
  time?: TimeSignatureNotation;
  clef?: Clef;
}

export interface NormalizedDirection {
  positionBeat: number;
  staffNumber: number;
  voiceLabel?: string;
  placement?: string;
  dynamic?: DynamicMark;
  tempo?: TempoMark;
  words?: string;
  unsupported?: string[];
}

export interface NormalizedBarline {
  location: string;
  barStyle?: string;
  repeat?: { direction: string; times?: number };
  ending?: { number: string; type: string };
}

export interface NormalizedMeasure {
  index: number;
  number: number;
  originalNumber: string;
  implicit: boolean;
  staves: NormalizedStaffMeasure[];
  /** Cambios de atributos solicitados por pentagrama (música XML). */
  attributeChanges: Array<{ staffNumber: number; change: NormalizedKeyTimeClefChange }>;
  directions: NormalizedDirection[];
  barlines: NormalizedBarline[];
}

export interface NormalizedPartStaff {
  staffNumber: number;
  id: string;
  name: string;
  clef: Clef;
  keySignature: KeySignatureNotation;
  timeSignature: TimeSignatureNotation;
}

export interface NormalizedPart {
  id: string;
  name: string;
  abbreviation?: string;
  instruments: MusicXmlInstrumentMetadata[];
  staves: NormalizedPartStaff[];
  measures: NormalizedMeasure[];
}

export interface NormalizedMusicXmlScore {
  metadata: MusicXmlDocumentMetadata;
  parts: NormalizedPart[];
  warnings: MusicXmlWarning[];
  unsupportedFeatures: MusicXmlUnsupportedFeature[];
  /** Indica que se perdió o transformó información musical no trivial. */
  hasUnsupportedLoss: boolean;
}

/* ==================== RESULTADOS DE IMPORTACIÓN / EXPORTACIÓN ================== */

export interface ImportMusicXmlOptions {
  fileName?: string;
  limits?: Partial<MusicXmlLimits>;
  layout?: ScoreDocumentLayout;
}

export interface MusicXmlStats {
  parts: number;
  staves: number;
  measures: number;
  voices: number;
  events: number;
  notes: number;
  rests: number;
  chords: number;
  ties: number;
  slurs: number;
  tuplets: number;
  dynamics: number;
  articulations: number;
  tempoMarks: number;
}

export interface MusicXmlImportResult {
  document: ScoreDocument;
  metadata: MusicXmlDocumentMetadata;
  warnings: MusicXmlWarning[];
  unsupportedFeatures: MusicXmlUnsupportedFeature[];
  stats: MusicXmlStats;
  sourceFormat: 'musicxml' | 'xml';
  hasUnsupportedLoss: boolean;
}

export interface ExportMusicXmlOptions {
  metadata?: MusicXmlDocumentMetadata;
  encodingDate?: string;
  musicXmlVersion?: string;
  layout?: ScoreDocumentLayout;
}

export interface MusicXmlExportResult {
  xml: string;
  warnings: MusicXmlWarning[];
  unsupportedFeatures: MusicXmlUnsupportedFeature[];
  stats: MusicXmlStats;
  divisionsByPart: Record<string, number>;
}

/* ==================== ROUND-TRIP ================== */

export interface ScoreComparisonResult {
  equivalent: boolean;
  differences: string[];
}

/* ==================== RESULTADO INTERNO DE NORMALIZACIÓN ================== */

export interface MusicXmlParseOutcome {
  score: RawMusicXmlScore;
  limits: MusicXmlLimits;
}

export interface ExportNotePayload {
  type: 'note' | 'rest' | 'chord';
  eventId: string;
  pitches: Array<{ identity: string; articulationTypes: string[] }>;
}

export type __MusicXmlTypeCheck = [
  Articulation,
  DynamicMark,
  TempoMark,
  ScoreDocument,
];

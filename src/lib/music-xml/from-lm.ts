/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Conversión ScoreDocument LM → modelo MusicXML exportable — ETAPA 4.5.
 *
 * No contiene lógica de interfaz ni renderizado. La exportación no inventa
 * información: todo lo que LM no puede representar en MusicXML o se transforma
 * queda registrado como advertencia identificable.
 */

import type {
  Articulation,
  Clef,
  DynamicMark,
  KeySignatureNotation,
  NotatedEvent,
  NoteValue,
  Slur,
  TempoMark,
  TimeSignatureNotation,
  Tuplet,
  WrittenPitch,
} from '../music-notation';
import {
  calculateEventDurationRational,
  createRational,
  determineBeamGrouping,
  getEventPitches,
  getSlurMarkings,
  getTieMarkings,
  rationalToNumber,
  writtenPitchIdentity,
  type Rational,
} from '../music-notation';
import type {
  ScoreDocument,
  ScoreMeasureVoice,
  ScoreStaff,
} from '../music-notation/score-document';
import { MusicXmlError, MusicXmlWarningCollector } from './errors';
import { resolveLimits } from './security';
import {
  MUSICXML_SOFTWARE_IDENTIFIER,
  serializeMusicXmlExport,
  type XmlExportAttributes,
  type XmlExportDirection,
  type XmlExportMeasure,
  type XmlExportMeasureChild,
  type XmlExportModel,
  type XmlExportNote,
  type XmlExportPart,
  type XmlExportPitch,
} from './serializer';
import { validateScoreDocumentForMusicXmlExport } from './validation';
import type {
  ExportMusicXmlOptions,
  MusicXmlExportResult,
  MusicXmlPartMetadata,
  MusicXmlStats,
  MusicXmlUnsupportedFeature,
} from './types';
import { MUSICXML_DEFAULT_VERSION, MUSICXML_ENGINE_VERSION } from './types';

const EPS = 1e-4;
const MAX_DIVISIONS = 10_000_000;
const APPROX_DURATION_SCALE = 10080;

const NOTE_VALUES: NoteValue[] = [
  'whole',
  'half',
  'quarter',
  'eighth',
  'sixteenth',
  'thirtysecond',
  'sixtyfourth',
];

const BASE_BEATS: Record<NoteValue, number> = {
  whole: 4,
  half: 2,
  quarter: 1,
  eighth: 0.5,
  sixteenth: 0.25,
  thirtysecond: 0.125,
  sixtyfourth: 0.0625,
};

const ARTICULATION_TO_MUSICXML: Record<string, string> = {
  staccato: 'staccato',
  accent: 'accent',
  tenuto: 'tenuto',
  marcato: 'strong-accent',
  staccatissimo: 'staccatissimo',
  'strong-accent': 'strong-accent',
  detachedLegato: 'detached-legato',
  'detached-legato': 'detached-legato',
  scoop: 'scoop',
  plop: 'plop',
  doit: 'doit',
  falloff: 'falloff',
  'breath-mark': 'breath-mark',
  caesura: 'caesura',
  stress: 'stress',
  unstress: 'unstress',
  'soft-accent': 'soft-accent',
};

function dotMultiplier(dots: number): number {
  return 2 - Math.pow(0.5, dots);
}

function figureDuration(writtenValue: NoteValue, dots: number): number {
  return BASE_BEATS[writtenValue] * dotMultiplier(dots);
}

function inferStandardFigure(
  durationBeats: number,
  forcedDots?: number
): { writtenValue: NoteValue; dots: number } | undefined {
  for (const writtenValue of NOTE_VALUES) {
    const dotsRange = forcedDots !== undefined ? [forcedDots] : [0, 1, 2, 3, 4];
    for (const dots of dotsRange) {
      if (Math.abs(figureDuration(writtenValue, dots) - durationBeats) <= EPS) {
        return { writtenValue, dots };
      }
    }
  }
  return undefined;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

function lcm(a: number, b: number): number {
  return Math.abs(a * b) / gcd(a, b);
}

function keyFifths(key: KeySignatureNotation): number {
  if (key.sharps.length > 0 && key.flats.length === 0) return key.sharps.length;
  if (key.flats.length > 0 && key.sharps.length === 0) return -key.flats.length;
  if (key.sharps.length === 0 && key.flats.length === 0) return 0;
  // prepareScoreRender ya valida armaduras mixtas/incorrectas.
  return key.sharps.length - key.flats.length;
}

function keyAlterMap(key: KeySignatureNotation): Map<string, number> {
  const map = new Map<string, number>();
  for (const flat of key.flats) {
    const letter = flat.slice(0, 1).toUpperCase();
    if (/^[A-G]$/.test(letter)) map.set(letter, -1);
  }
  for (const sharp of key.sharps) {
    const letter = sharp.slice(0, 1).toUpperCase();
    if (/^[A-G]$/.test(letter)) map.set(letter, 1);
  }
  return map;
}

function clefToMusicXml(clef: Clef): { sign: string; line: number } {
  switch (clef.type) {
    case 'treble': return { sign: 'G', line: 2 };
    case 'bass': return { sign: 'F', line: 4 };
    case 'alto': return { sign: 'C', line: 3 };
    case 'tenor': return { sign: 'C', line: 4 };
    case 'percussion': return { sign: 'percussion', line: 2 };
    case 'G': return { sign: 'G', line: clef.line };
    case 'F': return { sign: 'F', line: clef.line };
    case 'C': return { sign: 'C', line: clef.line };
    default:
      throw new MusicXmlError(
        'INVALID_SCORE_DOCUMENT',
        `Clave no exportable a MusicXML: ${String(clef.type)}`
      );
  }
}

function accidentalNameFromAlter(alter: number): string {
  switch (alter) {
    case -2: return 'double-flat';
    case -1: return 'flat';
    case 0: return 'natural';
    case 1: return 'sharp';
    case 2: return 'double-sharp';
    default:
      throw new MusicXmlError(
        'INVALID_SCORE_DOCUMENT',
        `Alteración no representable en MusicXML: ${alter}`
      );
  }
}

interface ParsedPitch {
  step: string;
  alter: number;
  octave: number;
}

function parseWrittenPitchForExport(pitch: WrittenPitch): ParsedPitch {
  let identity: string;
  try {
    identity = writtenPitchIdentity(pitch);
  } catch (error) {
    throw new MusicXmlError(
      'INVALID_SCORE_DOCUMENT',
      `Altura escrita inválida para exportar: ${error instanceof Error ? error.message : String(error)}`
    );
  }
  const match = /^([A-G])(bb|##|b|#)?(-?\d+)$/.exec(identity);
  if (!match) {
    throw new MusicXmlError(
      'INVALID_SCORE_DOCUMENT',
      `Identidad escrita no representable en MusicXML: '${identity}'`
    );
  }
  const step = match[1];
  const suffix = match[2] ?? '';
  const alter = suffix === '#' ? 1 : suffix === 'b' ? -1 : suffix === '##' ? 2 : suffix === 'bb' ? -2 : 0;
  const octave = Number(match[3]);
  return { step, alter, octave };
}

function isNoteValue(value: unknown): value is NoteValue {
  return typeof value === 'string' && (NOTE_VALUES as string[]).includes(value);
}

function sanitizeId(value: string, fallback: string): string {
  let cleaned = value.trim().replace(/[^A-Za-z0-9_.-]+/g, '_');
  if (cleaned === '' || !/^[A-Za-z_]/.test(cleaned)) {
    cleaned = `${fallback}_${cleaned}`.replace(/[^A-Za-z0-9_.-]+/g, '_');
  }
  return cleaned === '' ? fallback : cleaned;
}

interface ExportPartInfo {
  id: string;
  name: string;
  abbreviation?: string;
  instruments: Array<{ id: string; name: string }>;
  staves: ScoreStaff[];
}

function deriveParts(
  document: ScoreDocument,
  metadata: ExportMusicXmlOptions['metadata'],
  collector: MusicXmlWarningCollector
): ExportPartInfo[] {
  const staffById = new Map(document.staves.map((staff) => [staff.id, staff]));
  const parts: ExportPartInfo[] = [];
  const assignedStaffIds = new Set<string>();
  const usedIds = new Set<string>();

  const uniquePartId = (preferred: string, fallbackIndex: number): string => {
    const base = sanitizeId(preferred, `P${fallbackIndex}`);
    let candidate = base;
    let suffix = 1;
    while (usedIds.has(candidate)) {
      suffix++;
      candidate = `${base}_${suffix}`;
    }
    usedIds.add(candidate);
    return candidate;
  };

  const pushPart = (
    preferredId: string,
    name: string,
    abbreviation: string | undefined,
    instruments: Array<{ id: string; name: string }>,
    staves: ScoreStaff[]
  ): void => {
    const id = uniquePartId(preferredId, parts.length + 1);
    parts.push({
      id,
      name: name.trim() !== '' ? name : staves[0]?.name ?? id,
      abbreviation: abbreviation && abbreviation.trim() !== '' ? abbreviation : undefined,
      instruments,
      staves,
    });
    for (const staff of staves) assignedStaffIds.add(staff.id);
  };

  if (metadata?.parts && metadata.parts.length > 0) {
    for (let index = 0; index < metadata.parts.length; index++) {
      const partMeta: MusicXmlPartMetadata = metadata.parts[index];
      const staves: ScoreStaff[] = [];
      for (const staffId of partMeta.staffIds) {
        const staff = staffById.get(staffId);
        if (!staff) {
          collector.warn(
            'METADATA_NOT_EXPORTED',
            `La parte de metadatos '${partMeta.id}' referencia el pentagrama inexistente '${staffId}'`,
            { partId: partMeta.id, element: 'metadata.parts' }
          );
          continue;
        }
        if (assignedStaffIds.has(staff.id)) continue;
        staves.push(staff);
      }
      if (staves.length === 0) {
        collector.warn(
          'METADATA_NOT_EXPORTED',
          `La parte de metadatos '${partMeta.id}' no tiene pentagramas válidos y no se exportó`,
          { partId: partMeta.id, element: 'metadata.parts' }
        );
        collector.unsupported(
          'metadata/part',
          'Parte de metadatos sin pentagramas válidos',
          { partId: partMeta.id }
        );
        continue;
      }
      pushPart(
        partMeta.id || `P${index + 1}`,
        partMeta.name,
        partMeta.abbreviation,
        partMeta.instruments.map((instrument) => ({
          id: instrument.id,
          name: instrument.name,
        })),
        staves
      );
    }
  }

  // Resto de pentagramas: agrupar por groupId (piano) o uno por pentagrama.
  const remaining = document.staves.filter((staff) => !assignedStaffIds.has(staff.id));
  const groups: Array<{ key: string; staves: ScoreStaff[] }> = [];
  const groupByKey = new Map<string, ScoreStaff[]>();
  for (const staff of remaining) {
    const groupKey =
      staff.groupId && staff.groupId.trim() !== '' ? `group:${staff.groupId}` : `staff:${staff.id}`;
    let list = groupByKey.get(groupKey);
    if (!list) {
      list = [];
      groupByKey.set(groupKey, list);
      groups.push({ key: groupKey, staves: list });
    }
    list.push(staff);
  }
  for (let index = 0; index < groups.length; index++) {
    const group = groups[index];
    const first = group.staves[0];
    const name = first.name;
    pushPart(`P${parts.length + 1}`, name, undefined, [], group.staves);
  }
  return parts;
}

interface EventLocation {
  staffId: string;
  measureIndex: number;
  voiceId: string;
}

function findTupletForEvent(voice: ScoreMeasureVoice, event: NotatedEvent): Tuplet | undefined {
  const tuplets = voice.tuplets ?? [];
  if (event.tupletId) {
    const direct = tuplets.find((tuplet) => tuplet.id === event.tupletId);
    if (direct) return direct;
  }
  const byNotes = tuplets.find((tuplet) =>
    (tuplet.notes ?? []).some((note) => note.id === event.id)
  );
  if (byNotes) return byNotes;
  const containing = tuplets.filter((tuplet) => {
    if (typeof tuplet.startBeat !== 'number') return false;
    const factor = tuplet.theoreticalDivision / Math.max(1, tuplet.noteCount);
    const base = tuplet.baseValue ? BASE_BEATS[tuplet.baseValue] : 1;
    const total = base * dotMultiplier(tuplet.dots ?? 0) * tuplet.theoreticalDivision;
    const start = tuplet.startBeat;
    return event.startBeat >= start - EPS && event.startBeat + event.durationBeats <= start + total + EPS && factor > 0;
  });
  if (containing.length === 1) return containing[0];
  return undefined;
}

function computeRationalDuration(
  event: NotatedEvent,
  tuplet: Tuplet | undefined
): Rational {
  const figure = event.writtenValue ?? tuplet?.baseValue;
  if (figure) {
    const dots = event.dots ?? (tuplet ? tuplet.dots ?? 0 : 0);
    const rational = calculateEventDurationRational(
      figure,
      dots,
      tuplet
        ? {
            noteCount: tuplet.noteCount,
            theoreticalDivision: tuplet.theoreticalDivision,
          }
        : undefined
    );
    if (Math.abs(rationalToNumber(rational) - event.durationBeats) <= EPS) {
      return rational;
    }
  }
  const scaled = Math.round(event.durationBeats * APPROX_DURATION_SCALE);
  if (scaled <= 0) {
    throw new MusicXmlError(
      'UNREPRESENTABLE_DURATION',
      `Duración no positiva en evento ${event.id}: ${event.durationBeats}`
    );
  }
  const rational = createRational(scaled, APPROX_DURATION_SCALE);
  if (Math.abs(rationalToNumber(rational) - event.durationBeats) > EPS) {
    throw new MusicXmlError(
      'UNREPRESENTABLE_DURATION',
      `La duración ${event.durationBeats} del evento ${event.id} no puede representarse de forma exacta`
    );
  }
  return rational;
}

interface PartDivisions {
  divisions: number;
  rationalByEvent: Map<string, Rational>;
}

function computePartDivisions(
  document: ScoreDocument,
  part: ExportPartInfo
): PartDivisions {
  const rationalByEvent = new Map<string, Rational>();
  let divisions = 1;
  for (const measure of document.measures) {
    for (const staff of part.staves) {
      const measureStaff = measure.staves.find((entry) => entry.staffId === staff.id);
      if (!measureStaff) continue;
      for (const voice of measureStaff.voices) {
        for (const event of voice.events) {
          const tuplet = findTupletForEvent(voice, event);
          const rational = computeRationalDuration(event, tuplet);
          rationalByEvent.set(event.id, rational);
          divisions = lcm(divisions, rational.denominator);
          if (divisions > MAX_DIVISIONS) {
            throw new MusicXmlError(
              'UNREPRESENTABLE_DIVISION',
              `Las duraciones de la parte ${part.id} requieren divisions=${divisions}, por encima del límite ${MAX_DIVISIONS}`
            );
          }
        }
      }
    }
  }
  return { divisions, rationalByEvent };
}

interface EffectiveState {
  clef: Clef;
  key: KeySignatureNotation;
  time: TimeSignatureNotation;
}

function sameClef(a: Clef, b: Clef): boolean {
  return a.type === b.type && a.line === b.line;
}

function sameKey(a: KeySignatureNotation, b: KeySignatureNotation): boolean {
  return (
    a.mode === b.mode &&
    a.accidentalsCount === b.accidentalsCount &&
    a.flats.join(',') === b.flats.join(',') &&
    a.sharps.join(',') === b.sharps.join(',')
  );
}

function sameTime(a: TimeSignatureNotation, b: TimeSignatureNotation): boolean {
  return a.numerator === b.numerator && a.denominator === b.denominator;
}

interface SlurPlan {
  startMarkers: Map<string, Array<{ type: 'start' | 'stop'; number: string; placement?: 'above' | 'below' }>>;
  endMarkers: Map<string, Array<{ type: 'start' | 'stop'; number: string; placement?: 'above' | 'below' }>>;
}

function collectSlurPlans(
  document: ScoreDocument,
  locations: Map<string, EventLocation>,
  collector: MusicXmlWarningCollector
): SlurPlan {
  const slurs: Slur[] = [];
  const seen = new Set<string>();
  const add = (slur: Slur | undefined): void => {
    if (!slur) return;
    const key = slur.id ?? `${slur.startEventId ?? '?'}->${slur.endEventId ?? '?'}`;
    if (seen.has(key)) return;
    seen.add(key);
    slurs.push(slur);
  };
  for (const slur of document.slurs ?? []) add(slur);
  for (const measure of document.measures) {
    for (const staffMeasure of measure.staves) {
      for (const voice of staffMeasure.voices) {
        for (const event of voice.events) {
          for (const slur of getSlurMarkings(event)) add(slur);
        }
      }
    }
  }
  const startMarkers = new Map<string, Array<{ type: 'start' | 'stop'; number: string; placement?: 'above' | 'below' }>>();
  const endMarkers = new Map<string, Array<{ type: 'start' | 'stop'; number: string; placement?: 'above' | 'below' }>>();
  let numberCounter = 0;
  for (const slur of slurs) {
    const startId = slur.startEventId;
    const endId = slur.endEventId;
    const startLocation = startId ? locations.get(startId) : undefined;
    const endLocation = endId ? locations.get(endId) : undefined;
    if (!startId || !endId || !startLocation || !endLocation) {
      collector.warn(
        'UNSUPPORTED_SLUR',
        `Ligadura de expresión sin extremos localizables (${startId ?? '?'} → ${endId ?? '?'}); no se exportó`,
        { element: 'slur' }
      );
      collector.unsupported('slur', 'Ligadura de expresión sin extremos localizables', {});
      continue;
    }
    if (
      startLocation.staffId !== endLocation.staffId ||
      startLocation.voiceId !== endLocation.voiceId
    ) {
      collector.warn(
        'UNSUPPORTED_SLUR',
        `Ligadura de expresión entre pentagramas o voces distintas (${startId} → ${endId}); no representable en MusicXML exportado`,
        { element: 'slur' }
      );
      collector.unsupported('slur', 'Ligadura de expresión entre pentagramas/voces', {});
      continue;
    }
    numberCounter++;
    const number = String(numberCounter);
    const placement =
      slur.direction === 'above' ? 'above' : slur.direction === 'below' ? 'below' : undefined;
    const startList = startMarkers.get(startId) ?? [];
    startList.push({ type: 'start', number, placement });
    startMarkers.set(startId, startList);
    const endList = endMarkers.get(endId) ?? [];
    endList.push({ type: 'stop', number, placement });
    endMarkers.set(endId, endList);
    if (slur.execution === true) {
      collector.warn(
        'UNSUPPORTED_SLUR',
        `La ligadura ${slur.id ?? number} tiene execution=true y MusicXML exportado solo conserva la ligadura de fraseo`,
        { element: 'slur' }
      );
      collector.unsupported('slur/execution', 'Ejecución de ligadura no representable en MusicXML exportado', {});
    }
  }
  return { startMarkers, endMarkers };
}

function tieStateForPitch(
  event: NotatedEvent,
  pitchIndex: number
): { start: boolean; stop: boolean } {
  const markings = getTieMarkings(event);
  const matching = markings.filter((tie) => (tie.pitchIndex ?? 0) === pitchIndex);
  if (matching.length > 0) {
    const start = matching.some(
      (tie) =>
        (tie.fromEventId === event.id || tie.fromEventId === undefined) &&
        tie.continuesToNext === true
    );
    const stop = matching.some(
      (tie) =>
        (tie.toEventId === event.id || tie.toEventId === undefined) &&
        tie.continuesPrevious === true
    );
    if (start || stop) return { start, stop };
  }
  if (pitchIndex === 0) {
    return { start: event.tieToNext, stop: event.tieFromPrevious };
  }
  return { start: false, stop: false };
}

function beamLevelForValue(value: NoteValue): number {
  switch (value) {
    case 'eighth': return 1;
    case 'sixteenth': return 2;
    case 'thirtysecond': return 3;
    case 'sixtyfourth': return 4;
    default: return 0;
  }
}

function computeBeamMap(
  events: NotatedEvent[],
  tuplets: Tuplet[],
  time: TimeSignatureNotation,
  writtenValueByEvent: Map<string, NoteValue>
): Map<string, Array<{ number: number; value: string }>> {
  const result = new Map<string, Array<{ number: number; value: string }>>();
  if (events.length === 0) return result;
  let beams: Array<{ eventIds?: string[] }> = [];
  try {
    const grouping = determineBeamGrouping(events, time.numerator, time.denominator, {
      tuplets,
    });
    beams = grouping.beams;
  } catch {
    return result;
  }
  const eventById = new Map(events.map((event) => [event.id, event]));
  for (const beam of beams) {
    const ids = beam.eventIds ?? [];
    if (ids.length < 2) continue;
    for (let level = 1; level <= 4; level++) {
      const eligible = ids.filter((id) => {
        const event = eventById.get(id);
        if (!event || event.type === 'rest') return false;
        const value = writtenValueByEvent.get(id);
        return value !== undefined && beamLevelForValue(value) >= level;
      });
      if (eligible.length < 2) continue;
      eligible.forEach((id, index) => {
        const value =
          index === 0 ? 'begin' : index === eligible.length - 1 ? 'end' : 'continue';
        const list = result.get(id) ?? [];
        list.push({ number: level, value });
        result.set(id, list);
      });
    }
  }
  return result;
}

function collectStats(document: ScoreDocument, partsCount: number): MusicXmlStats {
  const stats: MusicXmlStats = {
    parts: partsCount,
    staves: document.staves.length,
    measures: document.measures.length,
    voices: 0,
    events: 0,
    notes: 0,
    rests: 0,
    chords: 0,
    ties: 0,
    slurs: document.slurs?.length ?? 0,
    tuplets: 0,
    dynamics: 0,
    articulations: 0,
    tempoMarks: 0,
  };
  const countedEvents = new Set<string>();
  const countedSlurKeys = new Set<string>();
  const countedTuplets = new Set<string>();
  for (const measure of document.measures) {
    for (const staffMeasure of measure.staves) {
      for (const voice of staffMeasure.voices) {
        stats.voices++;
        for (const tuplet of voice.tuplets ?? []) {
          const key = tuplet.id ?? `${voice.id}-${tuplet.startBeat}`;
          if (!countedTuplets.has(key)) {
            countedTuplets.add(key);
            stats.tuplets++;
          }
        }
        for (const event of voice.events) {
          for (const slur of getSlurMarkings(event)) {
            const key = slur.id ?? `${slur.startEventId ?? '?'}->${slur.endEventId ?? '?'}`;
            if (!countedSlurKeys.has(key)) {
              countedSlurKeys.add(key);
              stats.slurs++;
            }
          }
          if (countedEvents.has(event.id)) continue;
          countedEvents.add(event.id);
          stats.events++;
          if (event.type === 'rest') stats.rests++;
          else if (event.type === 'chord') stats.chords++;
          else stats.notes++;
          for (const marking of event.markings ?? []) {
            if (marking.type === 'tie') {
              const content = marking.content as { continuesToNext?: boolean };
              if (content.continuesToNext === true) stats.ties++;
            } else if (marking.type === 'dynamic') stats.dynamics++;
            else if (marking.type === 'articulation') stats.articulations++;
            else if (marking.type === 'tempo') stats.tempoMarks++;
          }
        }
      }
    }
  }
  if (stats.slurs === 0 && countedSlurKeys.size > 0) stats.slurs = countedSlurKeys.size;
  return stats;
}

/** Exporta un ScoreDocument LM a XML MusicXML (score-partwise). */
export function exportScoreDocumentToMusicXml(
  score: ScoreDocument,
  options?: ExportMusicXmlOptions
): MusicXmlExportResult {
  const limits = resolveLimits();
  const collector = new MusicXmlWarningCollector(limits);
  validateScoreDocumentForMusicXmlExport(score);

  const parts = deriveParts(score, options?.metadata, collector);
  const locations = new Map<string, EventLocation>();
  for (let measureIndex = 0; measureIndex < score.measures.length; measureIndex++) {
    const measure = score.measures[measureIndex];
    for (const staffMeasure of measure.staves) {
      for (const voice of staffMeasure.voices) {
        for (const event of voice.events) {
          if (!locations.has(event.id)) {
            locations.set(event.id, {
              staffId: staffMeasure.staffId,
              measureIndex,
              voiceId: voice.id,
            });
          }
        }
      }
    }
  }

  const slurPlan = collectSlurPlans(score, locations, collector);

  // Advertir de pérdidas no musicales / metadatos.
  if (score.layout || options?.layout) {
    collector.warn(
      'LAYOUT_NOT_EXPORTED',
      'La configuración visual de layout del ScoreDocument no se exporta a MusicXML',
      { element: 'layout' }
    );
    collector.unsupported('layout', 'Layout visual no exportado a MusicXML', {});
  }

  // Advertir de color/display de voces y símbolos de acorde no exportados.
  for (const measure of score.measures) {
    for (const staffMeasure of measure.staves) {
      for (const voice of staffMeasure.voices) {
        if (voice.color !== undefined && voice.color !== '') {
          collector.warn(
            'VOICE_DISPLAY_NOT_EXPORTED',
            `El color de la voz '${voice.id}' no se exporta a MusicXML`,
            { element: 'voice/color' }
          );
          collector.unsupported('voice/color', 'Color de voz no exportado a MusicXML', {});
        }
        for (const event of voice.events) {
          if (event.type === 'chord' && event.chordNotation) {
            const symbol = (event.chordNotation.symbol ?? '').trim();
            const chordType = event.chordNotation.type ?? '';
            if (symbol !== '' || (chordType !== '' && chordType !== 'notated-chord')) {
              collector.warn(
                'CHORD_SYMBOL_NOT_EXPORTED',
                `El símbolo/etiqueta de acorde '${symbol || chordType}' del evento ${event.id} no se exporta; solo se exportan sus alturas escritas`,
                { eventId: event.id, element: 'chordNotation' }
              );
              collector.unsupported(
                'chordNotation',
                'Símbolo/etiqueta de acorde no exportado a MusicXML',
                {}
              );
            }
          }
        }
      }
    }
  }

  const exportedParts: XmlExportPart[] = [];
  const divisionsByPart: Record<string, number> = {};

  for (const part of parts) {
    const { divisions, rationalByEvent } = computePartDivisions(score, part);
    divisionsByPart[part.id] = divisions;
    const multiStaff = part.staves.length > 1;

    // Estado efectivo inicial por pentagrama.
    const staffStateById = new Map<string, EffectiveState>();
    for (const staff of part.staves) {
      staffStateById.set(staff.id, {
        clef: staff.clef,
        key: staff.keySignature,
        time: staff.timeSignature,
      });
    }
    const voiceNumberByStaff = new Map<string, Map<string, number>>();
    const voiceNumberFor = (staffId: string, voiceId: string): string => {
      let map = voiceNumberByStaff.get(staffId);
      if (!map) {
        map = new Map();
        voiceNumberByStaff.set(staffId, map);
      }
      let number = map.get(voiceId);
      if (number === undefined) {
        number = map.size + 1;
        map.set(voiceId, number);
      }
      return String(number);
    };

    const measures: XmlExportMeasure[] = [];
    for (let measureIndex = 0; measureIndex < score.measures.length; measureIndex++) {
      const measure = score.measures[measureIndex];
      const isLastMeasure = measureIndex === score.measures.length - 1;

      const previousStates = new Map<string, EffectiveState>();
      const currentStates = new Map<string, EffectiveState>();
      for (const staff of part.staves) {
        const previous = staffStateById.get(staff.id) as EffectiveState;
        previousStates.set(staff.id, previous);
        const current: EffectiveState = {
          clef: measure.clef ?? previous.clef,
          key: measure.keySignature ?? previous.key,
          time: measure.timeSignature ?? previous.time,
        };
        currentStates.set(staff.id, current);
        staffStateById.set(staff.id, current);
      }

      const attributes: XmlExportAttributes = {
        keys: [],
        times: [],
        clefs: [],
      };
      if (measureIndex === 0) {
        attributes.divisions = divisions;
        if (multiStaff) attributes.staves = part.staves.length;
      }
      part.staves.forEach((staff, staffIndex) => {
        const current = currentStates.get(staff.id) as EffectiveState;
        const previous = previousStates.get(staff.id) as EffectiveState;
        const number = multiStaff ? staffIndex + 1 : undefined;
        const first = measureIndex === 0;
        if (first || !sameKey(previous.key, current.key)) {
          attributes.keys.push({
            fifths: keyFifths(current.key),
            mode: current.key.mode,
            number,
          });
        }
        if (first || !sameTime(previous.time, current.time)) {
          attributes.times.push({
            beats: current.time.numerator,
            beatType: current.time.denominator,
            number,
          });
        }
        if (first || !sameClef(previous.clef, current.clef)) {
          const clef = clefToMusicXml(current.clef);
          attributes.clefs.push({
            sign: clef.sign,
            line: clef.line,
            number,
          });
        }
      });
      const hasAttributes =
        attributes.divisions !== undefined ||
        attributes.staves !== undefined ||
        attributes.keys.length > 0 ||
        attributes.times.length > 0 ||
        attributes.clefs.length > 0;

      const children: XmlExportMeasureChild[] = [];
      let cursorDiv = 0;
      let firstVoiceInMeasure = true;

      for (let staffIndex = 0; staffIndex < part.staves.length; staffIndex++) {
        const staff = part.staves[staffIndex];
        const current = currentStates.get(staff.id) as EffectiveState;
        const measureStaff = measure.staves.find((entry) => entry.staffId === staff.id);
        if (!measureStaff) continue;
        const orderedVoices = measureStaff.voices
          .map((voice, originalIndex) => ({ voice, originalIndex }))
          .sort(
            (a, b) =>
              (a.voice.index ?? 0) - (b.voice.index ?? 0) ||
              a.originalIndex - b.originalIndex
          );

        for (const { voice } of orderedVoices) {
          const sortedEvents = [...voice.events].sort((a, b) => a.startBeat - b.startBeat);
          if (sortedEvents.length === 0) continue;
          if (!firstVoiceInMeasure) {
            if (cursorDiv > 0) {
              children.push({ kind: 'backup', durationDiv: cursorDiv });
            }
            cursorDiv = 0;
          }
          firstVoiceInMeasure = false;
          const voiceNumber = voiceNumberFor(staff.id, voice.id);
          const tuplets = voice.tuplets ?? [];
          const tupletInfoByEvent = new Map<
            string,
            { tuplet: Tuplet; isFirst: boolean; isLast: boolean; number: string }
          >();
          tuplets.forEach((tuplet, tupletIndex) => {
            const participantIds = sortedEvents
              .filter((event) => {
                if (event.tupletId && tuplet.id && event.tupletId === tuplet.id) return true;
                if ((tuplet.notes ?? []).some((note) => note.id === event.id)) return true;
                if (tuplet.startBeat !== undefined && tuplet.baseValue) {
                  const total =
                    BASE_BEATS[tuplet.baseValue] *
                    dotMultiplier(tuplet.dots ?? 0) *
                    tuplet.theoreticalDivision;
                  return (
                    event.startBeat >= tuplet.startBeat - EPS &&
                    event.startBeat + event.durationBeats <= tuplet.startBeat + total + EPS
                  );
                }
                return false;
              })
              .map((event) => event.id);
            const number = String(tupletIndex + 1);
            participantIds.forEach((id, index) => {
              tupletInfoByEvent.set(id, {
                tuplet,
                isFirst: index === 0,
                isLast: index === participantIds.length - 1,
                number,
              });
            });
          });

          const writtenValueByEvent = new Map<string, NoteValue>();
          const figureByEvent = new Map<
            string,
            { writtenValue: NoteValue; dots: number }
          >();
          for (const event of sortedEvents) {
            const tupletInfo = tupletInfoByEvent.get(event.id);
            const tuplet = tupletInfo?.tuplet ?? findTupletForEvent(voice, event);
            let writtenValue = event.writtenValue ?? tuplet?.baseValue;
            let dots = event.dots ?? (tuplet ? tuplet.dots ?? 0 : undefined);
            if (!writtenValue) {
              const inferred = inferStandardFigure(event.durationBeats, dots);
              if (!inferred) {
                throw new MusicXmlError(
                  'UNREPRESENTABLE_DURATION',
                  `No se encontró figura estándar para el evento ${event.id} (duración ${event.durationBeats})`
                );
              }
              writtenValue = inferred.writtenValue;
              dots = inferred.dots;
              collector.warn(
                'INFERRED_WRITTEN_VALUE',
                `El evento ${event.id} no declara writtenValue; se exportó la figura inferida ${writtenValue} con ${dots} puntillo(s)`,
                { eventId: event.id, element: 'writtenValue' }
              );
            }
            if (!isNoteValue(writtenValue)) {
              throw new MusicXmlError(
                'UNREPRESENTABLE_DURATION',
                `Figura escrita no exportable en evento ${event.id}: ${String(writtenValue)}`
              );
            }
            const finalDots = dots ?? 0;
            figureByEvent.set(event.id, { writtenValue, dots: finalDots });
            writtenValueByEvent.set(event.id, writtenValue);
          }

          const beamMap = computeBeamMap(sortedEvents, tuplets, current.time, writtenValueByEvent);

          // Estado de alteraciones impresas por pentagrama/compás.
          const keyAlters = keyAlterMap(current.key);
          const accidentalState = new Map<string, number>();

          for (const event of sortedEvents) {
            const rational = rationalByEvent.get(event.id);
            if (!rational) {
              throw new MusicXmlError(
                'EXPORT_FAILED',
                `No se pudo resolver la duración racional del evento ${event.id}`
              );
            }
            const durationDiv = (rational.numerator * divisions) / rational.denominator;
            if (!Number.isSafeInteger(durationDiv) || durationDiv <= 0) {
              throw new MusicXmlError(
                'UNREPRESENTABLE_DIVISION',
                `El evento ${event.id} no produce una duración entera con divisions=${divisions}`
              );
            }
            const startDiv = Math.round(event.startBeat * divisions);
            if (startDiv < cursorDiv - 1) {
              throw new MusicXmlError(
                'INVALID_SCORE_DOCUMENT',
                `Solapamiento de eventos al exportar la voz ${voice.id} del compás ${measure.number}`
              );
            }
            if (startDiv > cursorDiv + 1) {
              const gap = startDiv - cursorDiv;
              children.push({ kind: 'forward', durationDiv: gap });
              collector.warn(
                'FORWARD_GAP_EXPORTED',
                `Hueco de ${gap} divisiones antes del evento ${event.id} exportado como <forward>`,
                { eventId: event.id, element: 'forward' }
              );
              cursorDiv = startDiv;
            } else {
              cursorDiv = startDiv;
            }

            const figure = figureByEvent.get(event.id);
            if (!figure) {
              throw new MusicXmlError('EXPORT_FAILED', `Figura ausente en evento ${event.id}`);
            }
            const tupletInfo = tupletInfoByEvent.get(event.id);

            const directions: XmlExportDirection[] = [];
            const articulationsOut: string[] = [];
            let fermata = false;
            let unknownMarkingWarned = false;
            for (const marking of event.markings ?? []) {
              if (marking.type === 'dynamic') {
                const content = marking.content as DynamicMark;
                const value =
                  typeof content?.value === 'string' && content.value.trim() !== ''
                    ? content.value.trim()
                    : typeof content?.displayText === 'string'
                      ? content.displayText.trim()
                      : '';
                if (value === '') {
                  collector.warn(
                    'UNSUPPORTED_DYNAMIC',
                    `Dinámica sin valor en evento ${event.id}; no se exportó`,
                    { eventId: event.id, element: 'dynamic' }
                  );
                  collector.unsupported('dynamic', 'Dinámica sin valor', {});
                  continue;
                }
                const position =
                  content.position === 'above' || content.positionRef === 'above'
                    ? 'above'
                    : 'below';
                directions.push({
                  kind: 'dynamic',
                  value,
                  placement: position,
                  staff: multiStaff ? staffIndex + 1 : undefined,
                });
              } else if (marking.type === 'tempo') {
                const content = marking.content as TempoMark;
                const bpm = content?.beatsPerMinute;
                if (typeof bpm !== 'number' || !Number.isFinite(bpm) || bpm <= 0 || !isNoteValue(content.unit)) {
                  collector.warn(
                    'UNSUPPORTED_TEMPO',
                    `Marca de tempo inválida en evento ${event.id}; no se exportó`,
                    { eventId: event.id, element: 'tempo' }
                  );
                  collector.unsupported('tempo', 'Marca de tempo inválida', {});
                  continue;
                }
                const text = typeof content.text === 'string' ? content.text : '';
                const words = text !== '' && text !== String(bpm) ? text : undefined;
                directions.push({
                  kind: 'tempo',
                  unit: content.unit,
                  perMinute: bpm,
                  words,
                  placement: 'above',
                  staff: multiStaff ? staffIndex + 1 : undefined,
                });
                if (content.appliesTo !== undefined || content.instructions !== undefined) {
                  collector.warn(
                    'TEMPO_FIELD_NOT_EXPORTED',
                    `Campos appliesTo/instructions del tempo en evento ${event.id} no se exportan a MusicXML`,
                    { eventId: event.id, element: 'tempo' }
                  );
                  collector.unsupported(
                    'tempo/fields',
                    'Campos appliesTo/instructions de TempoMark no exportados',
                    {}
                  );
                }
              } else if (marking.type === 'articulation') {
                const content = marking.content as Articulation;
                const type = typeof content?.type === 'string' ? content.type : '';
                if (type === 'fermata') {
                  fermata = true;
                } else if (ARTICULATION_TO_MUSICXML[type]) {
                  articulationsOut.push(ARTICULATION_TO_MUSICXML[type]);
                } else {
                  collector.warn(
                    'UNSUPPORTED_ARTICULATION',
                    `Articulación '${type}' no exportable a MusicXML en evento ${event.id}`,
                    { eventId: event.id, element: 'articulation' }
                  );
                  collector.unsupported(
                    'articulation',
                    `Articulación '${type}' no exportable a MusicXML`,
                    {}
                  );
                }
              } else if (
                marking.type === 'tie' ||
                marking.type === 'slur' ||
                marking.type === 'tuplet'
              ) {
                // Se exportan mediante campos estructurales/planes.
              } else if (!unknownMarkingWarned) {
                unknownMarkingWarned = true;
                collector.warn(
                  'UNSUPPORTED_MARKING_NOT_EXPORTED',
                  `Marca '${marking.type}' en evento ${event.id} no soportada en la exportación MusicXML`,
                  { eventId: event.id, element: marking.type }
                );
                collector.unsupported(
                  `marking/${marking.type}`,
                  `Marca '${marking.type}' no exportada a MusicXML`,
                  {}
                );
              }
            }

            const isRest = event.type === 'rest';
            const lmPitches = isRest ? [] : getEventPitches(event);
            const pitches: XmlExportPitch[] = [];
            for (let pitchIndex = 0; pitchIndex < lmPitches.length; pitchIndex++) {
              const parsed = parseWrittenPitchForExport(lmPitches[pitchIndex]);
              const key = `${parsed.step}${parsed.octave}`;
              const currentAlter = accidentalState.get(key) ?? keyAlters.get(parsed.step) ?? 0;
              let accidental: string | undefined;
              if (parsed.alter !== currentAlter) {
                accidental = accidentalNameFromAlter(parsed.alter);
                accidentalState.set(key, parsed.alter);
              }
              const tie = tieStateForPitch(event, pitchIndex);
              pitches.push({
                step: parsed.step,
                alter: parsed.alter,
                octave: parsed.octave,
                accidental,
                tieStart: tie.start,
                tieStop: tie.stop,
              });
            }

            const slurs = [
              ...(slurPlan.startMarkers.get(event.id) ?? []),
              ...(slurPlan.endMarkers.get(event.id) ?? []),
            ];
            const tupletMarkers: Array<{ type: 'start' | 'stop'; number: string }> = [];
            if (tupletInfo) {
              if (tupletInfo.isFirst) {
                tupletMarkers.push({ type: 'start', number: tupletInfo.number });
              }
              if (tupletInfo.isLast) {
                tupletMarkers.push({ type: 'stop', number: tupletInfo.number });
              }
            }

            const noteModel: XmlExportNote = {
              kind: 'note',
              chord: false,
              durationDiv,
              voice: voiceNumber,
              type: figure.writtenValue,
              dots: figure.dots,
              staff: multiStaff ? staffIndex + 1 : undefined,
              pitches,
              timeModification: tupletInfo
                ? {
                    actualNotes: tupletInfo.tuplet.noteCount,
                    normalNotes: tupletInfo.tuplet.theoreticalDivision,
                  }
                : undefined,
              beams: beamMap.get(event.id) ?? [],
              slurs,
              tuplets: tupletMarkers,
              articulations: articulationsOut,
              fermata,
              directions,
            };
            children.push(noteModel);
            cursorDiv += durationDiv;
          }
        }
      }

      measures.push({
        number: String(measure.number),
        attributes: hasAttributes ? attributes : undefined,
        children,
        barline: isLastMeasure
          ? { location: 'right', barStyle: 'light-heavy' }
          : undefined,
      });
    }

    exportedParts.push({
      id: part.id,
      name: part.name,
      abbreviation: part.abbreviation,
      instruments: part.instruments,
      measures,
    });
  }

  // Advertencia de anacrusa no explícita (primer compás incompleto).
  if (score.measures.length > 0 && score.staves.length > 0) {
    const firstMeasure = score.measures[0];
    const firstStaff = score.staves[0];
    const measureStaff = firstMeasure.staves.find((entry) => entry.staffId === firstStaff.id);
    if (measureStaff && measureStaff.voices.length > 0) {
      const time = firstMeasure.timeSignature ?? firstStaff.timeSignature;
      const capacity = (time.numerator * 4) / time.denominator;
      const maxEnd = Math.max(
        ...measureStaff.voices.flatMap((voice) =>
          voice.events.map((event) => event.startBeat + event.durationBeats)
        )
      );
      if (maxEnd < capacity - EPS) {
        collector.warn(
          'PICKUP_FLAG_NOT_EXPLICIT',
          `El primer compás está incompleto (${maxEnd} de ${capacity} pulsos); LM no tiene marca explícita de anacrusa y se exportó sin implicit="yes"`,
          { element: 'measure/implicit' }
        );
      }
    }
  }

  const model: XmlExportModel = {
    version: options?.musicXmlVersion ?? MUSICXML_DEFAULT_VERSION,
    title: options?.metadata?.title ?? score.title,
    composer: options?.metadata?.composer ?? score.composer,
    encodingDate: options?.encodingDate,
    software: MUSICXML_SOFTWARE_IDENTIFIER,
    parts: exportedParts,
  };
  const xml = serializeMusicXmlExport(model);
  const stats = collectStats(score, parts.length);

  return {
    xml,
    warnings: collector.warnings,
    unsupportedFeatures: collector.unsupportedFeatures,
    stats,
    divisionsByPart,
  };
}

export { MUSICXML_ENGINE_VERSION };
export type { MusicXmlUnsupportedFeature };

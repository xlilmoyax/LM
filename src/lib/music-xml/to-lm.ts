/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Conversión MusicXML normalizado → ScoreDocument LM — ETAPA 4.5.
 *
 * Construye un documento LM real usando los builders y reglas existentes.
 * No contiene lógica de renderizado ni de interfaz. La fuente de verdad es
 * siempre el ScoreDocument resultante.
 */

import type {
  Articulation,
  Clef,
  DynamicMark,
  KeySignatureNotation,
  NotatedEvent,
  NoteValue,
  Staff,
  StaffVoice,
  TempoMark,
  TimeSignatureNotation,
  Tuplet,
  WrittenPitch,
} from '../music-notation';
import {
  applyDynamicMark,
  applySlur,
  applyTempoMark,
  createNotatedNoteEvent,
  createNotatedRestEvent,
  createScoreDocumentFromStaffs,
  createStaff,
  createStaffVoice,
  createTuplet,
  createScoreDocument,
  getEventPitchAt,
  linkTie,
  writtenPitchIdentity,
} from '../music-notation';
import type {
  ScoreDocument,
  ScoreMeasure,
  ScoreMeasureStaff,
  ScoreMeasureVoice,
  ScoreStaff,
} from '../music-notation/score-document';
import { MusicXmlError, MusicXmlWarningCollector } from './errors';
import { resolveLimits } from './security';
import type {
  ImportMusicXmlOptions,
  MusicXmlImportResult,
  MusicXmlInstrumentMetadata,
  MusicXmlLimits,
  MusicXmlStats,
  MusicXmlUnsupportedFeature,
  MusicXmlWarning,
  NormalizedDirection,
  NormalizedMeasure,
  NormalizedMusicXmlScore,
  NormalizedNoteEvent,
  NormalizedPart,
  NormalizedPartStaff,
  NormalizedPitch,
} from './types';

const EPS = 1e-4;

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

function dotMultiplier(dots: number): number {
  return 2 - Math.pow(0.5, dots);
}

interface FigureSpec {
  writtenValue: NoteValue;
  dots: number;
  durationBeats: number;
}

/** Descompone una duración en figuras estándar consecutivas (para huecos). */
function decomposeDuration(durationBeats: number): FigureSpec[] {
  const result: FigureSpec[] = [];
  let remaining = durationBeats;
  let guard = 0;
  while (remaining > EPS) {
    guard++;
    if (guard > 128) {
      throw new MusicXmlError(
        'UNSUPPORTED_DURATION',
        `No se pudo descomponer la duración ${durationBeats} en figuras estándar`
      );
    }
    let best: FigureSpec | undefined;
    for (const writtenValue of NOTE_VALUES) {
      for (let dots = 0; dots <= 3; dots++) {
        const dur = BASE_BEATS[writtenValue] * dotMultiplier(dots);
        if (dur <= remaining + EPS) {
          if (!best || dur > best.durationBeats + 1e-9) {
            best = { writtenValue, dots, durationBeats: dur };
          }
        }
      }
    }
    if (!best) {
      if (remaining <= 0.005) break;
      throw new MusicXmlError(
        'UNSUPPORTED_DURATION',
        `El hueco de ${durationBeats} pulsos no puede rellenarse con figuras estándar`
      );
    }
    result.push(best);
    remaining -= best.durationBeats;
  }
  return result;
}

function accidentalFromAlter(alter: number): string {
  switch (alter) {
    case -2: return 'double-flat';
    case -1: return 'flat';
    case 0: return 'natural';
    case 1: return 'sharp';
    case 2: return 'double-sharp';
    default:
      throw new MusicXmlError(
        'UNSUPPORTED_ALTERATION',
        `Alteración no soportada: ${alter}`
      );
  }
}

function writtenPitchFromNormalized(pitch: NormalizedPitch): WrittenPitch {
  const letter = pitch.step.trim().toUpperCase();
  return {
    name: letter,
    octave: pitch.octave,
    accidental: accidentalFromAlter(pitch.alter),
    index: 0,
    contextual: false,
    transpositionSemitones: 0,
  };
}

function measureCapacity(time: TimeSignatureNotation): number {
  return (time.numerator * 4) / time.denominator;
}

function sanitizeIdentifier(value: string, fallback: string): string {
  const cleaned = value.trim().replace(/[^A-Za-z0-9_-]+/g, '_');
  return cleaned === '' ? fallback : cleaned;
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

function warningContext(
  partId: string,
  measureNumber: number,
  originalMeasureNumber?: string,
  staffNumber?: number
): Partial<Omit<MusicXmlWarning, 'code' | 'message'>> {
  const context: Partial<Omit<MusicXmlWarning, 'code' | 'message'>> = {
    partId,
    measureNumber,
  };
  if (originalMeasureNumber !== undefined) {
    context.originalMeasureNumber = originalMeasureNumber;
  }
  if (staffNumber !== undefined) context.staffNumber = staffNumber;
  return context;
}

function unsupportedContext(
  partId: string,
  measureNumber: number | undefined,
  originalMeasureNumber?: string,
  staffNumber?: number
): Partial<Omit<MusicXmlUnsupportedFeature, 'element' | 'description'>> {
  const context: Partial<Omit<MusicXmlUnsupportedFeature, 'element' | 'description'>> = {
    partId,
  };
  if (measureNumber !== undefined) context.measureNumber = measureNumber;
  if (originalMeasureNumber !== undefined) context.originalMeasureNumber = originalMeasureNumber;
  if (staffNumber !== undefined) context.staffNumber = staffNumber;
  return context;
}

interface EffectiveStaffState {
  clef: Clef;
  keySignature: KeySignatureNotation;
  timeSignature: TimeSignatureNotation;
}

function computeEffectiveStates(
  normalized: NormalizedMusicXmlScore,
  maxMeasures: number
): Map<string, EffectiveStaffState[]> {
  // Clave: `${partId}::${staffNumber}`; índice: measureIndex.
  const result = new Map<string, EffectiveStaffState[]>();
  for (const part of normalized.parts) {
    for (const partStaff of part.staves) {
      const states: EffectiveStaffState[] = [];
      let current: EffectiveStaffState = {
        clef: partStaff.clef,
        keySignature: partStaff.keySignature,
        timeSignature: partStaff.timeSignature,
      };
      for (let measureIndex = 0; measureIndex < maxMeasures; measureIndex++) {
        const measure = part.measures[measureIndex];
        if (measure) {
          const entry = measure.attributeChanges.find(
            (item) => item.staffNumber === partStaff.staffNumber
          );
          if (entry) {
            current = {
              clef: entry.change.clef ?? current.clef,
              keySignature: entry.change.key ?? current.keySignature,
              timeSignature: entry.change.time ?? current.timeSignature,
            };
          }
        }
        states.push(current);
      }
      result.set(`${part.id}::${partStaff.staffNumber}`, states);
    }
  }
  return result;
}

interface MeasureOverridesResult {
  overrides: Map<number, Pick<ScoreMeasure, 'clef' | 'keySignature' | 'timeSignature'>>;
  lossy: boolean;
}

function computeMeasureOverrides(
  normalized: NormalizedMusicXmlScore,
  effectiveStates: Map<string, EffectiveStaffState[]>,
  maxMeasures: number,
  collector: MusicXmlWarningCollector
): MeasureOverridesResult {
  const overrides = new Map<
    number,
    Pick<ScoreMeasure, 'clef' | 'keySignature' | 'timeSignature'>
  >();
  let lossy = false;

  for (let measureIndex = 1; measureIndex < maxMeasures; measureIndex++) {
    interface DesiredEntry {
      partId: string;
      staffNumber: number;
      state: EffectiveStaffState;
    }
    const desired: DesiredEntry[] = [];
    for (const part of normalized.parts) {
      const measure = part.measures[measureIndex];
      for (const partStaff of part.staves) {
        const states = effectiveStates.get(`${part.id}::${partStaff.staffNumber}`);
        const state = states?.[measureIndex];
        if (!state) continue;
        desired.push({
          partId: part.id,
          staffNumber: partStaff.staffNumber,
          state,
        });
        if (measure) {
          const changeEntry = measure.attributeChanges.find(
            (item) => item.staffNumber === partStaff.staffNumber
          );
          if (changeEntry?.change.key) {
            // Solo se registra pérdida si no converge (abajo).
          }
        }
      }
    }
    if (desired.length === 0) continue;

    const changedAttr = (
      attr: 'key' | 'time' | 'clef'
    ): DesiredEntry[] => {
      return desired.filter((entry) => {
        const part = normalized.parts.find((p) => p.id === entry.partId);
        const measure = part?.measures[measureIndex];
        if (!measure) return false;
        const changeEntry = measure.attributeChanges.find(
          (item) => item.staffNumber === entry.staffNumber
        );
        if (!changeEntry) return false;
        if (attr === 'key') return changeEntry.change.key !== undefined;
        if (attr === 'time') return changeEntry.change.time !== undefined;
        return changeEntry.change.clef !== undefined;
      });
    };

    const override: Pick<ScoreMeasure, 'clef' | 'keySignature' | 'timeSignature'> = {};
    let hasOverride = false;

    const keyChanged = changedAttr('key');
    if (keyChanged.length > 0) {
      const first = desired[0].state.keySignature;
      const allEqual = desired.every((entry) => sameKey(entry.state.keySignature, first));
      if (allEqual) {
        override.keySignature = first;
        hasOverride = true;
      } else {
        lossy = true;
        collector.warn(
          'UNSUPPORTED_KEY_CHANGE',
          `Cambio de armadura en el compás ${measureIndex + 1} difiere entre pentagramas/partes; ScoreDocument no permite cambios por pentagrama y no se aplicó`,
          { measureNumber: measureIndex + 1, element: 'key' }
        );
        collector.unsupported(
          'key-change',
          'Cambio de armadura por pentagrama no representable en ScoreDocument',
          { measureNumber: measureIndex + 1 }
        );
      }
    }

    const timeChanged = changedAttr('time');
    if (timeChanged.length > 0) {
      const first = desired[0].state.timeSignature;
      const allEqual = desired.every((entry) => sameTime(entry.state.timeSignature, first));
      if (allEqual) {
        override.timeSignature = first;
        hasOverride = true;
      } else {
        lossy = true;
        collector.warn(
          'UNSUPPORTED_TIME_CHANGE',
          `Cambio de compás en el compás ${measureIndex + 1} difiere entre pentagramas/partes; ScoreDocument no permite cambios por pentagrama y no se aplicó`,
          { measureNumber: measureIndex + 1, element: 'time' }
        );
        collector.unsupported(
          'time-change',
          'Cambio de compás por pentagrama no representable en ScoreDocument',
          { measureNumber: measureIndex + 1 }
        );
      }
    }

    const clefChanged = changedAttr('clef');
    if (clefChanged.length > 0) {
      const first = desired[0].state.clef;
      const allEqual = desired.every((entry) => sameClef(entry.state.clef, first));
      if (allEqual) {
        override.clef = first;
        hasOverride = true;
      } else {
        lossy = true;
        collector.warn(
          'UNSUPPORTED_CLEF_CHANGE',
          `Cambio de clave en el compás ${measureIndex + 1} difiere entre pentagramas/partes; ScoreDocument no permite cambios por pentagrama y no se aplicó`,
          { measureNumber: measureIndex + 1, element: 'clef' }
        );
        collector.unsupported(
          'clef-change',
          'Cambio de clave por pentagrama no representable en ScoreDocument',
          { measureNumber: measureIndex + 1 }
        );
      }
    }

    if (hasOverride) overrides.set(measureIndex, override);
  }

  return { overrides, lossy };
}

interface TiePitchFlags {
  identity: string;
  tieStart: boolean;
  tieStop: boolean;
}

interface LocalVoiceBuild {
  xmlVoice: string;
  voiceId: string;
  events: NotatedEvent[];
  originalToEvent: Map<number, NotatedEvent>;
}

function buildLocalVoice(
  partId: string,
  partStaff: NormalizedPartStaff,
  measureIndex: number,
  measure: NormalizedMeasure,
  normalizedVoice: { xmlVoice: string; events: NormalizedNoteEvent[]; tupletGroups: NormalizedMeasure['staves'][number]['voices'][number]['tupletGroups'] },
  voiceId: string,
  collector: MusicXmlWarningCollector,
  tieFlags: Map<string, TiePitchFlags[]>,
  slurMarkers: Map<string, NormalizedNoteEvent['slurs']>,
  tuplets: Tuplet[],
  idCounters: { gap: number },
  lossyRef: { value: boolean }
): LocalVoiceBuild {
  const lmMeasureNumber = measureIndex + 1;
  const events: NotatedEvent[] = [];
  const originalToEvent = new Map<number, NotatedEvent>();

  // Mapa índice original → id de tuplet para marcar tupletId en eventos.
  const tupletIdByOriginalIndex = new Map<number, string>();
  normalizedVoice.tupletGroups.forEach((group, groupIndex) => {
    const tupletId = `${voiceId}-m${lmMeasureNumber}-t${groupIndex}`;
    for (const originalIndex of group.events) {
      tupletIdByOriginalIndex.set(originalIndex, tupletId);
    }
  });

  let cursor = 0;
  const baseEventId = (originalIndex: number): string =>
    `${voiceId}-m${lmMeasureNumber}-e${originalIndex}`;

  const pushImplicitRests = (gapStart: number, gapDuration: number): void => {
    const figures = decomposeDuration(gapDuration);
    let localCursor = gapStart;
    for (const figure of figures) {
      idCounters.gap++;
      const restId = `${voiceId}-m${lmMeasureNumber}-gap${idCounters.gap}`;
      const rest = createNotatedRestEvent(
        figure.writtenValue,
        localCursor,
        figure.durationBeats,
        voiceId,
        { id: restId, measureNumber: lmMeasureNumber }
      );
      rest.writtenValue = figure.writtenValue;
      rest.dots = figure.dots;
      events.push(rest);
      localCursor += figure.durationBeats;
    }
    collector.warn(
      'IMPLICIT_REST_INSERTED',
      `Se insertó un silencio implícito de ${gapDuration} pulsos en la voz ${normalizedVoice.xmlVoice} (parte ${partId}, compás ${measure.number}, pentagrama ${partStaff.staffNumber})`,
      warningContext(partId, lmMeasureNumber, measure.originalNumber, partStaff.staffNumber)
    );
  };

  for (let originalIndex = 0; originalIndex < normalizedVoice.events.length; originalIndex++) {
    const normalizedEvent = normalizedVoice.events[originalIndex];
    if (normalizedEvent.startBeat > cursor + EPS) {
      pushImplicitRests(cursor, normalizedEvent.startBeat - cursor);
    }
    const eventId = baseEventId(originalIndex);
    const tupletId = tupletIdByOriginalIndex.get(originalIndex);
    const eventMarkings: Array<{ type: string; content: unknown }> = [];

    let lmEvent: NotatedEvent;
    if (normalizedEvent.kind === 'rest') {
      lmEvent = createNotatedRestEvent(
        normalizedEvent.writtenValue,
        normalizedEvent.startBeat,
        normalizedEvent.durationBeats,
        voiceId,
        { id: eventId, measureNumber: lmMeasureNumber }
      );
      lmEvent.writtenValue = normalizedEvent.writtenValue;
      lmEvent.dots = normalizedEvent.dots;
      lmEvent.tupletId = tupletId;
    } else {
      if (normalizedEvent.pitches.length === 0) {
        throw new MusicXmlError(
          'INVALID_NOTE',
          `Evento de nota sin alturas en parte ${partId}, compás ${measure.number}`
        );
      }
      const lmPitches = normalizedEvent.pitches.map((pitch) =>
        writtenPitchFromNormalized(pitch)
      );
      const root = lmPitches[0];
      const articulationSets = normalizedEvent.pitches.map((pitch) =>
        [...new Set(pitch.articulations)].sort().join(',')
      );
      const articulationUnion = new Set<string>();
      for (const pitch of normalizedEvent.pitches) {
        for (const articulation of pitch.articulations) {
          articulationUnion.add(articulation);
        }
      }
      if (new Set(articulationSets).size > 1) {
        lossyRef.value = true;
        collector.warn(
          'UNSUPPORTED_ARTICULATION',
          `Acorde con articulaciones distintas por nota en parte ${partId}, compás ${measure.number}; LM solo admite articulaciones por evento y se aplicó la unión`,
          warningContext(partId, lmMeasureNumber, measure.originalNumber, partStaff.staffNumber)
        );
        collector.unsupported(
          'chord-articulations',
          'Articulaciones por nota dentro de un acorde no representables en LM',
          unsupportedContext(partId, lmMeasureNumber, measure.originalNumber, partStaff.staffNumber)
        );
      }
      for (const articulationType of articulationUnion) {
        const articulation: Articulation = { type: articulationType };
        eventMarkings.push({ type: 'articulation', content: articulation });
      }

      const base = createNotatedNoteEvent(
        root,
        normalizedEvent.startBeat,
        normalizedEvent.durationBeats,
        voiceId,
        {
          id: eventId,
          writtenValue: normalizedEvent.writtenValue,
          dots: normalizedEvent.dots,
          tupletId,
          measureNumber: lmMeasureNumber,
        }
      );
      if (lmPitches.length > 1) {
        lmEvent = {
          ...base,
          type: 'chord',
          pitch: undefined,
          chordNotation: {
            root,
            type: 'notated-chord',
            notes: lmPitches,
            inversion: 0,
            voicing: 'closed',
            symbol: '',
          },
        };
      } else {
        lmEvent = base;
      }
      tieFlags.set(
        eventId,
        normalizedEvent.pitches.map((pitch) => ({
          identity: writtenPitchIdentity(writtenPitchFromNormalized(pitch)),
          tieStart: pitch.tieStart,
          tieStop: pitch.tieStop,
        }))
      );
    }

    if (slurMarkers && normalizedEvent.slurs.length > 0) {
      slurMarkers.set(eventId, [...normalizedEvent.slurs]);
    }
    if (eventMarkings.length > 0) {
      lmEvent = {
        ...lmEvent,
        markings: [...(lmEvent.markings ?? []), ...(eventMarkings as NotatedEvent['markings'] ?? [])],
      };
    }
    events.push(lmEvent);
    originalToEvent.set(originalIndex, lmEvent);
    cursor = normalizedEvent.startBeat + normalizedEvent.durationBeats;
  }

  // Crear los tuplets declarados en la voz (validados por el motor LM).
  const localTupletMap = new Map<string, Tuplet>();
  normalizedVoice.tupletGroups.forEach((group, groupIndex) => {
    const tupletId = `${voiceId}-m${lmMeasureNumber}-t${groupIndex}`;
    const notes = group.events
      .map((originalIndex) => originalToEvent.get(originalIndex))
      .filter((event): event is NotatedEvent => event !== undefined);
    if (notes.length !== group.actualNotes) {
      throw new MusicXmlError(
        'UNSUPPORTED_TUPLET',
        `Tuplet incompleto en parte ${partId}, compás ${measure.number}: se esperaban ${group.actualNotes} notas y hay ${notes.length}`
      );
    }
    try {
      const tuplet = createTuplet({
        id: tupletId,
        noteCount: group.actualNotes,
        theoreticalDivision: group.normalNotes,
        baseValue: group.baseValue,
        dots: group.dots,
        notes,
        voiceId,
        startBeat: notes[0]?.startBeat ?? 0,
      });
      localTupletMap.set(tupletId, tuplet);
    } catch (error) {
      throw new MusicXmlError(
        'UNSUPPORTED_TUPLET',
        `Tuplet no representable en parte ${partId}, compás ${measure.number}: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  });
  if (localTupletMap.size > 0) {
    for (const tuplet of localTupletMap.values()) tuplets.push(tuplet);
  }

  return {
    xmlVoice: normalizedVoice.xmlVoice,
    voiceId,
    events,
    originalToEvent,
  };
}

interface VoiceConversionState {
  staffVoice: StaffVoice;
  voiceId: string;
  xmlVoice: string;
}

function collectDirectionsForMeasure(
  partId: string,
  measure: NormalizedMeasure,
  measureIndex: number,
  localVoicesByStaff: Map<number, LocalVoiceBuild[]>,
  collector: MusicXmlWarningCollector,
  lossyRef: { value: boolean },
  stats: MusicXmlStats
): void {
  for (const direction of measure.directions) {
    if (!direction.dynamic && !direction.tempo) continue;
    const localVoices = localVoicesByStaff.get(direction.staffNumber) ?? [];
    interface Candidate {
      voice: LocalVoiceBuild;
      event: NotatedEvent;
    }
    const matches: Candidate[] = [];
    for (const voice of localVoices) {
      if (direction.voiceLabel) {
        const normalizedDirVoice = direction.voiceLabel.trim() || '1';
        if (voice.xmlVoice !== normalizedDirVoice) continue;
      }
      for (let index = 0; index < voice.events.length; index++) {
        const event = voice.events[index];
        if (Math.abs(event.startBeat - direction.positionBeat) <= EPS) {
          matches.push({ voice, event });
        }
      }
    }
    if (matches.length === 0) {
      // Si no hay coincidencia exacta por voz, intentar cualquier voz del pentagrama.
      if (direction.voiceLabel) {
        for (const voice of localVoices) {
          for (const event of voice.events) {
            if (Math.abs(event.startBeat - direction.positionBeat) <= EPS) {
              matches.push({ voice, event });
            }
          }
        }
      }
    }
    if (matches.length === 0) {
      lossyRef.value = true;
      collector.warn(
        'DIRECTION_WITHOUT_EVENT',
        `Dirección (${direction.dynamic ? `dinámica ${direction.dynamic.value}` : `tempo ${direction.tempo?.beatsPerMinute}`}) en posición ${direction.positionBeat} sin evento LM asociado (parte ${partId}, compás ${measure.number}, pentagrama ${direction.staffNumber}); no se adjuntó`,
        warningContext(partId, measureIndex + 1, measure.originalNumber, direction.staffNumber)
      );
      collector.unsupported(
        direction.dynamic ? 'direction/dynamics' : 'direction/metronome',
        'Dirección sin evento al que adjuntarse en ScoreDocument',
        unsupportedContext(partId, measureIndex + 1, measure.originalNumber, direction.staffNumber)
      );
      continue;
    }
    for (const match of matches) {
      const voice = match.voice;
      const index = voice.events.findIndex((e) => e.id === match.event.id);
      if (index < 0) continue;
      let updated = voice.events[index];
      if (direction.dynamic) {
        updated = applyDynamicMark(updated, direction.dynamic);
        stats.dynamics++;
      }
      if (direction.tempo) {
        updated = applyTempoMark(updated, direction.tempo);
        stats.tempoMarks++;
      }
      voice.events[index] = updated;
    }
  }
}

function applyTiesAndSlursForStaff(
  partId: string,
  staffVoices: StaffVoice[],
  tieFlags: Map<string, TiePitchFlags[]>,
  slurMarkers: Map<string, NormalizedNoteEvent['slurs']>,
  measurements: Map<string, number>,
  collector: MusicXmlWarningCollector,
  stats: MusicXmlStats,
  allSlurs: Array<import('../music-notation').Slur>,
  lossyRef: { value: boolean }
): void {
  const currentById = new Map<string, NotatedEvent>();
  for (const voice of staffVoices) {
    for (const event of voice.events) currentById.set(event.id, event);
  }
  const eventOrder = (event: NotatedEvent): number =>
    (measurements.get(event.id) ?? event.measureNumber ?? 0) * 1_000_000 +
    event.startBeat * 1000;

  /* ---------- Ties ---------- */
  const linkedTargets = new Set<string>();
  for (const voice of staffVoices) {
    const orderedIds = [...voice.events]
      .sort((a, b) => eventOrder(a) - eventOrder(b))
      .map((event) => event.id);
    for (let idx = 0; idx < orderedIds.length; idx++) {
      const fromId = orderedIds[idx];
      const flags = tieFlags.get(fromId);
      if (!flags) continue;
      for (let pitchIndex = 0; pitchIndex < flags.length; pitchIndex++) {
        const flag = flags[pitchIndex];
        if (!flag.tieStart) continue;
        if (idx + 1 >= orderedIds.length) {
          collector.warn(
            'UNRESOLVED_TIE',
            `Ligadura saliente sin nota siguiente en evento ${fromId}`,
            { partId, eventId: fromId }
          );
          lossyRef.value = true;
          continue;
        }
        const toId = orderedIds[idx + 1];
        const toFlags = tieFlags.get(toId);
        const fromEvent = currentById.get(fromId);
        const toEvent = currentById.get(toId);
        if (!fromEvent || !toEvent || fromEvent.type === 'rest' || toEvent.type === 'rest') {
          collector.warn(
            'UNRESOLVED_TIE',
            `Ligadura desde ${fromId} hacia ${toId} no puede resolverse (evento ausente o silencio)`,
            { partId, eventId: fromId }
          );
          lossyRef.value = true;
          continue;
        }
        const targetPitch = getEventPitchAt(toEvent, pitchIndex);
        const targetFlag = toFlags?.[pitchIndex];
        if (!targetPitch || !targetFlag) {
          collector.warn(
            'UNRESOLVED_TIE',
            `Ligadura del índice de altura ${pitchIndex} sin altura destino en ${toId}`,
            { partId, eventId: fromId }
          );
          lossyRef.value = true;
          continue;
        }
        if (targetFlag.identity !== flag.identity) {
          collector.warn(
            'TIE_PITCH_MISMATCH',
            `Ligadura con alturas escritas incompatibles: ${flag.identity} ≠ ${targetFlag.identity} en ${fromId} → ${toId}`,
            { partId, eventId: fromId }
          );
          collector.unsupported(
            'tie',
            `Ligadura con altura incompatible (${flag.identity} ≠ ${targetFlag.identity})`,
            { partId }
          );
          lossyRef.value = true;
          continue;
        }
        if (!targetFlag.tieStop) {
          collector.warn(
            'TIE_NOTATION_MISMATCH',
            `Ligadura saliente en ${fromId} hacia ${toId} sin marca de cierre en el destino`,
            { partId, eventId: fromId }
          );
        }
        try {
          const linked = linkTie(fromEvent, toEvent, {
            pitchIndex,
            allowBarlineCrossing: true,
            id: `tie-${fromId}-${toId}@${pitchIndex}`,
          });
          currentById.set(linked.from.id, linked.from);
          currentById.set(linked.to.id, linked.to);
          linkedTargets.add(`${toId}@${pitchIndex}`);
          stats.ties++;
        } catch (error) {
          collector.warn(
            'UNRESOLVED_TIE',
            `No se pudo crear la ligadura ${fromId} → ${toId}: ${error instanceof Error ? error.message : String(error)}`,
            { partId, eventId: fromId }
          );
          lossyRef.value = true;
        }
      }
    }
  }
  // Detectar marcas tieStop huérfanas.
  for (const [eventId, flags] of tieFlags.entries()) {
    for (let pitchIndex = 0; pitchIndex < flags.length; pitchIndex++) {
      if (!flags[pitchIndex].tieStop) continue;
      if (!linkedTargets.has(`${eventId}@${pitchIndex}`)) {
        collector.warn(
          'UNRESOLVED_TIE',
          `Ligadura entrante sin origen válido en evento ${eventId} (altura ${pitchIndex})`,
          { partId, eventId }
        );
        lossyRef.value = true;
      }
    }
  }

  /* ---------- Slurs ---------- */
  for (const voice of staffVoices) {
    const ordered = [...voice.events].sort((a, b) => eventOrder(a) - eventOrder(b));
    interface OpenSlur {
      number: string;
      eventId: string;
      direction: 'above' | 'below' | 'auto';
      nestingLevel: number;
    }
    const open: OpenSlur[] = [];
    for (const event of ordered) {
      const markers = slurMarkers.get(event.id);
      if (!markers) continue;
      const currentEvent = currentById.get(event.id) ?? event;
      for (const marker of markers) {
        const number = marker.number?.trim() || '1';
        const direction: 'above' | 'below' | 'auto' =
          marker.placement === 'above' ? 'above' : marker.placement === 'below' ? 'below' : 'auto';
        if (marker.type === 'start') {
          if (currentEvent.type === 'rest') {
            collector.warn(
              'UNSUPPORTED_SLUR',
              `Ligadura de expresión iniciada en silencio en evento ${event.id}; no representable en LM`,
              { partId, eventId: event.id }
            );
            lossyRef.value = true;
            continue;
          }
          if (open.some((item) => item.number === number)) {
            collector.warn(
              'SLUR_UNMATCHED',
              `Inicio de ligadura de expresión duplicado (número ${number}) en evento ${event.id}`,
              { partId, eventId: event.id }
            );
            continue;
          }
          open.push({
            number,
            eventId: event.id,
            direction,
            nestingLevel: open.length,
          });
        } else {
          let openIndex = open.findIndex((item) => item.number === number);
          if (openIndex < 0 && open.length > 0) {
            openIndex = open.length - 1;
          }
          if (openIndex < 0) {
            collector.warn(
              'SLUR_UNMATCHED',
              `Cierre de ligadura de expresión sin inicio (número ${number}) en evento ${event.id}`,
              { partId, eventId: event.id }
            );
            lossyRef.value = true;
            continue;
          }
          const openSlur = open[openIndex];
          open.splice(openIndex, 1);
          if (currentEvent.type === 'rest') {
            collector.warn(
              'UNSUPPORTED_SLUR',
              `Ligadura de expresión finalizada en silencio en evento ${event.id}; no representable en LM`,
              { partId, eventId: event.id }
            );
            lossyRef.value = true;
            continue;
          }
          if (openSlur.eventId === event.id) {
            collector.warn(
              'UNSUPPORTED_SLUR',
              `Ligadura de expresión con inicio y fin en el mismo evento ${event.id}`,
              { partId, eventId: event.id }
            );
            lossyRef.value = true;
            continue;
          }
          const startEvent = currentById.get(openSlur.eventId);
          if (!startEvent) continue;
          try {
            const applied = applySlur(startEvent, currentEvent, {
              direction: openSlur.direction,
              nestingLevel: openSlur.nestingLevel,
              id: `slur-${openSlur.eventId}-${event.id}-${number}`,
            });
            currentById.set(applied.startEvent.id, applied.startEvent);
            currentById.set(applied.endEvent.id, applied.endEvent);
            allSlurs.push(applied.slur);
            stats.slurs++;
          } catch (error) {
            collector.warn(
              'UNSUPPORTED_SLUR',
              `Ligadura de expresión no válida en ${openSlur.eventId} → ${event.id}: ${error instanceof Error ? error.message : String(error)}`,
              { partId, eventId: openSlur.eventId }
            );
            lossyRef.value = true;
          }
        }
      }
    }
    for (const leftover of open) {
      collector.warn(
        'SLUR_UNMATCHED',
        `Ligadura de expresión sin cierre (número ${leftover.number}) iniciada en ${leftover.eventId}`,
        { partId, eventId: leftover.eventId }
      );
      lossyRef.value = true;
    }
  }

  // Reescribir voces con los eventos actualizados (ties/slurs).
  for (const voice of staffVoices) {
    voice.events = voice.events.map((event) => currentById.get(event.id) ?? event);
  }
}

/** Convierte un score MusicXML normalizado en un ScoreDocument LM. */
export function importNormalizedMusicXml(
  normalized: NormalizedMusicXmlScore,
  limits: MusicXmlLimits,
  options?: ImportMusicXmlOptions
): MusicXmlImportResult {
  const collector = new MusicXmlWarningCollector(limits);
  for (const warning of normalized.warnings) {
    collector.warn(warning.code, warning.message, {
      partId: warning.partId,
      measureNumber: warning.measureNumber,
      staffNumber: warning.staffNumber,
      eventId: warning.eventId,
      element: warning.element,
      originalMeasureNumber: warning.originalMeasureNumber,
    });
  }
  for (const feature of normalized.unsupportedFeatures) {
    collector.unsupported(feature.element, feature.description, {
      partId: feature.partId,
      measureNumber: feature.measureNumber,
      originalMeasureNumber: feature.originalMeasureNumber,
      staffNumber: feature.staffNumber,
    });
  }
  const lossyRef = { value: normalized.hasUnsupportedLoss };

  const maxMeasures = Math.max(
    1,
    ...normalized.parts.map((part) => part.measures.length)
  );
  const effectiveStates = computeEffectiveStates(normalized, maxMeasures);
  const { overrides, lossy: overrideLossy } = computeMeasureOverrides(
    normalized,
    effectiveStates,
    maxMeasures,
    collector
  );
  if (overrideLossy) lossyRef.value = true;

  const stats: MusicXmlStats = {
    parts: normalized.parts.length,
    staves: 0,
    measures: maxMeasures,
    voices: 0,
    events: 0,
    notes: 0,
    rests: 0,
    chords: 0,
    ties: 0,
    slurs: 0,
    tuplets: 0,
    dynamics: 0,
    articulations: 0,
    tempoMarks: 0,
  };

  const staffList: Staff[] = [];
  const groupIds: Record<string, string> = {};
  const allSlurs: Array<import('../music-notation').Slur> = [];
  const allTuplets: Tuplet[] = [];
  const idCounters = { gap: 0 };

  for (const part of normalized.parts) {
    const hasMultipleStaves = part.staves.length > 1;
    for (const partStaff of part.staves) {
      stats.staves++;
      const staffId = partStaff.id;
      const staff = createStaff(
        staffId,
        partStaff.name,
        partStaff.clef,
        partStaff.timeSignature,
        partStaff.keySignature,
        { lineNumber: partStaff.staffNumber }
      );
      if (hasMultipleStaves) {
        groupIds[staffId] = part.id;
      }

      const tieFlags = new Map<string, TiePitchFlags[]>();
      const slurMarkersStash = new Map<string, NormalizedNoteEvent['slurs']>();
      const measureLocationByEvent = new Map<string, number>();
      const voiceStates = new Map<string, VoiceConversionState>();
      const voiceIdByLabel = new Map<string, string>();

      const voiceIdForLabel = (label: string): string => {
        const existing = voiceIdByLabel.get(label);
        if (existing) return existing;
        const safe = sanitizeIdentifier(label, 'v');
        let candidate = `${staffId}-v${safe}`;
        let suffix = 1;
        while ([...voiceIdByLabel.values()].includes(candidate)) {
          suffix++;
          candidate = `${staffId}-v${safe}_${suffix}`;
        }
        voiceIdByLabel.set(label, candidate);
        return candidate;
      };

      for (let measureIndex = 0; measureIndex < maxMeasures; measureIndex++) {
        const measure = part.measures[measureIndex];
        const lmMeasureNumber = measureIndex + 1;
        const originalMeasureNumber = measure?.originalNumber;
        const localVoicesByStaff = new Map<number, LocalVoiceBuild[]>();

        if (!measure) {
          // Parte con menos compases que el documento: rellenar con silencio implícito.
          const states = effectiveStates.get(`${part.id}::${partStaff.staffNumber}`);
          const state = states?.[measureIndex];
          const capacity = state ? measureCapacity(state.timeSignature) : 4;
          const voiceId = voiceIdForLabel('1');
          const figures = decomposeDuration(capacity);
          const events: NotatedEvent[] = [];
          let cursor = 0;
          for (const figure of figures) {
            idCounters.gap++;
            const rest = createNotatedRestEvent(
              figure.writtenValue,
              cursor,
              figure.durationBeats,
              voiceId,
              {
                id: `${voiceId}-m${lmMeasureNumber}-gap${idCounters.gap}`,
                measureNumber: lmMeasureNumber,
              }
            );
            rest.writtenValue = figure.writtenValue;
            rest.dots = figure.dots;
            events.push(rest);
            cursor += figure.durationBeats;
          }
          collector.warn(
            'IMPLICIT_REST_INSERTED',
            `La parte ${part.id} no tiene el compás ${lmMeasureNumber}; se insertó un silencio implícito`,
            warningContext(part.id, lmMeasureNumber, undefined, partStaff.staffNumber)
          );
          const local: LocalVoiceBuild = {
            xmlVoice: '1',
            voiceId,
            events,
            originalToEvent: new Map(),
          };
          localVoicesByStaff.set(partStaff.staffNumber, [local]);
          for (const event of events) measureLocationByEvent.set(event.id, lmMeasureNumber);
        } else {
          const staffMeasure = measure.staves.find(
            (entry) => entry.staffNumber === partStaff.staffNumber
          );
          const normalizedVoices = staffMeasure?.voices ?? [];
          const nonEmptyVoices = normalizedVoices.filter(
            (voice) => voice.events.length > 0
          );
          if (nonEmptyVoices.length === 0) {
            // Compás sin eventos en este pentagrama: silencio implícito de compás.
            const states = effectiveStates.get(`${part.id}::${partStaff.staffNumber}`);
            const state = states?.[measureIndex];
            const capacity = state ? measureCapacity(state.timeSignature) : 4;
            const voiceId = voiceIdForLabel('1');
            const figures = decomposeDuration(capacity);
            const events: NotatedEvent[] = [];
            let cursor = 0;
            for (const figure of figures) {
              idCounters.gap++;
              const rest = createNotatedRestEvent(
                figure.writtenValue,
                cursor,
                figure.durationBeats,
                voiceId,
                {
                  id: `${voiceId}-m${lmMeasureNumber}-gap${idCounters.gap}`,
                  measureNumber: lmMeasureNumber,
                }
              );
              rest.writtenValue = figure.writtenValue;
              rest.dots = figure.dots;
              events.push(rest);
              cursor += figure.durationBeats;
            }
            collector.warn(
              'IMPLICIT_REST_INSERTED',
              `Compás ${measure.number} sin eventos en el pentagrama ${partStaff.staffNumber} (parte ${part.id}); se insertó un silencio implícito`,
              warningContext(part.id, lmMeasureNumber, originalMeasureNumber, partStaff.staffNumber)
            );
            const local: LocalVoiceBuild = {
              xmlVoice: '1',
              voiceId,
              events,
              originalToEvent: new Map(),
            };
            localVoicesByStaff.set(partStaff.staffNumber, [local]);
            for (const event of events) measureLocationByEvent.set(event.id, lmMeasureNumber);
          } else {
            const localVoices: LocalVoiceBuild[] = [];
            for (const normalizedVoice of nonEmptyVoices) {
              const voiceId = voiceIdForLabel(normalizedVoice.xmlVoice);
              const local = buildLocalVoice(
                part.id,
                partStaff,
                measureIndex,
                measure,
                normalizedVoice,
                voiceId,
                collector,
                tieFlags,
                slurMarkersStash,
                allTuplets,
                idCounters,
                lossyRef
              );
              localVoices.push(local);
              for (const event of local.events) {
                measureLocationByEvent.set(event.id, lmMeasureNumber);
              }
            }
            localVoicesByStaff.set(partStaff.staffNumber, localVoices);
          }
        }

        // Direcciones de este compás (solo afectan al pentagrama de esta parte).
        collectDirectionsForMeasure(
          part.id,
          measure ?? {
            index: measureIndex,
            number: lmMeasureNumber,
            originalNumber: String(lmMeasureNumber),
            implicit: false,
            staves: [],
            attributeChanges: [],
            directions: [],
            barlines: [],
          },
          measureIndex,
          localVoicesByStaff,
          collector,
          lossyRef,
          stats
        );

        // Acumular eventos del pentagrama en la voz de pentagrama (global).
        const localVoices = localVoicesByStaff.get(partStaff.staffNumber) ?? [];
        for (const local of localVoices) {
          let state = voiceStates.get(local.voiceId);
          if (!state) {
            const voiceIndex = voiceStates.size;
            const staffVoice = createStaffVoice(
              local.voiceId,
              `Voz ${local.xmlVoice}`,
              { index: voiceIndex, stemDirection: 'auto' }
            );
            state = {
              staffVoice,
              voiceId: local.voiceId,
              xmlVoice: local.xmlVoice,
            };
            voiceStates.set(local.voiceId, state);
            staff.voices.push(staffVoice);
            stats.voices++;
          }
          state.staffVoice.events.push(...local.events);
        }
      }

      // Ligaduras de prolongación y expresión en todo el pentagrama.
      applyTiesAndSlursForStaff(
        part.id,
        staff.voices,
        tieFlags,
        slurMarkersStash,
        measureLocationByEvent,
        collector,
        stats,
        allSlurs,
        lossyRef
      );

      staffList.push(staff);
    }
  }

  let document = createScoreDocumentFromStaffs(staffList, {
    id: 'musicxml-import',
    title: normalized.metadata.title,
    composer: normalized.metadata.composer,
    layout: options?.layout,
    slurs: allSlurs.length > 0 ? allSlurs : undefined,
    tuplets: allTuplets.length > 0 ? allTuplets : undefined,
    groupIds: Object.keys(groupIds).length > 0 ? groupIds : undefined,
  });

  // Aplicar sobrescrituras globales de compás (validación de convergencia previa).
  if (overrides.size > 0) {
    const measures = document.measures.map((measure, index) => {
      const override = overrides.get(index);
      if (!override) return measure;
      return { ...measure, ...override };
    });
    document = createScoreDocument({ ...document, measures });
  }

  // Recontar estadísticas finales sobre el documento real.
  const recount: MusicXmlStats = {
    ...stats,
    parts: normalized.metadata.parts.length,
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
  const countedTupletIds = new Set<string>();
  for (const measure of document.measures) {
    for (const staffMeasure of measure.staves) {
      for (const voice of staffMeasure.voices) {
        recount.voices++;
        for (const tuplet of voice.tuplets ?? []) {
          const key = tuplet.id ?? `${voice.id}-${tuplet.startBeat}`;
          if (!countedTupletIds.has(key)) countedTupletIds.add(key);
        }
        for (const event of voice.events) {
          if (countedEvents.has(event.id)) continue;
          countedEvents.add(event.id);
          recount.events++;
          if (event.type === 'rest') recount.rests++;
          else if (event.type === 'chord') recount.chords++;
          else recount.notes++;
          for (const marking of event.markings ?? []) {
            if (marking.type === 'tie') {
              const content = marking.content as { continuesToNext?: boolean };
              if (content.continuesToNext === true) recount.ties++;
            } else if (marking.type === 'dynamic') recount.dynamics++;
            else if (marking.type === 'articulation') recount.articulations++;
            else if (marking.type === 'tempo') recount.tempoMarks++;
          }
        }
      }
    }
  }
  recount.tuplets = countedTupletIds.size;

  const metadataParts = normalized.metadata.parts.map((partMeta) => ({
    id: partMeta.id,
    name: partMeta.name,
    abbreviation: partMeta.abbreviation,
    staffIds: [...partMeta.staffIds],
    instruments: partMeta.instruments.map((instrument: MusicXmlInstrumentMetadata) => ({
      id: instrument.id,
      name: instrument.name,
    })),
  }));

  const result: MusicXmlImportResult = {
    document,
    metadata: {
      title: normalized.metadata.title,
      composer: normalized.metadata.composer,
      sourceVersion: normalized.metadata.sourceVersion,
      parts: metadataParts,
      originalMeasureNumbers: normalized.metadata.originalMeasureNumbers
        ? [...normalized.metadata.originalMeasureNumbers]
        : undefined,
    },
    warnings: collector.warnings,
    unsupportedFeatures: collector.unsupportedFeatures,
    stats: recount,
    sourceFormat: 'musicxml',
    hasUnsupportedLoss: lossyRef.value || collector.unsupportedFeatures.length > 0,
  };
  return result;
}

export function importNormalizedMusicXmlWithOptions(
  normalized: NormalizedMusicXmlScore,
  options?: ImportMusicXmlOptions
): MusicXmlImportResult {
  const limits = resolveLimits(options?.limits);
  return importNormalizedMusicXml(normalized, limits, options);
}

export type {
  MusicXmlLimits,
  ScoreDocument,
  ScoreMeasure,
  ScoreMeasureStaff,
  ScoreMeasureVoice,
  ScoreStaff,
  DynamicMark,
  TempoMark,
  NormalizedDirection,
  NormalizedMeasure,
  NormalizedPart,
};

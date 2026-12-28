/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Comparación musical/estructural de ScoreDocument — ETAPA 4.5.
 *
 * Compara dos documentos LM por su contenido musical y estructural
 * (alturas escritas exactas, ritmo, compases, voces, acordes, ligaduras,
 * tuplets, armaduras, claves, dinámicas, articulaciones y tempo), ignorando
 * identificadores internos, layout y metadatos de presentación.
 */

import type {
  Articulation,
  Clef,
  DynamicMark,
  KeySignatureNotation,
  NotatedEvent,
  Slur,
  TempoMark,
  TimeSignatureNotation,
  Tuplet,
  WrittenPitch,
} from '../music-notation';
import {
  getEventPitches,
  getSlurMarkings,
  getTieMarkings,
  writtenPitchIdentity,
} from '../music-notation';
import type {
  ScoreDocument,
  ScoreMeasure,
  ScoreMeasureVoice,
  ScoreStaff,
} from '../music-notation/score-document';
import type { ScoreComparisonResult } from './types';

const EPS = 1e-4;

function round(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

function roundKey(value: number): string {
  return round(value).toFixed(4);
}

function canonicalClef(clef: Clef | undefined): string {
  if (!clef) return 'none';
  return `${clef.type}:${clef.line}`;
}

function canonicalKey(key: KeySignatureNotation | undefined): string {
  if (!key) return 'none';
  return [
    `mode=${key.mode}`,
    `count=${key.accidentalsCount}`,
    `flats=${[...key.flats].join(',')}`,
    `sharps=${[...key.sharps].join(',')}`,
  ].join('|');
}

function canonicalTime(time: TimeSignatureNotation | undefined): string {
  if (!time) return 'none';
  return `${time.numerator}/${time.denominator}`;
}

function pitchIdentity(pitch: WrittenPitch): string {
  try {
    return writtenPitchIdentity(pitch);
  } catch {
    return `${pitch.name}:${pitch.accidental}:${pitch.octave}`;
  }
}

function pitchIdentities(event: NotatedEvent): string[] {
  if (event.type === 'rest') return [];
  try {
    return getEventPitches(event).map(pitchIdentity);
  } catch {
    return [];
  }
}

interface EventEndpoint {
  staffIndex: number;
  measureIndex: number;
  voiceKey: string;
  startBeat: string;
  duration: string;
  pitches: string[];
  kind: string;
}

function endpointKey(endpoint: EventEndpoint): string {
  return [
    `s${endpoint.staffIndex}`,
    `m${endpoint.measureIndex}`,
    `v${endpoint.voiceKey}`,
    `@${endpoint.startBeat}`,
    `d${endpoint.duration}`,
    `p[${endpoint.pitches.join(',')}]`,
    endpoint.kind,
  ].join('|');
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
  if (tuplets.length === 1) {
    const only = tuplets[0];
    const notes = only.notes ?? [];
    if (notes.length === 0) {
      const factor = only.theoreticalDivision / Math.max(1, only.noteCount);
      const approxDuration = event.durationBeats * factor;
      const base: Record<string, number> = {
        whole: 4,
        half: 2,
        quarter: 1,
        eighth: 0.5,
        sixteenth: 0.25,
        thirtysecond: 0.125,
        sixtyfourth: 0.0625,
      };
      const baseValue = only.baseValue ?? 'quarter';
      const dots = only.dots ?? 0;
      const expected = (base[baseValue] ?? 1) * (2 - Math.pow(0.5, dots));
      if (Math.abs(approxDuration - expected) <= 0.01) return only;
    }
  }
  return undefined;
}

function canonicalTupletSignature(tuplet: Tuplet): string {
  return `${tuplet.noteCount}:${tuplet.theoreticalDivision}:${tuplet.baseValue ?? '?'}:${tuplet.dots ?? 0}:${tuplet.symbol ?? ''}`;
}

interface CanonicalVoice {
  key: string;
  events: Array<{
    descriptor: string;
    event: NotatedEvent;
  }>;
  tuplets: string[];
}

function canonicalizeEvent(
  event: NotatedEvent,
  voice: ScoreMeasureVoice
): { descriptor: string; tieStarts: boolean[]; tieStops: boolean[] } {
  const pitches = pitchIdentities(event);
  const dynamics: string[] = [];
  const articulations: string[] = [];
  const tempos: string[] = [];
  const tieStarts: boolean[] = pitches.map(() => false);
  const tieStops: boolean[] = pitches.map(() => false);

  for (const marking of event.markings ?? []) {
    if (marking.type === 'dynamic') {
      const content = marking.content as DynamicMark;
      const value =
        typeof content?.value === 'string' && content.value.trim() !== ''
          ? content.value.trim()
          : typeof content?.displayText === 'string'
            ? content.displayText.trim()
            : '';
      const placement =
        content?.position === 'above' || content?.positionRef === 'above' ? 'above' : 'below';
      dynamics.push(`${value}@${placement}`);
    } else if (marking.type === 'articulation') {
      const content = marking.content as Articulation;
      if (typeof content?.type === 'string') articulations.push(content.type);
    } else if (marking.type === 'tempo') {
      const content = marking.content as TempoMark;
      const bpm = typeof content?.beatsPerMinute === 'number' ? round(content.beatsPerMinute) : 0;
      tempos.push(`${content?.unit ?? '?'}:${bpm}`);
    }
  }

  // Ties por pitch: usar marcas si existen; si no, flags del evento para pitch 0.
  const tieMarkings = getTieMarkings(event);
  let hasStructuredTie = false;
  for (const tie of tieMarkings) {
    hasStructuredTie = true;
    const pitchIndex = tie.pitchIndex ?? 0;
    if (pitchIndex < 0 || pitchIndex >= pitches.length) continue;
    if (
      (tie.fromEventId === event.id || tie.fromEventId === undefined) &&
      tie.continuesToNext === true
    ) {
      tieStarts[pitchIndex] = true;
    }
    if (
      (tie.toEventId === event.id || tie.toEventId === undefined) &&
      tie.continuesPrevious === true
    ) {
      tieStops[pitchIndex] = true;
    }
  }
  if (!hasStructuredTie && pitches.length > 0) {
    if (event.tieToNext) tieStarts[0] = true;
    if (event.tieFromPrevious) tieStops[0] = true;
  }

  const tuplet = findTupletForEvent(voice, event);
  // Los silencios se comparan por posición y duración (los documentos LM pueden
  // no declarar figura escrita en silencios de igual duración).
  const isRest = event.type === 'rest';
  const descriptor = JSON.stringify({
    kind: event.type,
    startBeat: roundKey(event.startBeat),
    duration: roundKey(event.durationBeats),
    writtenValue: isRest ? null : event.writtenValue ?? null,
    dots: isRest ? 0 : event.dots ?? 0,
    pitches,
    dynamics: [...dynamics].sort(),
    articulations: [...articulations].sort(),
    tempos: [...tempos].sort(),
    ties: pitches.map((_, index) => `${tieStarts[index] ? 'S' : '-'}${tieStops[index] ? 'E' : '-'}`),
    tuplet: tuplet ? canonicalTupletSignature(tuplet) : null,
  });
  return { descriptor, tieStarts, tieStops };
}

interface CanonicalScore {
  staves: string[];
  measures: Array<{
    number: number;
    effective: string[];
    staves: Array<{
      staffId: string;
      voices: string[];
    }>;
  }>;
  tieLinks: string[];
  slurLinks: string[];
  title: string;
  composer: string;
}

function effectiveMeasureState(
  measure: ScoreMeasure,
  staff: ScoreStaff,
  previous: Map<string, { clef: string; key: string; time: string }>
): { clef: string; key: string; time: string } {
  const prior = previous.get(staff.id) ?? {
    clef: canonicalClef(staff.clef),
    key: canonicalKey(staff.keySignature),
    time: canonicalTime(staff.timeSignature),
  };
  const next = {
    clef: measure.clef ? canonicalClef(measure.clef) : prior.clef,
    key: measure.keySignature ? canonicalKey(measure.keySignature) : prior.key,
    time: measure.timeSignature ? canonicalTime(measure.timeSignature) : prior.time,
  };
  previous.set(staff.id, next);
  return next;
}

function canonicalizeScore(document: ScoreDocument): CanonicalScore {
  const staves = [...document.staves].map(
    (staff) => `${canonicalClef(staff.clef)}|${canonicalKey(staff.keySignature)}|${canonicalTime(staff.timeSignature)}`
  );

  const previousState = new Map<string, { clef: string; key: string; time: string }>();
  const eventEndpointById = new Map<string, { endpoint: EventEndpoint; event: NotatedEvent; tieStarts: boolean[]; tieStops: boolean[] }>();
  const measures: CanonicalScore['measures'] = [];

  for (let measureIndex = 0; measureIndex < document.measures.length; measureIndex++) {
    const measure = document.measures[measureIndex];
    const effective: string[] = [];
    for (const staff of document.staves) {
      const state = effectiveMeasureState(measure, staff, previousState);
      effective.push(`${state.clef}|${state.key}|${state.time}`);
    }
    const measureStaves: Array<{ staffId: string; voices: string[] }> = [];
    for (let staffIndex = 0; staffIndex < document.staves.length; staffIndex++) {
      const staff = document.staves[staffIndex];
      const staffMeasure = measure.staves.find((entry) => entry.staffId === staff.id);
      const voices: Array<{ key: string; voice: CanonicalVoice }> = [];
      for (const voice of staffMeasure?.voices ?? []) {
        const canonicalVoice: CanonicalVoice = { key: '', events: [], tuplets: [] };
        const sortedEvents = [...voice.events].sort((a, b) => a.startBeat - b.startBeat);
        for (const event of sortedEvents) {
          const canonicalEvent = canonicalizeEvent(event, voice);
          canonicalVoice.events.push({ descriptor: canonicalEvent.descriptor, event });
        }
        canonicalVoice.tuplets = (voice.tuplets ?? [])
          .map(
            (tuplet) =>
              `${canonicalTupletSignature(tuplet)}@${roundKey(tuplet.startBeat ?? 0)}:${tuplet.notes?.length ?? 0}`
          )
          .sort();
        canonicalVoice.key = JSON.stringify({
          events: canonicalVoice.events.map((entry) => entry.descriptor),
          tuplets: canonicalVoice.tuplets,
        });
        voices.push({ key: canonicalVoice.key, voice: canonicalVoice });
      }
      voices.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
      const voiceCounts = new Map<string, number>();
      const orderedVoiceKeys: string[] = [];
      for (const entry of voices) {
        const ordinal = voiceCounts.get(entry.key) ?? 0;
        voiceCounts.set(entry.key, ordinal + 1);
        const voiceKey = `${entry.key}#${ordinal}`;
        orderedVoiceKeys.push(entry.key);
        for (const canonicalEvent of entry.voice.events) {
          const event = canonicalEvent.event;
          const descriptor = JSON.parse(canonicalEvent.descriptor) as { ties?: string[] };
          const tieToggles = descriptor.ties ?? [];
          const tieStarts = tieToggles.map((item) => item.startsWith('S'));
          const tieStops = tieToggles.map((item) => item.endsWith('E'));
          const endpoint: EventEndpoint = {
            staffIndex,
            measureIndex,
            voiceKey,
            startBeat: roundKey(event.startBeat),
            duration: roundKey(event.durationBeats),
            pitches: pitchIdentities(event),
            kind: event.type,
          };
          eventEndpointById.set(event.id, {
            endpoint,
            event,
            tieStarts,
            tieStops,
          });
        }
      }
      measureStaves.push({ staffId: staff.id, voices: orderedVoiceKeys });
    }
    measures.push({
      number: measure.number,
      effective,
      staves: measureStaves,
    });
  }

  // Enlaces de prolongación: para cada pitch con tieStart buscar el siguiente
  // evento con tieStop en la misma voz con la misma altura escrita.
  const tieLinks: string[] = [];
  const voiceEventIds = new Map<string, string[]>();
  for (let measureIndex = 0; measureIndex < document.measures.length; measureIndex++) {
    const measure = document.measures[measureIndex];
    for (const staff of document.staves) {
      const staffMeasure = measure.staves.find((entry) => entry.staffId === staff.id);
      for (const voice of staffMeasure?.voices ?? []) {
        for (const event of voice.events) {
          const info = eventEndpointById.get(event.id);
          if (!info) continue;
          const key = `${info.endpoint.staffIndex}|${info.endpoint.voiceKey}`;
          const list = voiceEventIds.get(key) ?? [];
          list.push(event.id);
          voiceEventIds.set(key, list);
        }
      }
    }
  }
  for (const ids of voiceEventIds.values()) {
    ids.sort((a, b) => {
      const ea = eventEndpointById.get(a);
      const eb = eventEndpointById.get(b);
      if (!ea || !eb) return 0;
      return (
        ea.endpoint.measureIndex - eb.endpoint.measureIndex ||
        Number(ea.endpoint.startBeat) - Number(eb.endpoint.startBeat)
      );
    });
    for (let index = 0; index < ids.length; index++) {
      const info = eventEndpointById.get(ids[index]);
      if (!info) continue;
      for (let pitchIndex = 0; pitchIndex < info.endpoint.pitches.length; pitchIndex++) {
        if (!info.tieStarts[pitchIndex]) continue;
        const identity = info.endpoint.pitches[pitchIndex];
        let target: { endpoint: EventEndpoint; pitchIndex: number } | undefined;
        for (let nextIndex = index + 1; nextIndex < ids.length; nextIndex++) {
          const candidate = eventEndpointById.get(ids[nextIndex]);
          if (!candidate) continue;
          const candidatePitchIndex = candidate.endpoint.pitches.indexOf(identity);
          if (candidatePitchIndex >= 0 && candidate.tieStops[candidatePitchIndex]) {
            target = { endpoint: candidate.endpoint, pitchIndex: candidatePitchIndex };
            break;
          }
        }
        if (target) {
          tieLinks.push(
            `${endpointKey(info.endpoint)}#${pitchIndex}:${identity}→${endpointKey(target.endpoint)}#${target.pitchIndex}`
          );
        } else {
          tieLinks.push(`${endpointKey(info.endpoint)}#${pitchIndex}:${identity}→UNRESOLVED`);
        }
      }
    }
  }
  tieLinks.sort();

  // Ligaduras de expresión: usar document.slurs y también marcas en eventos.
  const slurs: Slur[] = [];
  const seenSlurs = new Set<string>();
  const addSlur = (slur: Slur): void => {
    const key = slur.id ?? `${slur.startEventId ?? '?'}->${slur.endEventId ?? '?'}`;
    if (seenSlurs.has(key)) return;
    seenSlurs.add(key);
    slurs.push(slur);
  };
  for (const slur of document.slurs ?? []) addSlur(slur);
  for (const measure of document.measures) {
    for (const staffMeasure of measure.staves) {
      for (const voice of staffMeasure.voices) {
        for (const event of voice.events) {
          for (const slur of getSlurMarkings(event)) addSlur(slur);
        }
      }
    }
  }
  const slurLinks: string[] = [];
  for (const slur of slurs) {
    const start = slur.startEventId ? eventEndpointById.get(slur.startEventId) : undefined;
    const end = slur.endEventId ? eventEndpointById.get(slur.endEventId) : undefined;
    if (!start || !end) {
      slurLinks.push(`unresolved:${slur.startEventId ?? '?'}->${slur.endEventId ?? '?'}`);
      continue;
    }
    slurLinks.push(`${endpointKey(start.endpoint)}→${endpointKey(end.endpoint)}`);
  }
  slurLinks.sort();

  return {
    staves,
    measures,
    tieLinks,
    slurLinks,
    title: document.title ?? '',
    composer: document.composer ?? '',
  };
}

function pushDifference(differences: string[], message: string): void {
  if (differences.length < 200) differences.push(message);
}

/**
 * Compara dos ScoreDocument por equivalencia musical/estructural.
 * No compara ids, layout, colores, nombres de voz ni formato XML.
 */
export function compareScoreDocuments(a: ScoreDocument, b: ScoreDocument): ScoreComparisonResult {
  const differences: string[] = [];
  const ca = canonicalizeScore(a);
  const cb = canonicalizeScore(b);

  if (ca.staves.length !== cb.staves.length) {
    pushDifference(
      differences,
      `Número de pentagramas distinto: ${ca.staves.length} ≠ ${cb.staves.length}`
    );
  } else {
    for (let index = 0; index < ca.staves.length; index++) {
      if (ca.staves[index] !== cb.staves[index]) {
        pushDifference(
          differences,
          `Pentagrama ${index}: atributos iniciales distintos (${ca.staves[index]} ≠ ${cb.staves[index]})`
        );
      }
    }
  }

  if (ca.measures.length !== cb.measures.length) {
    pushDifference(
      differences,
      `Número de compases distinto: ${ca.measures.length} ≠ ${cb.measures.length}`
    );
  }
  const measureCount = Math.min(ca.measures.length, cb.measures.length);
  for (let measureIndex = 0; measureIndex < measureCount; measureIndex++) {
    const ma = ca.measures[measureIndex];
    const mb = cb.measures[measureIndex];
    if (ma.number !== mb.number) {
      pushDifference(
        differences,
        `Compás índice ${measureIndex}: número distinto (${ma.number} ≠ ${mb.number})`
      );
    }
    if (ma.effective.length !== mb.effective.length) {
      pushDifference(
        differences,
        `Compás ${ma.number}: número de pentagramas con estado distinto (${ma.effective.length} ≠ ${mb.effective.length})`
      );
    } else {
      for (let staffIndex = 0; staffIndex < ma.effective.length; staffIndex++) {
        if (ma.effective[staffIndex] !== mb.effective[staffIndex]) {
          pushDifference(
            differences,
            `Compás ${ma.number}, pentagrama ${staffIndex}: clave/armadura/compás efectivo distinto (${ma.effective[staffIndex]} ≠ ${mb.effective[staffIndex]})`
          );
        }
      }
    }
    if (ma.staves.length !== mb.staves.length) {
      pushDifference(
        differences,
        `Compás ${ma.number}: número de pentagramas distinto (${ma.staves.length} ≠ ${mb.staves.length})`
      );
      continue;
    }
    for (let staffIndex = 0; staffIndex < ma.staves.length; staffIndex++) {
      const sa = ma.staves[staffIndex];
      const sb = mb.staves[staffIndex];
      if (sa.voices.length !== sb.voices.length) {
        pushDifference(
          differences,
          `Compás ${ma.number}, pentagrama ${staffIndex}: número de voces distinto (${sa.voices.length} ≠ ${sb.voices.length})`
        );
        continue;
      }
      for (let voiceIndex = 0; voiceIndex < sa.voices.length; voiceIndex++) {
        if (sa.voices[voiceIndex] !== sb.voices[voiceIndex]) {
          pushDifference(
            differences,
            `Compás ${ma.number}, pentagrama ${staffIndex}, voz ${voiceIndex}: contenido musical distinto`
          );
        }
      }
    }
  }

  if (ca.tieLinks.length !== cb.tieLinks.length) {
    pushDifference(
      differences,
      `Número de ligaduras de prolongación distinto: ${ca.tieLinks.length} ≠ ${cb.tieLinks.length}`
    );
  }
  const tieSetA = new Set(ca.tieLinks);
  const tieSetB = new Set(cb.tieLinks);
  for (const link of ca.tieLinks) {
    if (!tieSetB.has(link)) pushDifference(differences, `Ligadura de prolongación solo en A: ${link}`);
  }
  for (const link of cb.tieLinks) {
    if (!tieSetA.has(link)) pushDifference(differences, `Ligadura de prolongación solo en B: ${link}`);
  }

  const slurSetA = new Set(ca.slurLinks);
  const slurSetB = new Set(cb.slurLinks);
  for (const link of ca.slurLinks) {
    if (!slurSetB.has(link)) pushDifference(differences, `Ligadura de expresión solo en A: ${link}`);
  }
  for (const link of cb.slurLinks) {
    if (!slurSetA.has(link)) pushDifference(differences, `Ligadura de expresión solo en B: ${link}`);
  }

  const hasMusicDifferences = differences.length > 0;
  if (ca.title !== cb.title && !hasMusicDifferences) {
    // Título distinto no invalida la equivalencia musical, pero se informa.
    pushDifference(differences, `Título distinto: '${ca.title}' ≠ '${cb.title}'`);
  }
  if (ca.composer !== cb.composer && !hasMusicDifferences) {
    pushDifference(differences, `Compositor distinto: '${ca.composer}' ≠ '${cb.composer}'`);
  }

  return { equivalent: differences.length === 0, differences };
}

export { EPS as MUSICXML_COMPARISON_EPSILON };

/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Normalización MusicXML → representación musical intermedia — ETAPA 4.5.
 *
 * Convierte el AST raw en valores musicales validados (beats, figuras,
 * atributos efectivos, voces, acordes, tuplets y direcciones) y recoge
 * advertencias identificables de todo lo que no puede representarse.
 */

import type {
  Clef,
  DynamicMark,
  KeySignatureNotation,
  NoteValue,
  TempoMark,
  TimeSignatureNotation,
} from '../music-notation';
import { analyzeMeter } from '../music-notation/meter';
import { calculateEventDuration } from '../music-notation/durations';
import { MusicXmlError, MusicXmlWarningCollector } from './errors';
import { countRawNotes } from './parser';
import type {
  MusicXmlLimits,
  MusicXmlWarningCode,
  NormalizedBarline,
  NormalizedDirection,
  NormalizedKeyTimeClefChange,
  NormalizedMeasure,
  NormalizedMusicXmlScore,
  NormalizedNoteEvent,
  NormalizedPart,
  NormalizedPartStaff,
  NormalizedPitch,
  NormalizedStaffMeasure,
  NormalizedTupletGroup,
  NormalizedVoiceMeasure,
  RawAttributesElement,
  RawClefChange,
  RawDirectionElement,
  RawMusicXmlScore,
  RawNoteElement,
  RawTimeChange,
  RawTupletMarker,
} from './types';

const KEY_FLATS = ['Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb', 'Fb'] as const;
const KEY_SHARPS = ['F#', 'C#', 'G#', 'D#', 'A#', 'E#', 'B#'] as const;

const NOTE_TYPE_MAP: Record<string, NoteValue> = {
  whole: 'whole',
  half: 'half',
  quarter: 'quarter',
  eighth: 'eighth',
  '16th': 'sixteenth',
  '32nd': 'thirtysecond',
  '64th': 'sixtyfourth',
};

const BEAT_UNIT_MAP: Record<string, NoteValue> = {
  whole: 'whole',
  half: 'half',
  quarter: 'quarter',
  eighth: 'eighth',
  '16th': 'sixteenth',
  '32nd': 'thirtysecond',
  '64th': 'sixtyfourth',
};

const ARTICULATION_MAP: Record<string, string> = {
  staccato: 'staccato',
  accent: 'accent',
  tenuto: 'tenuto',
  'strong-accent': 'marcato',
  staccatissimo: 'staccatissimo',
};

const DURATION_EPS = 1e-5;

function keySignatureFromFifths(fifths: number, mode: 'major' | 'minor', clef: Clef): KeySignatureNotation {
  const flats = fifths < 0 ? [...KEY_FLATS.slice(0, Math.min(7, -fifths))] : [];
  const sharps = fifths > 0 ? [...KEY_SHARPS.slice(0, Math.min(7, fifths))] : [];
  return {
    clef,
    flats,
    sharps,
    accidentalsCount: flats.length + sharps.length,
    relative: 'relative',
    mode,
  };
}

function timeSignatureFromRaw(raw: RawTimeChange, context: string): TimeSignatureNotation {
  if (raw.senzaMisura) {
    throw new MusicXmlError('UNSUPPORTED_TIME_SIGNATURE', `Compás senza-misura no soportado en ${context}`);
  }
  if (!/^\d+$/.test(raw.beats.trim())) {
    throw new MusicXmlError(
      'UNSUPPORTED_TIME_SIGNATURE',
      `Compás aditivo o no entero no soportado ('${raw.beats}') en ${context}`
    );
  }
  const numerator = Number(raw.beats);
  const denominator = raw.beatType;
  if (!Number.isSafeInteger(numerator) || numerator < 1 || !Number.isSafeInteger(denominator)) {
    throw new MusicXmlError('UNSUPPORTED_TIME_SIGNATURE', `Compás inválido en ${context}`);
  }
  if (denominator < 1 || denominator > 64 || (denominator & (denominator - 1)) !== 0) {
    throw new MusicXmlError(
      'UNSUPPORTED_TIME_SIGNATURE',
      `Denominador de compás inválido (${denominator}) en ${context}`
    );
  }
  let isCompound = false;
  try {
    isCompound = analyzeMeter({ numerator, denominator }).isCompound;
  } catch {
    isCompound = false;
  }
  return {
    numerator,
    denominator,
    name: `${numerator}/${denominator}`,
    isCompound,
    divisionFormula: undefined,
  };
}

function clefFromRaw(raw: RawClefChange, context: string): Clef {
  if (raw.octaveChange !== undefined && raw.octaveChange !== 0) {
    throw new MusicXmlError('UNSUPPORTED_CLEF', `Clave con octava desplazada no soportada en ${context}`);
  }
  const sign = raw.sign.trim();
  const line = raw.line;
  if (sign === 'G' && (line === undefined || line === 2)) {
    return { type: 'treble', line: 2, name: 'Sol' };
  }
  if (sign === 'F' && (line === undefined || line === 4)) {
    return { type: 'bass', line: 4, name: 'Fa' };
  }
  if (sign === 'C' && line === 3) {
    return { type: 'alto', line: 3, name: 'Do' };
  }
  if (sign === 'C' && line === 4) {
    return { type: 'tenor', line: 4, name: 'Do' };
  }
  if (sign === 'percussion') {
    return { type: 'percussion', line: 2, name: 'Percusión' };
  }
  throw new MusicXmlError(
    'UNSUPPORTED_CLEF',
    `Clave no soportada: sign=${sign}${line !== undefined ? ` line=${line}` : ''} (${context})`
  );
}

function defaultClef(): Clef {
  return { type: 'treble', line: 2, name: 'Sol' };
}

function defaultTime(): TimeSignatureNotation {
  return { numerator: 4, denominator: 4, name: '4/4', isCompound: false, divisionFormula: undefined };
}

function clefsEqual(a: Clef, b: Clef): boolean {
  return a.type === b.type && a.line === b.line;
}

function keysEqual(a: KeySignatureNotation, b: KeySignatureNotation): boolean {
  return (
    a.mode === b.mode &&
    a.accidentalsCount === b.accidentalsCount &&
    a.flats.join(',') === b.flats.join(',') &&
    a.sharps.join(',') === b.sharps.join(',')
  );
}

function timesEqual(a: TimeSignatureNotation, b: TimeSignatureNotation): boolean {
  return a.numerator === b.numerator && a.denominator === b.denominator;
}

function dotMultiplier(dots: number): number {
  return 2 - Math.pow(0.5, dots);
}

function findFigureForDuration(durationBeats: number, tupletFactor = 1): { value: NoteValue; dots: number } | undefined {
  const values: NoteValue[] = [
    'whole', 'half', 'quarter', 'eighth', 'sixteenth', 'thirtysecond', 'sixtyfourth',
  ];
  const base: Record<NoteValue, number> = {
    whole: 4, half: 2, quarter: 1, eighth: 0.5,
    sixteenth: 0.25, thirtysecond: 0.125, sixtyfourth: 0.0625,
  };
  for (const value of values) {
    for (let dots = 0; dots <= 4; dots++) {
      if (Math.abs(base[value] * dotMultiplier(dots) * tupletFactor - durationBeats) <= DURATION_EPS) {
        return { value, dots };
      }
    }
  }
  return undefined;
}

function alterFromAccidental(accidental: string | undefined): number | undefined {
  if (!accidental) return undefined;
  switch (accidental.toLowerCase()) {
    case 'natural': return 0;
    case 'sharp': return 1;
    case 'flat': return -1;
    case 'double-sharp':
    case 'sharp-sharp': return 2;
    case 'double-flat':
    case 'flat-flat': return -2;
    default: return undefined;
  }
}

function normalizeVoiceLabel(label: string | undefined): string {
  const trimmed = (label ?? '').trim();
  return trimmed === '' ? '1' : trimmed;
}

function parseNoteContent(
  note: RawNoteElement,
  context: string
): { pitches: NormalizedPitch[] } {
  if (note.content.kind === 'unpitched') {
    throw new MusicXmlError('UNSUPPORTED_UNPITCHED', `Notas unpitched (percusión sin altura) no soportadas en ${context}`);
  }
  if (note.content.kind === 'rest') {
    return { pitches: [] };
  }
  const rawPitch = note.content.pitch;
  const step = rawPitch.step.trim().toUpperCase();
  if (!/^[A-G]$/.test(step)) {
    throw new MusicXmlError('INVALID_NOTE', `Paso de nota inválido '${rawPitch.step}' en ${context}`);
  }
  const alter = rawPitch.alter ?? 0;
  if (!Number.isFinite(alter) || !Number.isInteger(alter) || alter < -2 || alter > 2) {
    throw new MusicXmlError(
      'UNSUPPORTED_ALTERATION',
      `Alteración microtonal o fuera de rango (${String(alter)}) no soportada en ${context}`
    );
  }
  if (!Number.isSafeInteger(rawPitch.octave) || rawPitch.octave < -1 || rawPitch.octave > 9) {
    throw new MusicXmlError('INVALID_NOTE', `Octava inválida (${rawPitch.octave}) en ${context}`);
  }
  const pitch: NormalizedPitch = {
    step,
    alter,
    octave: rawPitch.octave,
    accidentalPrinted: note.accidental,
    tieStart: note.chordTieStarts || note.tiedStarts,
    tieStop: note.chordTieStops || note.tiedStops,
    articulations: [...note.articulations],
    fermata: note.fermata,
  };
  return { pitches: [pitch] };
}

function ensureTupletGroups(
  events: NormalizedNoteEvent[],
  voiceContext: string,
  collector: MusicXmlWarningCollector,
  warningContext: { partId: string; measureNumber: number; staffNumber: number }
): NormalizedTupletGroup[] {
  const groups: NormalizedTupletGroup[] = [];
  const covered = new Set<number>();
  const open = new Map<string, number>();

  const closeGroup = (numberKey: string, endIndex: number): void => {
    const startIndex = open.get(numberKey);
    if (startIndex === undefined) {
      throw new MusicXmlError('UNSUPPORTED_TUPLET', `Cierre de tuplet sin inicio en ${voiceContext}`);
    }
    open.delete(numberKey);
    const slice: number[] = [];
    for (let i = startIndex; i <= endIndex; i++) slice.push(i);
    if (slice.length < 2) {
      throw new MusicXmlError('UNSUPPORTED_TUPLET', `Tuplet con menos de dos notas en ${voiceContext}`);
    }
    const first = events[slice[0]];
    const mod = first.tuplet;
    if (!mod || mod.actualNotes < 2 || mod.normalNotes < 1 || mod.actualNotes === mod.normalNotes) {
      throw new MusicXmlError(
        'UNSUPPORTED_TUPLET',
        `Tuplet sin time-modification válido en ${voiceContext}`
      );
    }
    if (slice.length !== mod.actualNotes) {
      throw new MusicXmlError(
        'UNSUPPORTED_TUPLET',
        `Tuplet con ${slice.length} notas pero actual-notes=${mod.actualNotes} en ${voiceContext}; tuplets mixtos/parciales no soportados`
      );
    }
    for (const index of slice) {
      const event = events[index];
      if (covered.has(index)) {
        throw new MusicXmlError('UNSUPPORTED_TUPLET', `Tuplets anidados o solapados no soportados en ${voiceContext}`);
      }
      if (
        !event.tuplet ||
        event.tuplet.actualNotes !== mod.actualNotes ||
        event.tuplet.normalNotes !== mod.normalNotes
      ) {
        throw new MusicXmlError(
          'UNSUPPORTED_TUPLET',
          `Tuplet con proporciones distintas entre notas en ${voiceContext}`
        );
      }
      if (event.writtenValue !== first.writtenValue || event.dots !== first.dots) {
        throw new MusicXmlError(
          'UNSUPPORTED_TUPLET',
          `Tuplet con figuras mixtas (${first.writtenValue}/${event.writtenValue}) no soportado en ${voiceContext}`
        );
      }
    }
    groups.push({
      markerNumber: numberKey,
      events: slice,
      actualNotes: mod.actualNotes,
      normalNotes: mod.normalNotes,
      baseValue: first.writtenValue,
      dots: first.dots,
      inferred: false,
    });
    for (const index of slice) covered.add(index);
  };

  for (let index = 0; index < events.length; index++) {
    const event = events[index];
    for (const marker of event.tupletMarkers) {
      const key = marker.number?.trim() || '1';
      if (marker.type === 'start') {
        if (open.has(key)) {
          throw new MusicXmlError('UNSUPPORTED_TUPLET', `Inicio de tuplet duplicado (${key}) en ${voiceContext}`);
        }
        open.set(key, index);
      } else {
        closeGroup(key, index);
      }
    }
  }
  if (open.size > 0) {
    throw new MusicXmlError('UNSUPPORTED_TUPLET', `Tuplet sin cierre en ${voiceContext}`);
  }

  // Inferir grupos para notas con time-modification sin marcadores <tuplet>.
  for (let index = 0; index < events.length; index++) {
    if (covered.has(index)) continue;
    const seed = events[index];
    if (!seed.tuplet) continue;
    const mod = seed.tuplet;
    const slice: number[] = [];
    let cursorBeat = seed.startBeat;
    let j = index;
    while (j < events.length) {
      const candidate = events[j];
      if (covered.has(j)) break;
      if (!candidate.tuplet) break;
      if (candidate.tuplet.actualNotes !== mod.actualNotes || candidate.tuplet.normalNotes !== mod.normalNotes) break;
      if (candidate.writtenValue !== seed.writtenValue || candidate.dots !== seed.dots) break;
      if (Math.abs(candidate.startBeat - cursorBeat) > DURATION_EPS) break;
      slice.push(j);
      cursorBeat = candidate.startBeat + candidate.durationBeats;
      j++;
    }
    if (slice.length !== mod.actualNotes) {
      throw new MusicXmlError(
        'UNSUPPORTED_TUPLET',
        `time-modification sin agrupación tuplet representable en ${voiceContext}`
      );
    }
    const first = events[slice[0]];
    groups.push({
      markerNumber: undefined,
      events: slice,
      actualNotes: mod.actualNotes,
      normalNotes: mod.normalNotes,
      baseValue: first.writtenValue,
      dots: first.dots,
      inferred: true,
    });
    for (const idx of slice) covered.add(idx);
    collector.warn(
      'TUPLET_INFERRED_FROM_TIME_MODIFICATION',
      `Tuplet inferido desde time-modification en ${voiceContext} (${mod.actualNotes}:${mod.normalNotes})`,
      warningContext
    );
    index = j - 1;
  }
  return groups;
}

function recordAttributeChange(
  changes: NormalizedMeasure['attributeChanges'],
  staffNumber: number,
  partial: NormalizedKeyTimeClefChange
): void {
  let entry = changes.find((item) => item.staffNumber === staffNumber);
  if (!entry) {
    entry = { staffNumber, change: {} };
    changes.push(entry);
  }
  if (partial.key) entry.change.key = partial.key;
  if (partial.time) entry.change.time = partial.time;
  if (partial.clef) entry.change.clef = partial.clef;
}

function mapDynamic(value: string, placement: string | undefined): DynamicMark {
  const normalized = value.trim().toLowerCase();
  const position = placement === 'above' ? 'above' : 'below';
  return {
    value: normalized,
    position,
    displayText: normalized,
    positionRef: position,
  };
}

function tempoUnitFromName(name: string): NoteValue | undefined {
  return BEAT_UNIT_MAP[name.trim()];
}

function normalizedDirectionFromRaw(
  raw: RawDirectionElement,
  positionBeat: number,
  defaultStaff: number,
  collector: MusicXmlWarningCollector,
  warningContext: { partId: string; measureNumber: number }
): NormalizedDirection[] {
  const staffNumber = raw.staff ?? defaultStaff;
  const results: NormalizedDirection[] = [];
  let wordsText: string | undefined;
  for (const type of raw.types) {
    if (type.kind === 'words') {
      wordsText = type.text || undefined;
    }
  }
  let metronomeHandled = false;
  for (const type of raw.types) {
    if (type.kind === 'dynamics') {
      for (const value of type.values) {
        if (!value) continue;
        const dynamic = mapDynamic(value, raw.placement);
        results.push({
          positionBeat,
          staffNumber,
          voiceLabel: raw.voice,
          placement: raw.placement,
          dynamic,
        });
      }
      if (type.otherText) {
        const dynamic = mapDynamic(type.otherText, raw.placement);
        results.push({
          positionBeat,
          staffNumber,
          voiceLabel: raw.voice,
          placement: raw.placement,
          dynamic,
        });
      }
    } else if (type.kind === 'metronome') {
      const unit = tempoUnitFromName(type.beatUnit);
      if (!unit || type.beatUnitDots > 0 || !(type.perMinute > 0)) {
        collector.warn(
          'UNSUPPORTED_TEMPO',
          `Indicación de metrónomo no soportada (beat-unit=${type.beatUnit}, puntillos=${type.beatUnitDots}, per-minute=${type.perMinute})`,
          { ...warningContext, staffNumber, element: 'metronome' }
        );
        collector.unsupported('metronome', 'Metrónomo con unidad/puntillos no representables en TempoMark', {
          partId: warningContext.partId,
          measureNumber: warningContext.measureNumber,
          staffNumber,
        });
        continue;
      }
      const tempo: TempoMark = {
        beatsPerMinute: type.perMinute,
        text: wordsText ?? String(type.perMinute),
        unit,
        appliesTo: undefined,
        instructions: undefined,
      };
      results.push({
        positionBeat,
        staffNumber,
        voiceLabel: raw.voice,
        placement: raw.placement,
        tempo,
      });
      metronomeHandled = true;
    }
  }

  if (raw.soundTempo !== undefined && !metronomeHandled) {
    if (raw.soundTempo > 0) {
      const tempo: TempoMark = {
        beatsPerMinute: raw.soundTempo,
        text: wordsText ?? String(raw.soundTempo),
        unit: 'quarter',
        appliesTo: undefined,
        instructions: undefined,
      };
      results.push({
        positionBeat,
        staffNumber,
        voiceLabel: raw.voice,
        placement: raw.placement,
        tempo,
      });
    } else {
      collector.warn('UNSUPPORTED_TEMPO', `Tempo inválido (${raw.soundTempo}) ignorado`, {
        ...warningContext,
        staffNumber,
      });
    }
  }

  if (wordsText && !metronomeHandled && raw.soundTempo === undefined) {
    collector.warn(
      'UNSUPPORTED_DIRECTION',
      `Indicación textual de dirección no convertida a tempo: '${wordsText}'`,
      { ...warningContext, staffNumber, element: 'direction-type/words' }
    );
    collector.unsupported('direction-type/words', 'Texto de dirección no representable sin indicación de tempo', {
      partId: warningContext.partId,
      measureNumber: warningContext.measureNumber,
      staffNumber,
    });
  }

  for (const type of raw.types) {
    if (type.kind === 'other') {
      collector.warn(
        'UNSUPPORTED_DIRECTION',
        `Dirección MusicXML no soportada: ${type.name}${type.text ? ` ('${type.text}')` : ''}`,
        { ...warningContext, staffNumber, element: `direction-type/${type.name}` }
      );
      collector.unsupported(`direction-type/${type.name}`, 'Tipo de dirección no soportado en el modelo LM', {
        partId: warningContext.partId,
        measureNumber: warningContext.measureNumber,
        staffNumber,
      });
    }
  }
  if (raw.hasUnsupportedSound) {
    collector.warn(
      'UNSUPPORTED_DIRECTION',
      'Atributos de reproducción <sound> no soportados (solo se importa tempo)',
      { ...warningContext, staffNumber, element: 'sound' }
    );
    collector.unsupported('sound', 'Atributos de reproducción adicionales no importados', {
      partId: warningContext.partId,
      measureNumber: warningContext.measureNumber,
      staffNumber,
    });
  }
  return results;
}

/**
 * Normaliza el AST raw MusicXML. No produce todavía un ScoreDocument:
 * conserva la información de partes, compases, voces y direcciones para
 * la conversión LM y la validación musical.
 */
export function normalizeMusicXml(
  score: RawMusicXmlScore,
  limits: MusicXmlLimits
): NormalizedMusicXmlScore {
  const collector = new MusicXmlWarningCollector(limits);
  const noteCount = countRawNotes(score);
  if (noteCount > limits.maxNotes) {
    throw new MusicXmlError(
      'NOTE_LIMIT_EXCEEDED',
      `El documento supera el límite de ${limits.maxNotes} notas (${noteCount})`
    );
  }

  // Elementos no soportados detectados por el parser.
  for (const item of score.unsupported) {
    collector.warn(
      'UNSUPPORTED_ELEMENT',
      `Elemento MusicXML no soportado: <${item.element}> (${item.context})`,
      {
        partId: item.partId,
        originalMeasureNumber: item.originalMeasureNumber,
        staffNumber: item.staffNumber,
        element: item.element,
      }
    );
    collector.unsupported(item.element, `Elemento <${item.element}> no convertido al modelo LM`, {
      partId: item.partId,
      originalMeasureNumber: item.originalMeasureNumber,
      staffNumber: item.staffNumber,
    });
  }

  const partListById = new Map(score.partList.parts.map((part) => [part.id, part]));
  const normalizedParts: NormalizedPart[] = [];
  let lossy = false;
  const maxMeasureCount = Math.max(...score.parts.map((part) => part.measures.length));

  for (const rawPart of score.parts) {
    const declared = partListById.get(rawPart.id);
    if (!declared) {
      throw new MusicXmlError('MISSING_PART', `Parte no declarada: ${rawPart.id}`);
    }
    if (rawPart.measures.length !== maxMeasureCount) {
      collector.warn(
        'MEASURE_COUNT_MISMATCH',
        `La parte ${rawPart.id} tiene ${rawPart.measures.length} compases frente a ${maxMeasureCount} del documento`,
        { partId: rawPart.id }
      );
    }

    // Pre-escanear número de pentagramas declarado.
    let declaredStaves = 1;
    for (const measure of rawPart.measures) {
      for (const element of measure.elements) {
        if (element.kind === 'attributes') {
          if (element.staves !== undefined) declaredStaves = Math.max(declaredStaves, element.staves);
          for (const clef of element.clefs) {
            declaredStaves = Math.max(declaredStaves, clef.staffNumber ?? 1);
          }
        } else if (element.kind === 'note' && element.staff !== undefined) {
          declaredStaves = Math.max(declaredStaves, element.staff);
        }
      }
    }
    const staveCount = declaredStaves;
    const staffIds = Array.from({ length: staveCount }, (_, i) => `${rawPart.id}-s${i + 1}`);
    const staffIdByNumber = new Map<number, string>();
    staffIds.forEach((id, index) => staffIdByNumber.set(index + 1, id));

    const currentClef = new Map<number, Clef>();
    const currentKey = new Map<number, KeySignatureNotation>();
    const currentTime = new Map<number, TimeSignatureNotation>();
    const specifiedClef = new Set<number>();
    const specifiedKey = new Set<number>();
    const specifiedTime = new Set<number>();
    for (let staffNumber = 1; staffNumber <= staveCount; staffNumber++) {
      currentClef.set(staffNumber, defaultClef());
      currentKey.set(staffNumber, keySignatureFromFifths(0, 'major', defaultClef()));
      currentTime.set(staffNumber, defaultTime());
    }

    interface StaffStateSnapshot {
      clef: Clef;
      key: KeySignatureNotation;
      time: TimeSignatureNotation;
    }
    let initialSnapshot: StaffStateSnapshot[] | undefined;
    // `<divisions>` persiste entre compases hasta que se declara otro valor (MusicXML).
    let divisions: number | undefined;

    const normalizedMeasures: NormalizedMeasure[] = [];
    const partWarningContext = { partId: rawPart.id };

    for (let measureIndex = 0; measureIndex < rawPart.measures.length; measureIndex++) {
      const rawMeasure = rawPart.measures[measureIndex];
      const lmMeasureNumber = measureIndex + 1;
      if (rawMeasure.implicit) {
        collector.warn(
          'PICKUP_MEASURE_PRESERVED_AS_INCOMPLETE',
          `Compás ${rawMeasure.number} marcado como implícito/anacrusa; LM lo conservará como compás incompleto sin marca explícita de anacrusa`,
          { ...partWarningContext, measureNumber: lmMeasureNumber, originalMeasureNumber: rawMeasure.number }
        );
      }
      if (rawMeasure.number !== String(lmMeasureNumber)) {
        collector.warn(
          'MEASURE_NUMBER_REINDEXED',
          `Número de compás MusicXML '${rawMeasure.number}' reindexado a ${lmMeasureNumber} en LM`,
          { ...partWarningContext, measureNumber: lmMeasureNumber, originalMeasureNumber: rawMeasure.number }
        );
      }

      const voicesByStaff = new Map<number, Map<string, NormalizedNoteEvent[]>>();
      for (let staffNumber = 1; staffNumber <= staveCount; staffNumber++) {
        voicesByStaff.set(staffNumber, new Map());
      }
      const directions: NormalizedDirection[] = [];
      const barlines: NormalizedBarline[] = [];
      const attributeChanges: NormalizedMeasure['attributeChanges'] = [];

      let cursorDiv = 0;
      let hasTimedContent = false;
      interface LastNoteRef {
        staffNumber: number;
        voiceLabel: string;
        events: NormalizedNoteEvent[];
        event: NormalizedNoteEvent;
        startBeat: number;
        durationBeats: number;
      }
      let lastNote: LastNoteRef | undefined;

      const ensureDivisions = (action: string): number => {
        if (divisions === undefined) {
          throw new MusicXmlError(
            'INVALID_DIVISIONS',
            `Se requiere <divisions> antes de ${action} (parte ${rawPart.id}, compás ${rawMeasure.number})`
          );
        }
        return divisions;
      };

      for (const element of rawMeasure.elements) {
        const elementContext = `parte ${rawPart.id}, compás ${rawMeasure.number}`;
        if (element.kind === 'attributes') {
          const attrs: RawAttributesElement = element;
          if (attrs.divisions !== undefined) {
            if (hasTimedContent && attrs.divisions !== divisions) {
              throw new MusicXmlError(
                'INVALID_DIVISIONS',
                `Cambio de <divisions> a mitad de compás no soportado (${elementContext})`
              );
            }
            divisions = attrs.divisions;
          }
          if (attrs.hasTranspose) {
            collector.warn(
              'UNSUPPORTED_ATTRIBUTE',
              'Indicación <transpose> de instrumento no representada en ScoreDocument; las alturas se conservan tal como están escritas',
              { ...partWarningContext, measureNumber: lmMeasureNumber, element: 'transpose' }
            );
            collector.unsupported('transpose', 'Transposición de instrumento no representada en ScoreDocument', {
              partId: rawPart.id,
              measureNumber: lmMeasureNumber,
              originalMeasureNumber: rawMeasure.number,
            });
            lossy = true;
          }
          const midMeasure = hasTimedContent || cursorDiv !== 0;
          for (const rawKey of attrs.keys) {
            const staffTargets = rawKey.staffNumber
              ? [rawKey.staffNumber]
              : Array.from({ length: staveCount }, (_, i) => i + 1);
            for (const staffNumber of staffTargets) {
              if (staffNumber < 1 || staffNumber > staveCount) {
                throw new MusicXmlError('INVALID_MEASURE', `Pentagrama inválido en <key>: ${staffNumber} (${elementContext})`);
              }
              if (rawKey.nonTraditional || rawKey.fifths === undefined) {
                collector.warn(
                  'UNSUPPORTED_ATTRIBUTE',
                  'Armadura no tradicional (<key-step>/<key-alter>) no representada; se conserva la armadura anterior',
                  { ...partWarningContext, measureNumber: lmMeasureNumber, staffNumber, element: 'key' }
                );
                collector.unsupported('key no tradicional', 'Armadura no tradicional no representable en KeySignatureNotation', {
                  partId: rawPart.id,
                  measureNumber: lmMeasureNumber,
                  originalMeasureNumber: rawMeasure.number,
                  staffNumber,
                });
                lossy = true;
                continue;
              }
              if (!Number.isSafeInteger(rawKey.fifths) || rawKey.fifths < -7 || rawKey.fifths > 7) {
                throw new MusicXmlError(
                  'UNSUPPORTED_KEY_SIGNATURE',
                  `Armadura con fifths=${rawKey.fifths} fuera de rango (-7..7) en ${elementContext}`
                );
              }
              let mode: 'major' | 'minor' = 'major';
              if (rawKey.mode && rawKey.mode !== 'major' && rawKey.mode !== 'minor') {
                collector.warn(
                  'UNSUPPORTED_ATTRIBUTE',
                  `Modo de armadura '${rawKey.mode}' no representable; se importa como mayor con las mismas alteraciones`,
                  { ...partWarningContext, measureNumber: lmMeasureNumber, staffNumber, element: 'mode' }
                );
                lossy = true;
              } else if (rawKey.mode === 'minor') {
                mode = 'minor';
              }
              const clef = currentClef.get(staffNumber) ?? defaultClef();
              const newKey = keySignatureFromFifths(rawKey.fifths, mode, clef);
              const previousKey = currentKey.get(staffNumber) ?? newKey;
              const isChange = !keysEqual(previousKey, newKey);
              currentKey.set(staffNumber, newKey);
              specifiedKey.add(staffNumber);
              if (measureIndex === 0 && !midMeasure) {
                continue;
              }
              if (isChange) {
                if (midMeasure) {
                  collector.warn(
                    'UNSUPPORTED_MID_MEASURE_ATTRIBUTE',
                    `Cambio de armadura a mitad del compás ${lmMeasureNumber}; se aplica al inicio del compás en LM`,
                    { ...partWarningContext, measureNumber: lmMeasureNumber, staffNumber }
                  );
                }
                recordAttributeChange(attributeChanges, staffNumber, { key: newKey });
                lossy = midMeasure ? true : lossy;
              }
            }
          }
          if (attrs.time) {
            const rawTime = attrs.time;
            const staffTargets = rawTime.staffNumber
              ? [rawTime.staffNumber]
              : Array.from({ length: staveCount }, (_, i) => i + 1);
            const parsedTime = timeSignatureFromRaw(rawTime, elementContext);
            if (rawTime.symbol) {
              collector.warn(
                'UNSUPPORTED_ATTRIBUTE',
                `Símbolo de compás '${rawTime.symbol}' no representado en LM; se conserva la cifra ${parsedTime.name}`,
                { ...partWarningContext, measureNumber: lmMeasureNumber, element: 'time/@symbol' }
              );
            }
            for (const staffNumber of staffTargets) {
              if (staffNumber < 1 || staffNumber > staveCount) {
                throw new MusicXmlError('INVALID_MEASURE', `Pentagrama inválido en <time>: ${staffNumber} (${elementContext})`);
              }
              const previousTime = currentTime.get(staffNumber) ?? parsedTime;
              const isChange = !timesEqual(previousTime, parsedTime);
              currentTime.set(staffNumber, parsedTime);
              specifiedTime.add(staffNumber);
              if (measureIndex === 0 && !midMeasure) continue;
              if (isChange) {
                if (midMeasure) {
                  collector.warn(
                    'UNSUPPORTED_MID_MEASURE_ATTRIBUTE',
                    `Cambio de compás a mitad del compás ${lmMeasureNumber}; se aplica al inicio del compás en LM`,
                    { ...partWarningContext, measureNumber: lmMeasureNumber, staffNumber }
                  );
                  lossy = true;
                }
                recordAttributeChange(attributeChanges, staffNumber, { time: parsedTime });
              }
            }
          }
          for (const rawClef of attrs.clefs) {
            const staffNumber = rawClef.staffNumber ?? 1;
            if (staffNumber < 1 || staffNumber > staveCount) {
              throw new MusicXmlError('INVALID_MEASURE', `Pentagrama inválido en <clef>: ${staffNumber} (${elementContext})`);
            }
            const parsedClef = clefFromRaw(rawClef, elementContext);
            const previousClef = currentClef.get(staffNumber) ?? parsedClef;
            const isChange = !clefsEqual(previousClef, parsedClef);
            currentClef.set(staffNumber, parsedClef);
            specifiedClef.add(staffNumber);
            if (measureIndex === 0 && !midMeasure) continue;
            if (isChange) {
              if (midMeasure) {
                collector.warn(
                  'UNSUPPORTED_MID_MEASURE_ATTRIBUTE',
                  `Cambio de clave a mitad del compás ${lmMeasureNumber}; se aplica al inicio del compás en LM`,
                  { ...partWarningContext, measureNumber: lmMeasureNumber, staffNumber }
                );
                lossy = true;
              }
              recordAttributeChange(attributeChanges, staffNumber, { clef: parsedClef });
            }
          }
          if (attrs.staves !== undefined && attrs.staves !== staveCount) {
            collector.warn(
              'UNSUPPORTED_ATTRIBUTE',
              `Cambio de número de pentagramas (${staveCount} → ${attrs.staves}) a mitad de partitura no soportado`,
              { ...partWarningContext, measureNumber: lmMeasureNumber, element: 'staves' }
            );
            collector.unsupported('staves', 'Cambio dinámico del número de pentagramas no soportado', {
              partId: rawPart.id,
              measureNumber: lmMeasureNumber,
              originalMeasureNumber: rawMeasure.number,
            });
            lossy = true;
          }
        } else if (element.kind === 'backup' || element.kind === 'forward') {
          ensureDivisions(element.kind);
          hasTimedContent = true;
          if (element.kind === 'backup') {
            if (element.duration > cursorDiv) {
              throw new MusicXmlError(
                'INVALID_MEASURE',
                `<backup> excede la posición actual en ${elementContext}`
              );
            }
            cursorDiv -= element.duration;
          } else {
            cursorDiv += element.duration;
          }
          lastNote = undefined;
        } else if (element.kind === 'direction') {
          const div = divisions ?? 1;
          const offset = element.offset ?? 0;
          const positionBeat = Math.max(0, (cursorDiv + offset) / div);
          const directionResults = normalizedDirectionFromRaw(
            element,
            positionBeat,
            1,
            collector,
            { partId: rawPart.id, measureNumber: lmMeasureNumber }
          );
          directions.push(...directionResults);
        } else if (element.kind === 'barline') {
          const barline: NormalizedBarline = {
            location: element.location,
            barStyle: element.barStyle,
            repeat: element.repeat,
            ending: element.ending,
          };
          barlines.push(barline);
          if (element.repeat) {
            collector.warn(
              'UNSUPPORTED_REPEAT',
              `Barra de repetición (${element.repeat.direction}) no representada en ScoreDocument`,
              { ...partWarningContext, measureNumber: lmMeasureNumber, element: 'barline/repeat' }
            );
            collector.unsupported('repeat', 'Barras de repetición no representadas en LM', {
              partId: rawPart.id,
              measureNumber: lmMeasureNumber,
              originalMeasureNumber: rawMeasure.number,
            });
            lossy = true;
          }
          if (element.ending) {
            collector.warn(
              'UNSUPPORTED_ENDING',
              `Volta/ending ${element.ending.number} (${element.ending.type}) no representada en ScoreDocument`,
              { ...partWarningContext, measureNumber: lmMeasureNumber, element: 'barline/ending' }
            );
            collector.unsupported('ending', 'Voltas/ending no representadas en LM', {
              partId: rawPart.id,
              measureNumber: lmMeasureNumber,
              originalMeasureNumber: rawMeasure.number,
            });
            lossy = true;
          }
          if (element.hasSegnoOrCoda) {
            collector.warn(
              'UNSUPPORTED_BARLINE',
              'Marcas segno/coda en barline no representadas en ScoreDocument',
              { ...partWarningContext, measureNumber: lmMeasureNumber, element: 'barline/segno|coda' }
            );
            collector.unsupported('segno/coda', 'Marcas de navegación no representadas en LM', {
              partId: rawPart.id,
              measureNumber: lmMeasureNumber,
              originalMeasureNumber: rawMeasure.number,
            });
            lossy = true;
          }
          const isLastMeasure = measureIndex === rawPart.measures.length - 1;
          if (element.barStyle && element.barStyle !== 'regular') {
            const allowedFinal = element.barStyle === 'light-heavy' && isLastMeasure;
            if (!allowedFinal) {
              collector.warn(
                'UNSUPPORTED_BARLINE',
                `Estilo de barra '${element.barStyle}' no representado en ScoreDocument (compás ${lmMeasureNumber})`,
                { ...partWarningContext, measureNumber: lmMeasureNumber, element: 'bar-style' }
              );
              collector.unsupported('bar-style', `Estilo de barra '${element.barStyle}' no representado`, {
                partId: rawPart.id,
                measureNumber: lmMeasureNumber,
                originalMeasureNumber: rawMeasure.number,
              });
              lossy = true;
            }
          }
        } else if (element.kind === 'note') {
          const note = element;
          if (note.grace) {
            throw new MusicXmlError(
              'UNSUPPORTED_GRACE_NOTE',
              `Notas de adorno (grace) no soportadas en ${elementContext}`
            );
          }
          if (note.cue) {
            throw new MusicXmlError(
              'UNSUPPORTED_CUE_NOTE',
              `Notas cue no soportadas en ${elementContext}`
            );
          }
          const currentDiv = ensureDivisions('nota');
          if (note.duration === undefined) {
            throw new MusicXmlError('INVALID_NOTE', `Nota sin <duration> en ${elementContext}`);
          }
          const staffNumber = note.staff ?? 1;
          if (staffNumber < 1 || staffNumber > staveCount) {
            throw new MusicXmlError(
              'INVALID_NOTE',
              `Pentagrama ${staffNumber} fuera de rango en ${elementContext}`
            );
          }
          const voiceLabel = normalizeVoiceLabel(note.voice);
          const durationRaw = note.duration / currentDiv;
          if (!(durationRaw > 0)) {
            throw new MusicXmlError('INVALID_NOTE', `Duración no positiva en ${elementContext}`);
          }
          const isRest = note.content.kind === 'rest';
          const measureRest = note.content.kind === 'rest' && note.content.measureRest;
          const tuplet = note.timeModification;
          let writtenValue: NoteValue | undefined;
          let dots = note.dots;
          if (note.type !== undefined) {
            const mapped = NOTE_TYPE_MAP[note.type.trim()];
            if (!mapped) {
              throw new MusicXmlError(
                'UNSUPPORTED_NOTE_VALUE',
                `Figura MusicXML no soportada '${note.type}' en ${elementContext}`
              );
            }
            writtenValue = mapped;
          }
          const tupletFactor = tuplet ? tuplet.normalNotes / tuplet.actualNotes : 1;
          if (writtenValue === undefined) {
            const inferred = findFigureForDuration(durationRaw, tupletFactor);
            if (!inferred) {
              throw new MusicXmlError(
                'UNSUPPORTED_DURATION',
                `Duración ${durationRaw} pulsos sin figura estándar representable en ${elementContext}`
              );
            }
            writtenValue = inferred.value;
            dots = inferred.dots;
            collector.warn(
              'INFERRED_WRITTEN_VALUE',
              `Nota sin <type> en ${elementContext}; figura inferida ${writtenValue} con ${dots} puntillo(s)`,
              { ...partWarningContext, measureNumber: lmMeasureNumber, staffNumber }
            );
          }
          if (measureRest) {
            const inferred = findFigureForDuration(durationRaw, 1);
            if (!inferred) {
              throw new MusicXmlError(
                'UNSUPPORTED_DURATION',
                `Silencio de compás de ${durationRaw} pulsos no representable como figura única en ${elementContext}`
              );
            }
            if (inferred.value !== writtenValue || inferred.dots !== dots) {
              collector.warn(
                'MEASURE_REST_NORMALIZED',
                `Silencio de compás completo normalizado a ${inferred.value} con ${inferred.dots} puntillo(s) para conservar la duración`,
                { ...partWarningContext, measureNumber: lmMeasureNumber, staffNumber }
              );
            }
            writtenValue = inferred.value;
            dots = inferred.dots;
          } else {
            const expected = calculateEventDuration(
              writtenValue,
              dots,
              tuplet ? { noteCount: tuplet.actualNotes, theoreticalDivision: tuplet.normalNotes } : undefined
            );
            if (Math.abs(expected - durationRaw) > DURATION_EPS) {
              throw new MusicXmlError(
                'INVALID_NOTE',
                `Duración inconsistente en ${elementContext}: ${writtenValue}×${dots} puntillos${tuplet ? ` en tuplet ${tuplet.actualNotes}:${tuplet.normalNotes}` : ''} equivale a ${expected} pulsos pero <duration>/divisions = ${durationRaw}`
              );
            }
          }
          if (tuplet && (tuplet.actualNotes === tuplet.normalNotes)) {
            throw new MusicXmlError(
              'UNSUPPORTED_TUPLET',
              `time-modification con actual-notes igual a normal-notes en ${elementContext}`
            );
          }

          const { pitches } = parseNoteContent(note, elementContext);
          if (!isRest && pitches.length > 0) {
            const rawPitch = pitches[0];
            const accidentalAlter = alterFromAccidental(note.accidental);
            if (accidentalAlter !== undefined && accidentalAlter !== rawPitch.alter) {
              collector.warn(
                'ACCIDENTAL_MISMATCH',
                `<accidental>${note.accidental}</accidental> contradice alter=${rawPitch.alter}; se conserva la altura escrita step+alter`,
                {
                  ...partWarningContext,
                  measureNumber: lmMeasureNumber,
                  staffNumber,
                  originalMeasureNumber: rawMeasure.number,
                }
              );
            }
          }
          const articulationTypes: string[] = [];
          for (const rawArticulation of note.articulations) {
            const mapped = ARTICULATION_MAP[rawArticulation];
            if (!mapped) {
              collector.warn(
                'UNSUPPORTED_ARTICULATION',
                `Articulación MusicXML no soportada '${rawArticulation}' en ${elementContext}`,
                { ...partWarningContext, measureNumber: lmMeasureNumber, staffNumber, element: `${rawArticulation}` }
              );
              collector.unsupported(
                `articulations/${rawArticulation}`,
                `Articulación '${rawArticulation}' no representable en LM`,
                {
                  partId: rawPart.id,
                  measureNumber: lmMeasureNumber,
                  originalMeasureNumber: rawMeasure.number,
                  staffNumber,
                }
              );
              lossy = true;
            } else {
              articulationTypes.push(mapped);
            }
          }
          if (pitches.length > 0) {
            pitches[0].articulations = articulationTypes;
          }
          if (note.fermata) {
            // La fermata se mapea como articulación LM 'fermata'.
          }
          const hasMetadataLoss =
            note.hasLyric ||
            note.hasOrnaments ||
            note.hasTechnical ||
            note.hasStem ||
            note.hasNotehead ||
            note.hasPlay ||
            note.hasInstrument ||
            note.otherUnsupported.length > 0;
          if (hasMetadataLoss) {
            const elements: string[] = [];
            if (note.hasLyric) elements.push('lyric');
            if (note.hasOrnaments) elements.push('ornaments');
            if (note.hasTechnical) elements.push('technical');
            if (note.hasStem) elements.push('stem');
            if (note.hasNotehead) elements.push('notehead');
            if (note.hasPlay) elements.push('play');
            if (note.hasInstrument) elements.push('instrument');
            elements.push(...note.otherUnsupported);
            for (const elementName of elements) {
              collector.warn(
                'UNSUPPORTED_ELEMENT',
                `Elemento <${elementName}> no convertido al modelo LM (${elementContext})`,
                { ...partWarningContext, measureNumber: lmMeasureNumber, staffNumber, element: elementName }
              );
              collector.unsupported(elementName, `Elemento <${elementName}> no convertido al modelo LM`, {
                partId: rawPart.id,
                measureNumber: lmMeasureNumber,
                originalMeasureNumber: rawMeasure.number,
                staffNumber,
              });
            }
            lossy = true;
          }
          const staffVoices = voicesByStaff.get(staffNumber);
          if (!staffVoices) {
            throw new MusicXmlError('INVALID_NOTE', `Pentagrama desconocido ${staffNumber}`);
          }
          let voiceEvents = staffVoices.get(voiceLabel);
          if (!voiceEvents) {
            voiceEvents = [];
            staffVoices.set(voiceLabel, voiceEvents);
          }

          if (note.chord) {
            if (!lastNote) {
              throw new MusicXmlError('INVALID_NOTE', `Nota <chord/> sin nota anterior en ${elementContext}`);
            }
            if (lastNote.staffNumber !== staffNumber || lastNote.voiceLabel !== voiceLabel) {
              throw new MusicXmlError(
                'INVALID_NOTE',
                `Nota <chord/> con pentagrama o voz distintos de su nota base en ${elementContext}`
              );
            }
            if (isRest) {
              throw new MusicXmlError('INVALID_NOTE', `Silencio marcado como <chord/> en ${elementContext}`);
            }
            if (Math.abs(lastNote.durationBeats - durationRaw) > DURATION_EPS) {
              throw new MusicXmlError(
                'INVALID_NOTE',
                `Nota de acorde con duración distinta a su nota base en ${elementContext}`
              );
            }
            const chordPitch = pitches[0];
            if (chordPitch.fermata) chordPitch.articulations.push('fermata');
            chordPitch.articulations = [...new Set(chordPitch.articulations)];
            lastNote.event.pitches.push(chordPitch);
            if (note.beams.length > 0) lastNote.event.beams = [...note.beams];
            for (const slur of note.slurs) {
              if (!lastNote.event.slurs.some((s) => s.type === slur.type && s.number === slur.number)) {
                lastNote.event.slurs.push(slur);
              }
            }
            for (const marker of note.tuplets) {
              if (!lastNote.event.tupletMarkers.some((m) => m.type === marker.type && m.number === marker.number)) {
                lastNote.event.tupletMarkers.push(marker);
              }
            }
            continue;
          }

          const startBeat = cursorDiv / currentDiv;
          cursorDiv += note.duration;
          hasTimedContent = true;
          if (pitches.length > 0 && pitches[0].fermata) {
            pitches[0].articulations.push('fermata');
            pitches[0].articulations = [...new Set(pitches[0].articulations)];
          }
          const event: NormalizedNoteEvent = {
            kind: isRest ? 'rest' : 'note',
            startBeat,
            durationBeats: durationRaw,
            writtenValue,
            dots,
            pitches: isRest ? [] : pitches,
            tuplet: tuplet
              ? { actualNotes: tuplet.actualNotes, normalNotes: tuplet.normalNotes }
              : undefined,
            beams: [...note.beams],
            slurs: [...note.slurs],
            tupletMarkers: [...note.tuplets],
            voiceLabel,
          };
          voiceEvents.push(event);
          lastNote = {
            staffNumber,
            voiceLabel,
            events: voiceEvents,
            event,
            startBeat,
            durationBeats: durationRaw,
          };
        }
      }

      // Snapshot inicial tras el primer compás.
      if (measureIndex === 0) {
        initialSnapshot = [];
        for (let staffNumber = 1; staffNumber <= staveCount; staffNumber++) {
          if (!specifiedClef.has(staffNumber) || !specifiedKey.has(staffNumber) || !specifiedTime.has(staffNumber)) {
            collector.warn(
              'DEFAULT_ATTRIBUTES_APPLIED',
              `Parte ${rawPart.id}, pentagrama ${staffNumber}: faltan atributos iniciales; se aplican valores por defecto (Sol/Do mayor/4/4)`,
              { partId: rawPart.id, staffNumber, measureNumber: 1 }
            );
          }
          const clef = currentClef.get(staffNumber) ?? defaultClef();
          initialSnapshot.push({
            clef,
            key: currentKey.get(staffNumber) ?? keySignatureFromFifths(0, 'major', clef),
            time: currentTime.get(staffNumber) ?? defaultTime(),
          });
        }
      }

      const normalizedStaves: NormalizedStaffMeasure[] = [];
      for (let staffNumber = 1; staffNumber <= staveCount; staffNumber++) {
        const staffVoices = voicesByStaff.get(staffNumber) ?? new Map<string, NormalizedNoteEvent[]>();
        const voiceLabels = [...staffVoices.keys()].sort((a, b) => {
          const na = Number(a);
          const nb = Number(b);
          if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
          return a.localeCompare(b);
        });
        const normalizedVoices: NormalizedVoiceMeasure[] = [];
        for (const label of voiceLabels) {
          const events = staffVoices.get(label) ?? [];
          events.sort((a, b) => a.startBeat - b.startBeat);
          // Detectar solapes en la misma voz.
          let previousEnd = 0;
          for (const event of events) {
            if (event.startBeat < previousEnd - DURATION_EPS) {
              throw new MusicXmlError(
                'INVALID_MEASURE',
                `Solape de eventos en voz ${label} del pentagrama ${staffNumber}, compás ${rawMeasure.number}, parte ${rawPart.id}`
              );
            }
            previousEnd = event.startBeat + event.durationBeats;
          }
          const groups = ensureTupletGroups(
            events,
            `parte ${rawPart.id}, compás ${rawMeasure.number}, pentagrama ${staffNumber}, voz ${label}`,
            collector,
            { partId: rawPart.id, measureNumber: lmMeasureNumber, staffNumber }
          );
          normalizedVoices.push({
            xmlVoice: label,
            events,
            tupletGroups: groups,
          });
        }
        normalizedStaves.push({ staffNumber, voices: normalizedVoices });
      }

      normalizedMeasures.push({
        index: measureIndex,
        number: lmMeasureNumber,
        originalNumber: rawMeasure.number,
        implicit: rawMeasure.implicit,
        staves: normalizedStaves,
        attributeChanges,
        directions,
        barlines,
      });
    }

    if (!initialSnapshot) {
      throw new MusicXmlError('INVALID_MEASURE', `La parte ${rawPart.id} no tiene compases`);
    }
    const staves: NormalizedPartStaff[] = [];
    for (let staffNumber = 1; staffNumber <= staveCount; staffNumber++) {
      const snapshot = initialSnapshot[staffNumber - 1];
      staves.push({
        staffNumber,
        id: staffIdByNumber.get(staffNumber) ?? `${rawPart.id}-s${staffNumber}`,
        name: staveCount === 1 ? declared.name : `${declared.name} · Pentagrama ${staffNumber}`,
        clef: snapshot.clef,
        keySignature: snapshot.key,
        timeSignature: snapshot.time,
      });
    }

    normalizedParts.push({
      id: rawPart.id,
      name: declared.name,
      abbreviation: declared.abbreviation,
      instruments: declared.instruments.map((instrument) => ({
        id: instrument.id,
        name: instrument.name,
      })),
      staves,
      measures: normalizedMeasures,
    });
  }

  const metadataParts = normalizedParts.map((part) => ({
    id: part.id,
    name: part.name,
    abbreviation: part.abbreviation,
    staffIds: part.staves.map((staff) => staff.id),
    instruments: [...part.instruments],
  }));
  const firstPart = normalizedParts[0];
  const metadata = {
    title: score.workTitle ?? score.movementTitle,
    composer: score.composer,
    sourceVersion: score.version,
    parts: metadataParts,
    originalMeasureNumbers: firstPart
      ? firstPart.measures.map((measure) => measure.originalNumber)
      : undefined,
  };

  return {
    metadata,
    parts: normalizedParts,
    warnings: collector.warnings,
    unsupportedFeatures: collector.unsupportedFeatures,
    hasUnsupportedLoss: lossy || collector.unsupportedFeatures.length > 0,
  };
}

export type { RawTupletMarker, MusicXmlWarningCode };

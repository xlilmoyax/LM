/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Parser MusicXML (score-partwise) → AST raw tipado — ETAPA 4.5.
 *
 * Usa DOMParser nativo (navegador/jsdom). No resuelve entidades externas
 * porque la capa de seguridad elimina el DOCTYPE antes de parsear.
 */

import { MusicXmlError } from './errors';
import { assertDomWithinLimits, sanitizeXmlInput } from './security';
import type {
  ImportMusicXmlOptions,
  RawAttributesElement,
  RawBarlineElement,
  RawBeamValue,
  RawClefChange,
  RawDirectionElement,
  RawDirectionType,
  RawKeyChange,
  RawMeasureElement,
  RawMusicXmlMeasure,
  RawMusicXmlPart,
  RawMusicXmlScore,
  RawNoteElement,
  RawNoteContent,
  RawPartGroup,
  RawScoreInstrument,
  RawScorePart,
  RawSlurMarker,
  RawTimeChange,
  RawTimeModification,
  RawTupletMarker,
  RawMusicXmlUnsupported,
} from './types';

export interface ParsedMusicXml {
  score: RawMusicXmlScore;
  sourceFormat: 'musicxml' | 'xml';
}

function localName(element: Element): string {
  return element.localName || element.nodeName;
}

function childElements(element: Element, name?: string): Element[] {
  const result: Element[] = [];
  const children = element.children;
  for (let index = 0; index < children.length; index++) {
    const child = children[index];
    if (name === undefined || localName(child) === name) result.push(child);
  }
  return result;
}

function firstChild(element: Element, name: string): Element | undefined {
  const children = element.children;
  for (let index = 0; index < children.length; index++) {
    const child = children[index];
    if (localName(child) === name) return child;
  }
  return undefined;
}

function childText(element: Element, name: string): string | undefined {
  const child = firstChild(element, name);
  return child ? (child.textContent ?? '').trim() : undefined;
}

function requireInt(value: string | undefined, name: string, context: string): number {
  if (value === undefined || value === '') {
    throw new MusicXmlError('INVALID_NOTE', `Falta el valor de ${name} en ${context}`);
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) {
    throw new MusicXmlError('INVALID_NOTE', `${name} inválido en ${context}: ${value}`);
  }
  return parsed;
}

function optionalInt(value: string | undefined, name: string, context: string): number | undefined {
  if (value === undefined || value === '') return undefined;
  return requireInt(value, name, context);
}

function requireNumber(value: string | undefined, name: string, context: string): number {
  if (value === undefined || value === '') {
    throw new MusicXmlError('INVALID_NOTE', `Falta el valor de ${name} en ${context}`);
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new MusicXmlError('INVALID_NOTE', `${name} inválido en ${context}: ${value}`);
  }
  return parsed;
}

function parseAttributes(
  element: Element,
  unsupported: RawMusicXmlUnsupported[],
  context: { partId: string; measureNumber: string }
): RawAttributesElement {
  const result: RawAttributesElement = {
    kind: 'attributes',
    keys: [],
    clefs: [],
    hasTranspose: false,
  };
  const divisionsText = childText(element, 'divisions');
  if (divisionsText !== undefined) {
    const divisions = requireInt(divisionsText, 'divisions', context.partId);
    if (divisions <= 0) {
      throw new MusicXmlError(
        'INVALID_DIVISIONS',
        `divisions debe ser positivo (parte ${context.partId}, compás ${context.measureNumber})`
      );
    }
    result.divisions = divisions;
  }
  const stavesText = childText(element, 'staves');
  if (stavesText !== undefined) {
    const staves = requireInt(stavesText, 'staves', context.partId);
    if (staves < 1) {
      throw new MusicXmlError('INVALID_MEASURE', 'El número de pentagramas debe ser positivo');
    }
    result.staves = staves;
  }
  for (const keyEl of childElements(element, 'key')) {
    const fifthsText = childText(keyEl, 'fifths');
    const nonTraditional =
      firstChild(keyEl, 'key-step') !== undefined ||
      firstChild(keyEl, 'key-alter') !== undefined ||
      fifthsText === undefined;
    const key: RawKeyChange = {
      fifths: fifthsText === undefined ? undefined : requireInt(fifthsText, 'fifths', 'key'),
      mode: childText(keyEl, 'mode'),
      staffNumber: optionalInt(keyEl.getAttribute('number') ?? undefined, 'key number', 'key'),
      nonTraditional,
    };
    result.keys.push(key);
  }
  const timeEl = firstChild(element, 'time');
  if (timeEl) {
    const beats = childText(timeEl, 'beats');
    const beatTypeText = childText(timeEl, 'beat-type');
    const senzaMisura = firstChild(timeEl, 'senza-misura') !== undefined || beats === undefined;
    const time: RawTimeChange = {
      beats: beats ?? '',
      beatType:
        beatTypeText === undefined ? 0 : requireInt(beatTypeText, 'beat-type', 'time'),
      staffNumber: optionalInt(timeEl.getAttribute('number') ?? undefined, 'time number', 'time'),
      symbol: timeEl.getAttribute('symbol') ?? undefined,
      senzaMisura,
    };
    result.time = time;
  }
  for (const clefEl of childElements(element, 'clef')) {
    const sign = childText(clefEl, 'sign');
    if (!sign) {
      throw new MusicXmlError('UNSUPPORTED_CLEF', 'Clave MusicXML sin <sign>');
    }
    const clef: RawClefChange = {
      sign,
      line: optionalInt(childText(clefEl, 'line'), 'clef line', 'clef'),
      staffNumber: optionalInt(clefEl.getAttribute('number') ?? undefined, 'clef number', 'clef'),
      octaveChange: optionalInt(childText(clefEl, 'clef-octave-change'), 'clef-octave-change', 'clef'),
    };
    result.clefs.push(clef);
  }
  if (firstChild(element, 'transpose')) {
    result.hasTranspose = true;
  }
  for (const child of childElements(element)) {
    const name = localName(child);
    if (['divisions', 'key', 'time', 'staves', 'clef', 'transpose'].includes(name)) continue;
    unsupported.push({
      element: `attributes/${name}`,
      context: 'attributes',
      partId: context.partId,
      originalMeasureNumber: context.measureNumber,
    });
  }
  return result;
}

function parseNote(
  element: Element,
  unsupported: RawMusicXmlUnsupported[],
  context: { partId: string; measureNumber: string }
): RawNoteElement {
  const note: RawNoteElement = {
    kind: 'note',
    content: { kind: 'rest', measureRest: false },
    grace: firstChild(element, 'grace') !== undefined,
    cue: firstChild(element, 'cue') !== undefined,
    chord: firstChild(element, 'chord') !== undefined,
    dots: 0,
    chordTieStarts: false,
    chordTieStops: false,
    tiedStarts: false,
    tiedStops: false,
    beams: [],
    slurs: [],
    tuplets: [],
    articulations: [],
    fermata: false,
    hasLyric: false,
    hasOrnaments: false,
    hasTechnical: false,
    hasStem: false,
    hasNotehead: false,
    hasPlay: false,
    hasInstrument: false,
    otherUnsupported: [],
  };

  const pitchEl = firstChild(element, 'pitch');
  const restEl = firstChild(element, 'rest');
  const unpitchedEl = firstChild(element, 'unpitched');
  if (pitchEl) {
    const step = childText(pitchEl, 'step');
    const octaveText = childText(pitchEl, 'octave');
    if (!step || octaveText === undefined) {
      throw new MusicXmlError('INVALID_NOTE', 'Nota MusicXML con pitch incompleto');
    }
    const alterText = childText(pitchEl, 'alter');
    const content: RawNoteContent = {
      kind: 'pitch',
      pitch: {
        step,
        alter: alterText === undefined ? undefined : requireNumber(alterText, 'alter', 'pitch'),
        octave: requireInt(octaveText, 'octave', 'pitch'),
      },
    };
    note.content = content;
  } else if (restEl) {
    note.content = { kind: 'rest', measureRest: restEl.getAttribute('measure') === 'yes' };
  } else if (unpitchedEl) {
    note.content = { kind: 'unpitched' };
  } else if (!note.grace) {
    throw new MusicXmlError('INVALID_NOTE', 'Nota MusicXML sin pitch, rest ni unpitched');
  }

  const durationText = childText(element, 'duration');
  if (durationText !== undefined) {
    const duration = requireInt(durationText, 'duration', 'note');
    if (duration < 0) {
      throw new MusicXmlError('INVALID_NOTE', `Duración negativa en nota MusicXML: ${duration}`);
    }
    note.duration = duration;
  }
  note.voice = childText(element, 'voice');
  note.type = childText(element, 'type');
  note.accidental = childText(element, 'accidental');
  note.staff = optionalInt(childText(element, 'staff'), 'staff', 'note');
  note.dots = childElements(element, 'dot').length;

  const timeModEl = firstChild(element, 'time-modification');
  if (timeModEl) {
    const actualText = childText(timeModEl, 'actual-notes');
    const normalText = childText(timeModEl, 'normal-notes');
    if (actualText === undefined || normalText === undefined) {
      throw new MusicXmlError('UNSUPPORTED_TUPLET', 'time-modification incompleto');
    }
    const modification: RawTimeModification = {
      actualNotes: requireInt(actualText, 'actual-notes', 'time-modification'),
      normalNotes: requireInt(normalText, 'normal-notes', 'time-modification'),
    };
    if (modification.actualNotes < 1 || modification.normalNotes < 1) {
      throw new MusicXmlError('UNSUPPORTED_TUPLET', 'time-modification debe ser positivo');
    }
    note.timeModification = modification;
  }

  for (const tieEl of childElements(element, 'tie')) {
    const type = tieEl.getAttribute('type');
    if (type === 'start') note.chordTieStarts = true;
    else if (type === 'stop') note.chordTieStops = true;
  }
  for (const beamEl of childElements(element, 'beam')) {
    const number = Number(beamEl.getAttribute('number') ?? '1');
    const value = (beamEl.textContent ?? '').trim();
    const beam: RawBeamValue = {
      number: Number.isSafeInteger(number) && number > 0 ? number : 1,
      value,
    };
    note.beams.push(beam);
  }

  const notationsEls = childElements(element, 'notations');
  for (const notations of notationsEls) {
    for (const child of childElements(notations)) {
      const name = localName(child);
      if (name === 'tied') {
        const type = child.getAttribute('type');
        if (type === 'start') note.tiedStarts = true;
        else if (type === 'stop') note.tiedStops = true;
      } else if (name === 'slur') {
        const type = child.getAttribute('type');
        if (type === 'start' || type === 'stop') {
          const marker: RawSlurMarker = {
            type,
            number: child.getAttribute('number') ?? undefined,
            placement: child.getAttribute('placement') ?? undefined,
          };
          note.slurs.push(marker);
        }
      } else if (name === 'tuplet') {
        const type = child.getAttribute('type');
        if (type === 'start' || type === 'stop') {
          const marker: RawTupletMarker = {
            type,
            number: child.getAttribute('number') ?? undefined,
            bracket: child.getAttribute('bracket') === 'yes',
            showNumber: child.getAttribute('show-number') ?? undefined,
          };
          note.tuplets.push(marker);
        }
      } else if (name === 'articulations') {
        for (const articulationEl of childElements(child)) {
          note.articulations.push(localName(articulationEl));
        }
      } else if (name === 'fermata') {
        note.fermata = true;
      } else if (name === 'ornaments') {
        note.hasOrnaments = true;
      } else if (name === 'technical') {
        note.hasTechnical = true;
      } else if (
        name === 'arpeggiate' ||
        name === 'non-arpeggiate' ||
        name === 'glissando' ||
        name === 'slide' ||
        name === 'dynamics'
      ) {
        note.otherUnsupported.push(`notations/${name}`);
      } else {
        note.otherUnsupported.push(`notations/${name}`);
      }
    }
  }

  for (const child of childElements(element)) {
    const name = localName(child);
    if (
      [
        'pitch', 'rest', 'unpitched', 'duration', 'voice', 'type', 'dot',
        'accidental', 'time-modification', 'staff', 'tie', 'beam', 'notations',
        'chord', 'grace', 'cue',
      ].includes(name)
    ) {
      continue;
    }
    if (name === 'lyric') note.hasLyric = true;
    else if (name === 'stem') note.hasStem = true;
    else if (name === 'notehead') note.hasNotehead = true;
    else if (name === 'play') note.hasPlay = true;
    else if (name === 'instrument') note.hasInstrument = true;
    else if (name === 'footnote' || name === 'level' || name === 'notehead-text') {
      note.otherUnsupported.push(`note/${name}`);
    } else {
      note.otherUnsupported.push(`note/${name}`);
      unsupported.push({
        element: `note/${name}`,
        context: 'note',
        partId: context.partId,
        originalMeasureNumber: context.measureNumber,
      });
    }
  }
  return note;
}

function parseDirection(
  element: Element,
  unsupported: RawMusicXmlUnsupported[],
  context: { partId: string; measureNumber: string }
): RawDirectionElement {
  const direction: RawDirectionElement = {
    kind: 'direction',
    placement: element.getAttribute('placement') ?? undefined,
    staff: optionalInt(childText(element, 'staff'), 'staff', 'direction'),
    offset: optionalInt(childText(element, 'offset'), 'offset', 'direction'),
    voice: childText(element, 'voice'),
    types: [],
    hasUnsupportedSound: false,
  };
  for (const typeEl of childElements(element, 'direction-type')) {
    for (const child of childElements(typeEl)) {
      const name = localName(child);
      if (name === 'dynamics') {
        const values: string[] = [];
        let otherText: string | undefined;
        for (const dynChild of childElements(child)) {
          const dynName = localName(dynChild);
          if (dynName === 'other-dynamics') {
            otherText = (dynChild.textContent ?? '').trim();
          } else {
            values.push(dynName);
          }
        }
        const type: RawDirectionType = { kind: 'dynamics', values, otherText };
        direction.types.push(type);
      } else if (name === 'metronome') {
        const beatUnit = childText(child, 'beat-unit');
        const perMinuteText = childText(child, 'per-minute');
        if (!beatUnit || perMinuteText === undefined) {
          const other: RawDirectionType = { kind: 'other', name: 'metronome-incompleto' };
          direction.types.push(other);
          unsupported.push({
            element: 'direction-type/metronome',
            context: 'direction',
            partId: context.partId,
            originalMeasureNumber: context.measureNumber,
          });
        } else {
          const type: RawDirectionType = {
            kind: 'metronome',
            beatUnit,
            beatUnitDots: childElements(child, 'beat-unit-dot').length,
            perMinute: requireNumber(perMinuteText, 'per-minute', 'metronome'),
            parentheses: child.getAttribute('parentheses') === 'yes',
          };
          direction.types.push(type);
        }
      } else if (name === 'words') {
        const type: RawDirectionType = {
          kind: 'words',
          text: (child.textContent ?? '').trim(),
        };
        direction.types.push(type);
      } else {
        const type: RawDirectionType = {
          kind: 'other',
          name,
          text: (child.textContent ?? '').trim() || undefined,
        };
        direction.types.push(type);
      }
    }
  }
  for (const soundEl of childElements(element, 'sound')) {
    const tempoText = soundEl.getAttribute('tempo');
    if (tempoText !== null && tempoText.trim() !== '') {
      direction.soundTempo = requireNumber(tempoText, 'sound tempo', 'sound');
    }
    for (const attr of Array.from(soundEl.attributes)) {
      if (attr.name === 'tempo') continue;
      direction.hasUnsupportedSound = true;
    }
  }
  for (const child of childElements(element)) {
    const name = localName(child);
    if (['direction-type', 'staff', 'offset', 'voice', 'sound'].includes(name)) continue;
    unsupported.push({
      element: `direction/${name}`,
      context: 'direction',
      partId: context.partId,
      originalMeasureNumber: context.measureNumber,
    });
  }
  return direction;
}

function parseBarline(
  element: Element,
  unsupported: RawMusicXmlUnsupported[],
  context: { partId: string; measureNumber: string }
): RawBarlineElement {
  const barline: RawBarlineElement = {
    kind: 'barline',
    location: element.getAttribute('location') ?? 'right',
    barStyle: childText(element, 'bar-style'),
    hasSegnoOrCoda: false,
  };
  const repeatEl = firstChild(element, 'repeat');
  if (repeatEl) {
    const timesText = repeatEl.getAttribute('times');
    barline.repeat = {
      direction: repeatEl.getAttribute('direction') ?? '',
      times: timesText ? Number(timesText) : undefined,
    };
  }
  const endingEl = firstChild(element, 'ending');
  if (endingEl) {
    barline.ending = {
      number: endingEl.getAttribute('number') ?? '',
      type: endingEl.getAttribute('type') ?? '',
    };
  }
  if (firstChild(element, 'segno') || firstChild(element, 'coda')) {
    barline.hasSegnoOrCoda = true;
  }
  for (const child of childElements(element)) {
    const name = localName(child);
    if (['bar-style', 'repeat', 'ending', 'segno', 'coda'].includes(name)) continue;
    if (name === 'fermata') {
      // La fermata de barline no tiene representación LM.
    }
    unsupported.push({
      element: `barline/${name}`,
      context: 'barline',
      partId: context.partId,
      originalMeasureNumber: context.measureNumber,
    });
  }
  return barline;
}

function parseMeasure(
  element: Element,
  index: number,
  context: { partId: string; unsupported: RawMusicXmlUnsupported[] }
): RawMusicXmlMeasure {
  const originalNumber = element.getAttribute('number') ?? String(index + 1);
  const measure: RawMusicXmlMeasure = {
    number: originalNumber,
    implicit: element.getAttribute('implicit') === 'yes',
    elements: [],
  };
  const measureContext = { partId: context.partId, measureNumber: originalNumber };
  for (const child of childElements(element)) {
    const name = localName(child);
    try {
      if (name === 'attributes') {
        measure.elements.push(parseAttributes(child, context.unsupported, measureContext));
      } else if (name === 'note') {
        measure.elements.push(parseNote(child, context.unsupported, measureContext));
      } else if (name === 'backup' || name === 'forward') {
        const duration = requireInt(childText(child, 'duration'), 'duration', name);
        if (duration < 0) {
          throw new MusicXmlError('INVALID_MEASURE', `Duración negativa en <${name}>`);
        }
        const parsed: RawMeasureElement = {
          kind: name,
          duration,
        };
        measure.elements.push(parsed);
      } else if (name === 'direction') {
        measure.elements.push(parseDirection(child, context.unsupported, measureContext));
      } else if (name === 'barline') {
        measure.elements.push(parseBarline(child, context.unsupported, measureContext));
      } else if (name === 'sound') {
        const tempoText = child.getAttribute('tempo');
        if (tempoText !== null) {
          const soundDuration = childElements(child).length;
          if (soundDuration === 0) {
            measure.elements.push({
              kind: 'direction',
              types: [],
              soundTempo: requireNumber(tempoText, 'sound tempo', 'sound'),
              hasUnsupportedSound: false,
            });
          }
        }
        context.unsupported.push({
          element: `measure/sound`,
          context: 'measure',
          partId: context.partId,
          originalMeasureNumber: originalNumber,
        });
      } else {
        context.unsupported.push({
          element: `measure/${name}`,
          context: 'measure',
          partId: context.partId,
          originalMeasureNumber: originalNumber,
        });
      }
    } catch (error) {
      if (error instanceof MusicXmlError) throw error;
      throw new MusicXmlError(
        'INVALID_MEASURE',
        `No se pudo procesar <${name}> en la parte ${context.partId}, compás ${originalNumber}: ${String(error)}`
      );
    }
  }
  return measure;
}

function parsePartList(root: Element, unsupported: RawMusicXmlUnsupported[]): RawMusicXmlScore['partList'] {
  const partListEl = firstChild(root, 'part-list');
  if (!partListEl) {
    throw new MusicXmlError('MISSING_PART_LIST', 'El documento MusicXML no contiene <part-list>');
  }
  const parts: RawScorePart[] = [];
  const groups: RawPartGroup[] = [];
  for (const child of childElements(partListEl)) {
    const name = localName(child);
    if (name === 'score-part') {
      const id = child.getAttribute('id');
      if (!id) {
        throw new MusicXmlError('MISSING_PART', 'Un <score-part> no declara atributo id');
      }
      const part: RawScorePart = {
        id,
        name: childText(child, 'part-name') ?? id,
        abbreviation: childText(child, 'part-abbreviation'),
        instruments: [],
      };
      for (const instrumentEl of childElements(child, 'score-instrument')) {
        const instrumentId = instrumentEl.getAttribute('id');
        const instrumentName = childText(instrumentEl, 'instrument-name');
        if (instrumentId && instrumentName) {
          const instrument: RawScoreInstrument = { id: instrumentId, name: instrumentName };
          part.instruments.push(instrument);
        }
      }
      for (const childEl of childElements(child)) {
        const childName = localName(childEl);
        if (
          childName === 'part-name' ||
          childName === 'part-abbreviation' ||
          childName === 'score-instrument'
        ) {
          continue;
        }
        if (childName === 'midi-instrument' || childName === 'part-name-display' || childName === 'part-abbreviation-display') {
          unsupported.push({
            element: `part-list/score-part/${childName}`,
            context: 'part-list',
            partId: id,
          });
        } else {
          unsupported.push({
            element: `part-list/score-part/${childName}`,
            context: 'part-list',
            partId: id,
          });
        }
      }
      parts.push(part);
    } else if (name === 'part-group') {
      const group: RawPartGroup = {
        type: child.getAttribute('type') ?? '',
        number: child.getAttribute('number') ?? undefined,
        symbol: childText(child, 'group-symbol'),
        barline: childText(child, 'group-barline'),
      };
      groups.push(group);
    } else {
      unsupported.push({
        element: `part-list/${name}`,
        context: 'part-list',
      });
    }
  }
  if (parts.length === 0) {
    throw new MusicXmlError('MISSING_PART', 'El documento MusicXML no declara ninguna parte');
  }
  return { parts, groups };
}

/**
 * Parsea MusicXML (.musicxml/.xml) de forma segura. Lanza MusicXmlError
 * controlado ante entradas malformadas, peligrosas o no soportadas.
 */
export function parseMusicXml(
  input: string,
  options?: ImportMusicXmlOptions
): ParsedMusicXml {
  const sanitized = sanitizeXmlInput(input, {
    fileName: options?.fileName,
    limits: options?.limits,
  });

  if (typeof DOMParser === 'undefined') {
    throw new MusicXmlError(
      'XML_MALFORMED',
      'Este entorno no dispone de DOMParser para analizar XML'
    );
  }
  let doc: Document;
  try {
    const parser = new DOMParser();
    doc = parser.parseFromString(sanitized.xml, 'application/xml');
  } catch (error) {
    throw new MusicXmlError(
      'XML_MALFORMED',
      `XML malformado: ${error instanceof Error ? error.message : String(error)}`
    );
  }
  const parserErrors = doc.getElementsByTagName('parsererror');
  const root = doc.documentElement;
  if (
    parserErrors.length > 0 ||
    !root ||
    localName(root).toLowerCase() === 'parsererror'
  ) {
    const detail = parserErrors[0]?.textContent?.trim() || 'estructura XML inválida';
    throw new MusicXmlError('XML_MALFORMED', `XML malformado: ${detail}`);
  }
  assertDomWithinLimits(doc, sanitized.limits);
  if (root.namespaceURI && root.namespaceURI.includes('parsererror')) {
    throw new MusicXmlError('XML_MALFORMED', 'XML malformado');
  }

  const rootName = localName(root);
  if (rootName === 'score-timewise') {
    throw new MusicXmlError(
      'UNSUPPORTED_SCORETIMEWISE',
      'MusicXML score-timewise no está soportado; convierta la partitura a score-partwise'
    );
  }
  if (rootName !== 'score-partwise') {
    throw new MusicXmlError(
      'INVALID_ROOT',
      `Raíz MusicXML no soportada: <${rootName}> (se esperaba <score-partwise>)`
    );
  }

  const unsupported: RawMusicXmlUnsupported[] = [];
  const partList = parsePartList(root, unsupported);
  const knownPartIds = new Set(partList.parts.map((part) => part.id));

  const score: RawMusicXmlScore = {
    version: root.getAttribute('version') ?? undefined,
    workTitle: childText(firstChild(root, 'work') ?? root, 'work-title'),
    movementTitle: childText(root, 'movement-title'),
    composer: undefined,
    partList,
    parts: [],
    unsupported,
  };
  if (!score.workTitle) {
    const work = firstChild(root, 'work');
    score.workTitle = work ? childText(work, 'work-title') : undefined;
  }
  const identification = firstChild(root, 'identification');
  if (identification) {
    const creators = childElements(identification, 'creator');
    const composerCreators = creators.filter((c) => c.getAttribute('type') === 'composer');
    if (composerCreators.length > 0) {
      score.composer = (composerCreators[0].textContent ?? '').trim() || undefined;
    }
    for (const creator of creators) {
      if (creator.getAttribute('type') !== 'composer') {
        unsupported.push({ element: 'identification/creator', context: 'identification' });
      }
    }
    for (const child of childElements(identification)) {
      const name = localName(child);
      if (name === 'creator' || name === 'encoding') continue;
      unsupported.push({ element: `identification/${name}`, context: 'identification' });
    }
  }

  for (const child of childElements(root)) {
    const name = localName(child);
    if (
      ['work', 'movement-number', 'movement-title', 'identification', 'part-list', 'part', 'defaults', 'credit'].includes(name)
    ) {
      if (name === 'defaults' || name === 'credit') {
        unsupported.push({ element: name, context: 'score-partwise' });
      }
      continue;
    }
    unsupported.push({ element: name, context: 'score-partwise' });
  }

  const limit = sanitized.limits;
  for (const partEl of childElements(root, 'part')) {
    const partId = partEl.getAttribute('id');
    if (!partId) {
      throw new MusicXmlError('MISSING_PART', 'Una parte MusicXML no declara atributo id');
    }
    if (!knownPartIds.has(partId)) {
      throw new MusicXmlError(
        'MISSING_PART',
        `La parte '${partId}' no está declarada en <part-list>`
      );
    }
    const measureEls = childElements(partEl, 'measure');
    if (measureEls.length === 0) {
      throw new MusicXmlError(
        'INVALID_MEASURE',
        `La parte '${partId}' no contiene compases`
      );
    }
    if (measureEls.length > limit.maxMeasuresPerPart) {
      throw new MusicXmlError(
        'MEASURE_LIMIT_EXCEEDED',
        `La parte '${partId}' supera el límite de ${limit.maxMeasuresPerPart} compases`
      );
    }
    const rawPart: RawMusicXmlPart = {
      id: partId,
      measures: measureEls.map((el, index) =>
        parseMeasure(el, index, { partId, unsupported })
      ),
    };
    score.parts.push(rawPart);
  }

  const partIds = new Set(score.parts.map((part) => part.id));
  for (const declared of partList.parts) {
    if (!partIds.has(declared.id)) {
      throw new MusicXmlError(
        'MISSING_PART',
        `La parte declarada '${declared.id}' no aparece en el cuerpo del documento`
      );
    }
  }

  return { score, sourceFormat: sanitized.sourceFormat };
}

/** Cuenta notas del raw para aplicar el límite de complejidad. */
export function countRawNotes(score: RawMusicXmlScore): number {
  let total = 0;
  for (const part of score.parts) {
    for (const measure of part.measures) {
      for (const element of measure.elements) {
        if (element.kind === 'note') total++;
      }
    }
  }
  return total;
}

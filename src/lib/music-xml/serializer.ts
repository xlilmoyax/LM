/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Serializador XML MusicXML (score-partwise) — ETAPA 4.5.
 *
 * Recibe un modelo de exportación puro (sin lógica musical) y produce XML
 * bien formado con escapado estricto. No usa librerías externas.
 */

import type { NoteValue } from '../music-notation';
import { MUSICXML_ENGINE_VERSION } from './types';

export interface XmlExportPitch {
  step: string;
  alter: number;
  octave: number;
  accidental?: string;
  tieStart: boolean;
  tieStop: boolean;
}

export interface XmlExportSlurMarker {
  type: 'start' | 'stop';
  number: string;
  placement?: 'above' | 'below';
}

export interface XmlExportTupletMarker {
  type: 'start' | 'stop';
  number: string;
}

export interface XmlExportBeam {
  number: number;
  value: string;
}

export interface XmlExportDynamicDirection {
  kind: 'dynamic';
  value: string;
  placement: 'above' | 'below';
  staff?: number;
}

export interface XmlExportTempoDirection {
  kind: 'tempo';
  unit: NoteValue;
  perMinute: number;
  words?: string;
  placement: 'above' | 'below';
  staff?: number;
}

export type XmlExportDirection = XmlExportDynamicDirection | XmlExportTempoDirection;

export interface XmlExportNote {
  kind: 'note';
  /** true para notas adicionales de un acorde (<chord/>). */
  chord: boolean;
  durationDiv: number;
  voice: string;
  type: NoteValue;
  dots: number;
  staff?: number;
  /** Ausente en silencios. */
  pitches: XmlExportPitch[];
  timeModification?: { actualNotes: number; normalNotes: number };
  beams: XmlExportBeam[];
  slurs: XmlExportSlurMarker[];
  tuplets: XmlExportTupletMarker[];
  articulations: string[];
  fermata: boolean;
  directions: XmlExportDirection[];
}

export interface XmlExportBackup {
  kind: 'backup';
  durationDiv: number;
}

export interface XmlExportForward {
  kind: 'forward';
  durationDiv: number;
}

export type XmlExportMeasureChild = XmlExportNote | XmlExportBackup | XmlExportForward;

export interface XmlExportAttributes {
  divisions?: number;
  staves?: number;
  keys: Array<{ fifths: number; mode: 'major' | 'minor'; number?: number }>;
  times: Array<{ beats: number; beatType: number; number?: number }>;
  clefs: Array<{ sign: string; line: number; number?: number }>;
}

export interface XmlExportMeasure {
  number: string;
  attributes?: XmlExportAttributes;
  children: XmlExportMeasureChild[];
  barline?: { location: string; barStyle: string };
}

export interface XmlExportPart {
  id: string;
  name: string;
  abbreviation?: string;
  instruments: Array<{ id: string; name: string }>;
  measures: XmlExportMeasure[];
}

export interface XmlExportModel {
  version: string;
  title?: string;
  composer?: string;
  encodingDate?: string;
  software?: string;
  parts: XmlExportPart[];
}

export function escapeXmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function escapeXmlAttribute(value: string): string {
  return escapeXmlText(value)
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function numberAttr(name: string, value: number | undefined): string {
  return value === undefined ? '' : ` ${name}="${value}"`;
}

function serializeAttributes(attributes: XmlExportAttributes, indent: string): string[] {
  const lines: string[] = [];
  lines.push(`${indent}<attributes>`);
  const inner = `${indent}  `;
  if (attributes.divisions !== undefined) {
    lines.push(`${inner}<divisions>${attributes.divisions}</divisions>`);
  }
  for (const key of attributes.keys) {
    lines.push(
      `${inner}<key${numberAttr('number', key.number)}><fifths>${key.fifths}</fifths><mode>${key.mode}</mode></key>`
    );
  }
  for (const time of attributes.times) {
    lines.push(
      `${inner}<time${numberAttr('number', time.number)}><beats>${time.beats}</beats><beat-type>${time.beatType}</beat-type></time>`
    );
  }
  if (attributes.staves !== undefined) {
    lines.push(`${inner}<staves>${attributes.staves}</staves>`);
  }
  for (const clef of attributes.clefs) {
    lines.push(
      `${inner}<clef${numberAttr('number', clef.number)}><sign>${escapeXmlText(clef.sign)}</sign><line>${clef.line}</line></clef>`
    );
  }
  lines.push(`${indent}</attributes>`);
  return lines;
}

function serializeDirection(direction: XmlExportDirection, indent: string): string[] {
  const lines: string[] = [];
  const staffTag = direction.staff !== undefined ? `<staff>${direction.staff}</staff>` : '';
  if (direction.kind === 'dynamic') {
    const value = direction.value.trim();
    const isElementName = /^[A-Za-z][A-Za-z0-9-]*$/.test(value);
    const dynamicsBody = isElementName
      ? `<${value}/>`
      : `<other-dynamics>${escapeXmlText(value)}</other-dynamics>`;
    lines.push(
      `${indent}<direction placement="${direction.placement}"><direction-type><dynamics>${dynamicsBody}</dynamics></direction-type>${staffTag}</direction>`
    );
    return lines;
  }
  const beatUnitMap: Record<NoteValue, string> = {
    whole: 'whole',
    half: 'half',
    quarter: 'quarter',
    eighth: 'eighth',
    sixteenth: '16th',
    thirtysecond: '32nd',
    sixtyfourth: '64th',
  };
  const wordsTag =
    direction.words !== undefined && direction.words !== ''
      ? `<words>${escapeXmlText(direction.words)}</words>`
      : '';
  lines.push(
    `${indent}<direction placement="${direction.placement}"><direction-type>${wordsTag}<metronome><beat-unit>${beatUnitMap[direction.unit]}</beat-unit><per-minute>${direction.perMinute}</per-minute></metronome></direction-type>${staffTag}<sound tempo="${direction.perMinute}"/></direction>`
  );
  return lines;
}

const MUSICXML_TYPE_BY_NOTE_VALUE: Record<NoteValue, string> = {
  whole: 'whole',
  half: 'half',
  quarter: 'quarter',
  eighth: 'eighth',
  sixteenth: '16th',
  thirtysecond: '32nd',
  sixtyfourth: '64th',
};

function serializeNote(note: XmlExportNote, indent: string): string[] {
  const lines: string[] = [];
  for (const direction of note.directions) {
    lines.push(...serializeDirection(direction, indent));
  }
  const inner = `${indent}  `;
  const articulations = note.articulations.filter((item) => item !== 'fermata');
  const isRest = note.pitches.length === 0 && !note.chord;

  const writePitchNote = (
    pitch: XmlExportPitch | undefined,
    chordFlag: boolean,
    includeNotations: boolean
  ): void => {
    lines.push(`${indent}<note>`);
    if (chordFlag) lines.push(`${inner}<chord/>`);
    if (pitch) {
      lines.push(`${inner}<pitch>`);
      lines.push(`${inner}  <step>${escapeXmlText(pitch.step)}</step>`);
      if (pitch.alter !== 0) lines.push(`${inner}  <alter>${pitch.alter}</alter>`);
      lines.push(`${inner}  <octave>${pitch.octave}</octave>`);
      lines.push(`${inner}</pitch>`);
      if (pitch.tieStart) lines.push(`${inner}<tie type="start"/>`);
      if (pitch.tieStop) lines.push(`${inner}<tie type="stop"/>`);
    } else {
      lines.push(`${inner}<rest/>`);
    }
    lines.push(`${inner}<duration>${note.durationDiv}</duration>`);
    lines.push(`${inner}<voice>${escapeXmlText(note.voice)}</voice>`);
    lines.push(`${inner}<type>${MUSICXML_TYPE_BY_NOTE_VALUE[note.type]}</type>`);
    for (let i = 0; i < note.dots; i++) lines.push(`${inner}<dot/>`);
    if (pitch?.accidental) {
      lines.push(`${inner}<accidental>${escapeXmlText(pitch.accidental)}</accidental>`);
    }
    if (note.timeModification) {
      lines.push(
        `${inner}<time-modification><actual-notes>${note.timeModification.actualNotes}</actual-notes><normal-notes>${note.timeModification.normalNotes}</normal-notes></time-modification>`
      );
    }
    if (note.staff !== undefined) lines.push(`${inner}<staff>${note.staff}</staff>`);
    for (const beam of note.beams) {
      lines.push(`${inner}<beam number="${beam.number}">${beam.value}</beam>`);
    }
    const notations: string[] = [];
    if (includeNotations) {
      const notationLines: string[] = [];
      if (pitch?.tieStart) notationLines.push(`<tied type="start"/>`);
      if (pitch?.tieStop) notationLines.push(`<tied type="stop"/>`);
      for (const tuplet of note.tuplets) {
        notationLines.push(
          `<tuplet type="${tuplet.type}" number="${escapeXmlAttribute(tuplet.number)}" bracket="yes"/>`
        );
      }
      for (const slur of note.slurs) {
        const placement = slur.placement ? ` placement="${slur.placement}"` : '';
        notationLines.push(
          `<slur type="${slur.type}" number="${escapeXmlAttribute(slur.number)}"${placement}/>`
        );
      }
      if (articulations.length > 0) {
        const artBody = articulations
          .map((articulation) => `<${articulation}/>`)
          .join('');
        notationLines.push(`<articulations>${artBody}</articulations>`);
      }
      if (note.fermata) notationLines.push(`<fermata type="upright"/>`);
      if (notationLines.length > 0) {
        notations.push(`${inner}<notations>${notationLines.join('')}</notations>`);
      }
    } else if (pitch && (pitch.tieStart || pitch.tieStop)) {
      const tied: string[] = [];
      if (pitch.tieStart) tied.push(`<tied type="start"/>`);
      if (pitch.tieStop) tied.push(`<tied type="stop"/>`);
      notations.push(`${inner}<notations>${tied.join('')}</notations>`);
    } else if (note.timeModification) {
      // Las notas de acorde también conservan time-modification en el elemento note.
    }
    lines.push(...notations);
    lines.push(`${indent}</note>`);
  };

  if (isRest) {
    writePitchNote(undefined, false, true);
    return lines;
  }

  // Primera nota del evento: incluye direcciones, tuplets/slurs/articulaciones.
  writePitchNote(note.pitches[0], note.chord, true);
  // Notas adicionales del acorde: cada una con su propio pitch y ligaduras.
  for (let i = 1; i < note.pitches.length; i++) {
    writePitchNote(note.pitches[i], true, false);
  }
  return lines;
}

/** Serializa un modelo de exportación a XML MusicXML score-partwise válido. */
export function serializeMusicXmlExport(model: XmlExportModel): string {
  const lines: string[] = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push(
    `<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML ${model.version} Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">`
  );
  lines.push(`<score-partwise version="${escapeXmlAttribute(model.version)}">`);
  if (model.title !== undefined && model.title !== '') {
    lines.push('  <work>');
    lines.push(`    <work-title>${escapeXmlText(model.title)}</work-title>`);
    lines.push('  </work>');
  }
  if (
    (model.composer !== undefined && model.composer !== '') ||
    model.encodingDate !== undefined ||
    model.software !== undefined
  ) {
    lines.push('  <identification>');
    if (model.composer !== undefined && model.composer !== '') {
      lines.push(`    <creator type="composer">${escapeXmlText(model.composer)}</creator>`);
    }
    lines.push('    <encoding>');
    if (model.software) {
      lines.push(`      <software>${escapeXmlText(model.software)}</software>`);
    }
    if (model.encodingDate) {
      lines.push(`      <encoding-date>${escapeXmlText(model.encodingDate)}</encoding-date>`);
    }
    lines.push('    </encoding>');
    lines.push('  </identification>');
  }
  lines.push('  <part-list>');
  for (const part of model.parts) {
    lines.push(`    <score-part id="${escapeXmlAttribute(part.id)}">`);
    lines.push(`      <part-name>${escapeXmlText(part.name)}</part-name>`);
    if (part.abbreviation) {
      lines.push(`      <part-abbreviation>${escapeXmlText(part.abbreviation)}</part-abbreviation>`);
    }
    for (let i = 0; i < part.instruments.length; i++) {
      const instrument = part.instruments[i];
      const instrumentId =
        instrument.id.trim() !== '' ? instrument.id : `${part.id}-I${i + 1}`;
      lines.push(`      <score-instrument id="${escapeXmlAttribute(instrumentId)}">`);
      lines.push(`        <instrument-name>${escapeXmlText(instrument.name)}</instrument-name>`);
      lines.push('      </score-instrument>');
    }
    lines.push('    </score-part>');
  }
  lines.push('  </part-list>');

  for (const part of model.parts) {
    lines.push(`  <part id="${escapeXmlAttribute(part.id)}">`);
    for (const measure of part.measures) {
      lines.push(`    <measure number="${escapeXmlAttribute(measure.number)}">`);
      if (measure.attributes) {
        lines.push(...serializeAttributes(measure.attributes, '      '));
      }
      for (const child of measure.children) {
        if (child.kind === 'backup') {
          lines.push('      <backup>');
          lines.push(`        <duration>${child.durationDiv}</duration>`);
          lines.push('      </backup>');
        } else if (child.kind === 'forward') {
          lines.push('      <forward>');
          lines.push(`        <duration>${child.durationDiv}</duration>`);
          lines.push('      </forward>');
        } else {
          lines.push(...serializeNote(child, '      '));
        }
      }
      if (measure.barline) {
        lines.push(`      <barline location="${escapeXmlAttribute(measure.barline.location)}">`);
        lines.push(`        <bar-style>${escapeXmlText(measure.barline.barStyle)}</bar-style>`);
        lines.push('      </barline>');
      }
      lines.push('    </measure>');
    }
    lines.push('  </part>');
  }
  lines.push('</score-partwise>');
  return `${lines.join('\n')}\n`;
}

export const MUSICXML_SOFTWARE_IDENTIFIER = `LM MusicXML Engine ${MUSICXML_ENGINE_VERSION}`;

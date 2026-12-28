/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Pruebas del motor MusicXML LM — ETAPA 4.5.
 * Cubre fixtures obligatorios, importación, exportación, round-trip,
 * seguridad y validación estructural/musical.
 */

import { describe, it, expect } from 'vitest';
import {
  importMusicXml,
  exportScoreDocumentToMusicXml,
  compareScoreDocuments,
  parseMusicXml,
  MusicXmlError,
  MUSICXML_ENGINE_VERSION,
} from './index';
import { prepareScoreRender, SCORE_CASES } from '../music-notation';
import f01 from './fixtures/01-do-mayor.musicxml?raw';
import f02 from './fixtures/02-do-menor-eb.musicxml?raw';
import f03 from './fixtures/03-fa-mayor.musicxml?raw';
import f04 from './fixtures/04-sol-menor-armonica.musicxml?raw';
import f05 from './fixtures/05-piano-sol-fa.musicxml?raw';
import f06 from './fixtures/06-tresillo.musicxml?raw';
import f07 from './fixtures/07-quintillo.musicxml?raw';
import f08 from './fixtures/08-dos-voces.musicxml?raw';
import f09 from './fixtures/09-ligadura-entre-compases.musicxml?raw';
import f10 from './fixtures/10-cambios-compas.musicxml?raw';
import f11 from './fixtures/11-cambios-armadura.musicxml?raw';
import f12 from './fixtures/12-silencios-puntillos.musicxml?raw';
import f13 from './fixtures/13-dinamicas-articulaciones.musicxml?raw';
import f14 from './fixtures/14-informacion-no-soportada.xml?raw';
import f15 from './fixtures/15-xml-malformado.xml?raw';
import f16 from './fixtures/16-rechazado.mxl?raw';

const FIXTURES: Record<string, string> = {
  '01-do-mayor.musicxml': f01,
  '02-do-menor-eb.musicxml': f02,
  '03-fa-mayor.musicxml': f03,
  '04-sol-menor-armonica.musicxml': f04,
  '05-piano-sol-fa.musicxml': f05,
  '06-tresillo.musicxml': f06,
  '07-quintillo.musicxml': f07,
  '08-dos-voces.musicxml': f08,
  '09-ligadura-entre-compases.musicxml': f09,
  '10-cambios-compas.musicxml': f10,
  '11-cambios-armadura.musicxml': f11,
  '12-silencios-puntillos.musicxml': f12,
  '13-dinamicas-articulaciones.musicxml': f13,
  '14-informacion-no-soportada.xml': f14,
  '15-xml-malformado.xml': f15,
  '16-rechazado.mxl': f16,
};

function fixture(name: string): string {
  const content = FIXTURES[name];
  if (content === undefined) {
    throw new Error(`Fixture no registrado: ${name}`);
  }
  return content;
}

const SUPPORTED_FIXTURES = [
  '01-do-mayor.musicxml',
  '02-do-menor-eb.musicxml',
  '03-fa-mayor.musicxml',
  '04-sol-menor-armonica.musicxml',
  '05-piano-sol-fa.musicxml',
  '06-tresillo.musicxml',
  '07-quintillo.musicxml',
  '08-dos-voces.musicxml',
  '09-ligadura-entre-compases.musicxml',
  '10-cambios-compas.musicxml',
  '11-cambios-armadura.musicxml',
  '12-silencios-puntillos.musicxml',
  '13-dinamicas-articulaciones.musicxml',
];

function expectMusicXmlError(fn: () => unknown, code: string): MusicXmlError {
  let caught: unknown;
  try {
    fn();
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(MusicXmlError);
  const typed = caught as MusicXmlError;
  expect(typed.code).toBe(code);
  return typed;
}

describe('MusicXML — versión y fixtures', () => {
  it('expone la versión del motor 4.5.0', () => {
    expect(MUSICXML_ENGINE_VERSION).toBe('4.5.0');
  });

  it('importa Do mayor (fixture 01) con DOCTYPE estándar', () => {
    const result = importMusicXml(fixture('01-do-mayor.musicxml'), {
      fileName: '01-do-mayor.musicxml',
    });
    expect(result.sourceFormat).toBe('musicxml');
    expect(result.document.title).toBe('Do mayor');
    expect(result.document.composer).toBe('Fixture LM');
    expect(result.document.staves).toHaveLength(1);
    expect(result.document.measures).toHaveLength(1);
    expect(result.stats.notes).toBe(1);
    expect(result.document.staves[0].keySignature.mode).toBe('major');
    expect(result.document.staves[0].keySignature.accidentalsCount).toBe(0);
    expect(result.document.staves[0].clef.type).toBe('treble');
    expect(result.document.staves[0].timeSignature.numerator).toBe(4);
    expect(result.hasUnsupportedLoss).toBe(false);
    const render = prepareScoreRender(result.document);
    expect(render.writtenIdentities).toEqual(['C4']);
  });

  it('importa Do menor con Eb (fixture 02) preservando Eb ≠ D#', () => {
    const result = importMusicXml(fixture('02-do-menor-eb.musicxml'));
    expect(result.document.staves[0].keySignature.mode).toBe('minor');
    expect(result.document.staves[0].keySignature.accidentalsCount).toBe(3);
    expect(result.document.staves[0].keySignature.flats).toEqual(['Bb', 'Eb', 'Ab']);
    const events = result.document.measures[0].staves[0].voices[0].events;
    expect(events).toHaveLength(3);
    const first = events[0];
    expect(first.type).not.toBe('rest');
    // El render debe conservar Eb4 y D#4 como identidades escritas distintas.
    const render = prepareScoreRender(result.document);
    expect(render.writtenIdentities).toContain('Eb4');
    expect(render.writtenIdentities).toContain('D#4');
    expect(result.stats.notes).toBe(3);
  });

  it('importa Fa mayor (fixture 03) con un bemol', () => {
    const result = importMusicXml(fixture('03-fa-mayor.musicxml'));
    expect(result.document.staves[0].keySignature.flats).toEqual(['Bb']);
    expect(result.document.staves[0].keySignature.accidentalsCount).toBe(1);
    const render = prepareScoreRender(result.document);
    expect(render.writtenIdentities[0]).toBe('Bb4');
    expect(render.writtenIdentities).toEqual(['Bb4', 'C5', 'D5', 'E5']);
  });

  it('importa Sol menor armónica (fixture 04) con F#', () => {
    const result = importMusicXml(fixture('04-sol-menor-armonica.musicxml'));
    expect(result.document.staves[0].keySignature.mode).toBe('minor');
    expect(result.document.staves[0].keySignature.flats).toEqual(['Bb', 'Eb']);
    const render = prepareScoreRender(result.document);
    expect(render.writtenIdentities).toContain('F#4');
    expect(render.writtenIdentities).toContain('Bb4');
  });

  it('importa piano con claves Sol y Fa (fixture 05) y metadatos de parte', () => {
    const result = importMusicXml(fixture('05-piano-sol-fa.musicxml'));
    expect(result.document.staves).toHaveLength(2);
    expect(result.document.staves[0].clef.type).toBe('treble');
    expect(result.document.staves[1].clef.type).toBe('bass');
    expect(result.document.staves[0].groupId).toBe('P1');
    expect(result.document.staves[1].groupId).toBe('P1');
    expect(result.metadata.parts).toHaveLength(1);
    expect(result.metadata.parts[0].id).toBe('P1');
    expect(result.metadata.parts[0].name).toBe('Piano');
    expect(result.metadata.parts[0].instruments).toEqual([
      { id: 'P1-I1', name: 'Piano' },
    ]);
    expect(result.document.measures[0].staves[0].voices).toHaveLength(1);
    expect(result.document.measures[0].staves[1].voices).toHaveLength(1);
    const render = prepareScoreRender(result.document);
    expect(render.writtenIdentities).toEqual(
      expect.arrayContaining(['G4', 'A4', 'B4', 'C5', 'G3', 'D3'])
    );
  });

  it('importa tresillo (fixture 06) con tuplet 3:2', () => {
    const result = importMusicXml(fixture('06-tresillo.musicxml'));
    const voice = result.document.measures[0].staves[0].voices[0];
    expect(voice.tuplets).toHaveLength(1);
    expect(voice.tuplets?.[0].noteCount).toBe(3);
    expect(voice.tuplets?.[0].theoreticalDivision).toBe(2);
    expect(result.stats.tuplets).toBe(1);
    const render = prepareScoreRender(result.document);
    expect(render.writtenIdentities).toEqual(['E4', 'F4', 'G4']);
  });

  it('importa quintillo (fixture 07) con tuplet 5:4', () => {
    const result = importMusicXml(fixture('07-quintillo.musicxml'));
    const voice = result.document.measures[0].staves[0].voices[0];
    expect(voice.tuplets).toHaveLength(1);
    expect(voice.tuplets?.[0].noteCount).toBe(5);
    expect(voice.tuplets?.[0].theoreticalDivision).toBe(4);
    expect(result.stats.tuplets).toBe(1);
    const render = prepareScoreRender(result.document);
    expect(render.writtenIdentities).toEqual(['C5', 'D5', 'E5', 'F5', 'G5']);
  });

  it('importa dos voces (fixture 08) en el mismo pentagrama', () => {
    const result = importMusicXml(fixture('08-dos-voces.musicxml'));
    const staffMeasure = result.document.measures[0].staves[0];
    expect(staffMeasure.voices).toHaveLength(2);
    expect(result.stats.voices).toBe(2);
    const render = prepareScoreRender(result.document);
    expect(render.writtenIdentities).toEqual(
      expect.arrayContaining(['E5', 'D5', 'C5', 'B4', 'C4', 'G4'])
    );
  });

  it('importa ligadura entre compases (fixture 09)', () => {
    const result = importMusicXml(fixture('09-ligadura-entre-compases.musicxml'));
    expect(result.document.measures).toHaveLength(2);
    expect(result.stats.ties).toBe(1);
    const render = prepareScoreRender(result.document);
    expect(render.writtenIdentities).toEqual(['G4']);
    // La ligadura estructural debe estar en el modelo LM.
    const allEvents = result.document.measures.flatMap((measure) =>
      measure.staves.flatMap((staff) =>
        staff.voices.flatMap((voice) => voice.events)
      )
    );
    const tieMarkings = allEvents.flatMap((event) =>
      (event.markings ?? []).filter((marking) => marking.type === 'tie')
    );
    expect(tieMarkings.length).toBeGreaterThanOrEqual(2);
  });

  it('importa cambios de compás (fixture 10)', () => {
    const result = importMusicXml(fixture('10-cambios-compas.musicxml'));
    expect(result.document.measures).toHaveLength(3);
    expect(result.document.staves[0].timeSignature.numerator).toBe(4);
    expect(result.document.staves[0].timeSignature.denominator).toBe(4);
    expect(result.document.measures[1].timeSignature?.numerator).toBe(3);
    expect(result.document.measures[1].timeSignature?.denominator).toBe(4);
    expect(result.document.measures[2].timeSignature?.numerator).toBe(6);
    expect(result.document.measures[2].timeSignature?.denominator).toBe(8);
    const render = prepareScoreRender(result.document);
    expect(render.measures).toHaveLength(3);
  });

  it('importa cambios de armadura (fixture 11)', () => {
    const result = importMusicXml(fixture('11-cambios-armadura.musicxml'));
    expect(result.document.measures).toHaveLength(3);
    expect(result.document.staves[0].keySignature.accidentalsCount).toBe(0);
    expect(result.document.measures[1].keySignature?.sharps).toEqual(['F#']);
    expect(result.document.measures[2].keySignature?.sharps).toEqual(['F#', 'C#']);
    const render = prepareScoreRender(result.document);
    expect(render.writtenIdentities).toContain('F#5');
  });

  it('importa silencios y puntillos (fixture 12)', () => {
    const result = importMusicXml(fixture('12-silencios-puntillos.musicxml'));
    const events = result.document.measures[0].staves[0].voices[0].events;
    expect(events).toHaveLength(3);
    expect(events[0].dots).toBe(1);
    expect(events[0].writtenValue).toBe('quarter');
    expect(events[0].durationBeats).toBeCloseTo(1.5, 4);
    expect(events[1].writtenValue).toBe('eighth');
    expect(events[1].durationBeats).toBeCloseTo(0.5, 4);
    expect(events[2].type).toBe('rest');
    expect(events[2].writtenValue).toBe('half');
    expect(result.stats.rests).toBe(1);
    const render = prepareScoreRender(result.document);
    expect(render.writtenIdentities).toEqual(['E4', 'F4']);
  });

  it('importa dinámicas, tempo y articulaciones (fixture 13)', () => {
    const result = importMusicXml(fixture('13-dinamicas-articulaciones.musicxml'));
    const events = result.document.measures[0].staves[0].voices[0].events;
    const markings = events.flatMap((event) => event.markings ?? []);
    expect(markings.some((marking) => marking.type === 'dynamic')).toBe(true);
    expect(markings.some((marking) => marking.type === 'tempo')).toBe(true);
    const articulationTypes = markings
      .filter((marking) => marking.type === 'articulation')
      .map((marking) => (marking.content as { type: string }).type);
    expect(articulationTypes).toEqual(
      expect.arrayContaining(['staccato', 'accent', 'tenuto', 'fermata'])
    );
    expect(result.stats.dynamics).toBeGreaterThanOrEqual(2);
    expect(result.stats.tempoMarks).toBe(1);
    expect(result.stats.articulations).toBe(4);
    const render = prepareScoreRender(result.document);
    expect(render.counts.dynamics).toBeGreaterThanOrEqual(2);
    // El render 4.4 no dibuja marcas de tempo, pero las conserva el modelo LM.
    expect(render.warnings.some((warning) => warning.code === 'UNSUPPORTED_MARKING')).toBe(true);
  });

  it('importa información no soportada (fixture 14) con advertencias explícitas y pérdida declarada', () => {
    const result = importMusicXml(fixture('14-informacion-no-soportada.xml'), {
      fileName: '14-informacion-no-soportada.xml',
    });
    expect(result.sourceFormat).toBe('xml');
    expect(result.hasUnsupportedLoss).toBe(true);
    expect(result.unsupportedFeatures.length).toBeGreaterThan(0);
    expect(result.warnings.length).toBeGreaterThan(0);
    const elements = result.unsupportedFeatures.map((feature) => feature.element);
    expect(elements).toEqual(
      expect.arrayContaining(['direction-type/words', 'lyric'])
    );
    expect(result.unsupportedFeatures.some((feature) => feature.element.includes('repeat'))).toBe(true);
    expect(result.stats.notes).toBe(4);
    // La partitura sigue siendo utilizable y conserva las notas reales.
    const render = prepareScoreRender(result.document);
    expect(render.writtenIdentities).toEqual(['C4', 'D4', 'E4', 'F4']);
  });

  it('rechaza XML malformado (fixture 15) con error controlado y sin efectos residuales', () => {
    expectMusicXmlError(() => parseMusicXml(fixture('15-xml-malformado.xml')), 'XML_MALFORMED');
    expectMusicXmlError(
      () => importMusicXml(fixture('15-xml-malformado.xml')),
      'XML_MALFORMED'
    );
    // Tras el error, una importación válida sigue funcionando.
    const ok = importMusicXml(fixture('01-do-mayor.musicxml'));
    expect(ok.stats.notes).toBe(1);
  });
});

describe('MusicXML — exportación LM → MusicXML', () => {
  it('exporta Do mayor a XML bien formado con identificación, parte y compás', () => {
    const imported = importMusicXml(fixture('01-do-mayor.musicxml'), {
      fileName: '01-do-mayor.musicxml',
    });
    const exported = exportScoreDocumentToMusicXml(imported.document, {
      metadata: imported.metadata,
    });
    expect(exported.xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(exported.xml).toContain('<score-partwise version="4.0">');
    expect(exported.xml).toContain('<work-title>Do mayor</work-title>');
    expect(exported.xml).toContain('<creator type="composer">Fixture LM</creator>');
    expect(exported.xml).toContain('<part-name>Melodía</part-name>');
    expect(exported.xml).toContain('<divisions>1</divisions>');
    expect(exported.xml).toContain('<fifths>0</fifths>');
    expect(exported.xml).toContain('<beats>4</beats>');
    expect(exported.xml).toContain('<step>C</step>');
    expect(exported.xml).toContain('<octave>4</octave>');
    expect(exported.xml).toContain('<type>whole</type>');
    expect(exported.xml).toContain('<bar-style>light-heavy</bar-style>');
    expect(exported.divisionsByPart).toEqual({ P1: 1 });
    // El XML debe parsearse sin errores con el parser seguro del módulo.
    expect(() => parseMusicXml(exported.xml)).not.toThrow();
  });

  it('exporta piano con dos pentagramas, instrumento y claves Sol/Fa', () => {
    const imported = importMusicXml(fixture('05-piano-sol-fa.musicxml'));
    const exported = exportScoreDocumentToMusicXml(imported.document, {
      metadata: imported.metadata,
    });
    expect(exported.xml).toContain('<staves>2</staves>');
    expect(exported.xml).toContain('<instrument-name>Piano</instrument-name>');
    expect(exported.xml).toContain('<clef number="1"><sign>G</sign><line>2</line></clef>');
    expect(exported.xml).toContain('<clef number="2"><sign>F</sign><line>4</line></clef>');
    expect(exported.xml).toContain('<staff>1</staff>');
    expect(exported.xml).toContain('<staff>2</staff>');
    expect(exported.xml).toContain('<backup>');
    const reparsed = parseMusicXml(exported.xml);
    expect(reparsed.score.parts).toHaveLength(1);
    expect(reparsed.score.parts[0].measures).toHaveLength(1);
  });

  it('exporta alteraciones escritas preservando enarmonía', () => {
    const imported = importMusicXml(fixture('02-do-menor-eb.musicxml'));
    const exported = exportScoreDocumentToMusicXml(imported.document, {
      metadata: imported.metadata,
    });
    expect(exported.xml).toContain('<step>E</step>');
    expect(exported.xml).toContain('<alter>-1</alter>');
    expect(exported.xml).toContain('<step>D</step>');
    expect(exported.xml).toContain('<alter>1</alter>');
    expect(exported.xml).not.toContain('<step>E</step>\n          <alter>1</alter>');
  });

  it('exporta tuplets, ties, voces, cambios de compás y armadura, dinámicas y articulaciones', () => {
    const triplet = exportScoreDocumentToMusicXml(
      importMusicXml(fixture('06-tresillo.musicxml')).document
    );
    expect(triplet.xml).toContain('<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>');
    expect(triplet.xml).toContain('<tuplet type="start" number="1" bracket="yes"/>');
    expect(triplet.xml).toContain('<tuplet type="stop" number="1" bracket="yes"/>');

    const quintuplet = exportScoreDocumentToMusicXml(
      importMusicXml(fixture('07-quintillo.musicxml')).document
    );
    expect(quintuplet.xml).toContain('<actual-notes>5</actual-notes><normal-notes>4</normal-notes>');

    const tie = exportScoreDocumentToMusicXml(
      importMusicXml(fixture('09-ligadura-entre-compases.musicxml')).document
    );
    expect(tie.xml).toContain('<tie type="start"/>');
    expect(tie.xml).toContain('<tie type="stop"/>');
    expect(tie.xml).toContain('<tied type="start"/>');
    expect(tie.xml).toContain('<tied type="stop"/>');

    const voices = exportScoreDocumentToMusicXml(
      importMusicXml(fixture('08-dos-voces.musicxml')).document
    );
    expect(voices.xml).toContain('<voice>1</voice>');
    expect(voices.xml).toContain('<voice>2</voice>');
    expect(voices.xml).toContain('<backup>');

    const timeChanges = exportScoreDocumentToMusicXml(
      importMusicXml(fixture('10-cambios-compas.musicxml')).document
    );
    expect(timeChanges.xml).toContain('<beats>3</beats>');
    expect(timeChanges.xml).toContain('<beat-type>8</beat-type>');

    const keyChanges = exportScoreDocumentToMusicXml(
      importMusicXml(fixture('11-cambios-armadura.musicxml')).document
    );
    expect(keyChanges.xml).toContain('<fifths>1</fifths>');
    expect(keyChanges.xml).toContain('<fifths>2</fifths>');

    const dynamics = exportScoreDocumentToMusicXml(
      importMusicXml(fixture('13-dinamicas-articulaciones.musicxml')).document
    );
    expect(dynamics.xml).toContain('<dynamics><p/></dynamics>');
    expect(dynamics.xml).toContain('<dynamics><mf/></dynamics>');
    expect(dynamics.xml).toContain('<metronome>');
    expect(dynamics.xml).toContain('<per-minute>120</per-minute>');
    expect(dynamics.xml).toContain('<staccato/>');
    expect(dynamics.xml).toContain('<accent/>');
    expect(dynamics.xml).toContain('<tenuto/>');
    expect(dynamics.xml).toContain('<fermata type="upright"/>');
  });

  it('declara advertencias de pérdida al exportar documentos con elementos no representables', () => {
    const imported = importMusicXml(fixture('14-informacion-no-soportada.xml'));
    const exported = exportScoreDocumentToMusicXml(imported.document, {
      metadata: imported.metadata,
      layout: { width: 900 },
    });
    expect(exported.warnings.some((warning) => warning.code === 'LAYOUT_NOT_EXPORTED')).toBe(true);
    expect(exported.unsupportedFeatures.length).toBeGreaterThan(0);
  });

  it('rechaza exportar un ScoreDocument inválido', () => {
    const imported = importMusicXml(fixture('01-do-mayor.musicxml'));
    const broken = {
      ...imported.document,
      staves: [],
    };
    expectMusicXmlError(
      () => exportScoreDocumentToMusicXml(broken),
      'INVALID_SCORE_DOCUMENT'
    );
  });
});

describe('MusicXML — round-trip musical/estructural', () => {
  for (const name of SUPPORTED_FIXTURES) {
    it(`round-trip LM → MusicXML → LM equivalente para ${name}`, () => {
      const source = fixture(name);
      const imported = importMusicXml(source, { fileName: name });
      const exported = exportScoreDocumentToMusicXml(imported.document, {
        metadata: imported.metadata,
      });
      expect(() => parseMusicXml(exported.xml)).not.toThrow();
      const reimported = importMusicXml(exported.xml);
      const comparison = compareScoreDocuments(imported.document, reimported.document);
      expect(comparison.differences).toEqual([]);
      expect(comparison.equivalent).toBe(true);
      // El ScoreDocument reimportado también debe ser válido para renderizar.
      const render = prepareScoreRender(reimported.document);
      expect(render.writtenIdentities).toEqual(
        prepareScoreRender(imported.document).writtenIdentities
      );
    });
  }

  for (const name of SUPPORTED_FIXTURES) {
    it(`round-trip MusicXML → LM → MusicXML estable para ${name}`, () => {
      const source = fixture(name);
      const imported = importMusicXml(source, { fileName: name });
      const exported1 = exportScoreDocumentToMusicXml(imported.document, {
        metadata: imported.metadata,
      });
      const imported2 = importMusicXml(exported1.xml);
      const exported2 = exportScoreDocumentToMusicXml(imported2.document, {
        metadata: imported2.metadata,
      });
      const imported3 = importMusicXml(exported2.xml);
      const comparison = compareScoreDocuments(imported2.document, imported3.document);
      expect(comparison.differences).toEqual([]);
      expect(comparison.equivalent).toBe(true);
      // Comparar también estructura musical del XML exportado de forma normalizada.
      const parsed1 = parseMusicXml(exported1.xml);
      const parsed2 = parseMusicXml(exported2.xml);
      expect(parsed2.score.parts.map((part) => part.measures.length)).toEqual(
        parsed1.score.parts.map((part) => part.measures.length)
      );
      const notesOf = (xml: string): string[] => {
        const result = importMusicXml(xml);
        return result.document.measures.flatMap((measure) =>
          measure.staves.flatMap((staff) =>
            staff.voices.flatMap((voice) =>
              voice.events.map(
                (event) =>
                  `${event.type}:${event.writtenValue ?? ''}:${event.dots ?? 0}:${event.startBeat}`
              )
            )
          )
        );
      };
      expect(notesOf(exported2.xml)).toEqual(notesOf(exported1.xml));
    });
  }

  it('round-trip de alteraciones enarmónicas preserva la grafía exacta', () => {
    const imported = importMusicXml(fixture('02-do-menor-eb.musicxml'));
    const exported = exportScoreDocumentToMusicXml(imported.document, {
      metadata: imported.metadata,
    });
    const reimported = importMusicXml(exported.xml);
    const identitiesA = prepareScoreRender(imported.document).writtenIdentities;
    const identitiesB = prepareScoreRender(reimported.document).writtenIdentities;
    expect(identitiesA).toEqual(['Eb4', 'D#4', 'C4']);
    expect(identitiesB).toEqual(identitiesA);
  });

  it('round-trip de ligadura entre compases conserva el enlace por pitch', () => {
    const imported = importMusicXml(fixture('09-ligadura-entre-compases.musicxml'));
    const exported = exportScoreDocumentToMusicXml(imported.document, {
      metadata: imported.metadata,
    });
    const reimported = importMusicXml(exported.xml);
    expect(reimported.stats.ties).toBe(1);
    const comparison = compareScoreDocuments(imported.document, reimported.document);
    expect(comparison.differences).toEqual([]);
  });

  for (const scoreCase of SCORE_CASES) {
    it(`round-trip LM → MusicXML → LM para el caso LM ${scoreCase.id}`, () => {
      const exported = exportScoreDocumentToMusicXml(scoreCase.document);
      expect(() => parseMusicXml(exported.xml)).not.toThrow();
      const reimported = importMusicXml(exported.xml);
      const comparison = compareScoreDocuments(scoreCase.document, reimported.document);
      expect(comparison.differences).toEqual([]);
      expect(comparison.equivalent).toBe(true);
      // El documento reimportado es renderizable con el motor LM real.
      const prepared = prepareScoreRender(reimported.document);
      expect(prepared.writtenIdentities).toEqual(
        prepareScoreRender(scoreCase.document).writtenIdentities
      );
    });
  }
});

describe('MusicXML — seguridad ante entradas no confiables', () => {
  it('rechaza entrada vacía o no textual', () => {
    expectMusicXmlError(() => importMusicXml(''), 'EMPTY_INPUT');
    expectMusicXmlError(
      () => importMusicXml(undefined as unknown as string),
      'EMPTY_INPUT'
    );
  });

  it('rechaza archivos .mxl por extensión y por firma ZIP', () => {
    expectMusicXmlError(
      () => importMusicXml(fixture('16-rechazado.mxl'), { fileName: 'obra.mxl' }),
      'MXL_NOT_SUPPORTED'
    );
    expectMusicXmlError(
      () => importMusicXml(fixture('16-rechazado.mxl'), { fileName: 'obra.musicxml' }),
      'MXL_NOT_SUPPORTED'
    );
  });

  it('bloquea entidades y expansión (billion laughs)', () => {
    const xml = `<?xml version="1.0"?>
<!DOCTYPE lolz [
  <!ENTITY lol "lol">
  <!ENTITY lol2 "&lol;&lol;&lol;&lol;">
]>
<score-partwise version="4.0"><part-list/><part id="P1"/></score-partwise>`;
    const error = expectMusicXmlError(() => importMusicXml(xml), 'ENTITY_EXPANSION_BLOCKED');
    expect(error.message.toLowerCase()).toContain('entity');
  });

  it('bloquea DOCTYPE con subconjunto interno y DTD no estándar', () => {
    const internal = `<!DOCTYPE score-partwise [ ]><score-partwise/>`;
    expectMusicXmlError(() => importMusicXml(internal), 'UNSAFE_XML_DOCTYPE');

    const external = `<!DOCTYPE score-partwise SYSTEM "http://evil.example/a.dtd"><score-partwise/>`;
    expectMusicXmlError(() => importMusicXml(external), 'EXTERNAL_REFERENCE_BLOCKED');

    const badDtd = `<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://evil.example/partwise.dtd"><score-partwise/>`;
    expectMusicXmlError(() => importMusicXml(badDtd), 'EXTERNAL_REFERENCE_BLOCKED');
  });

  it('bloquea instrucciones de procesamiento y construcciones peligrosas', () => {
    const pi = `<?xml version="1.0"?><?xml-stylesheet href="http://evil.example/x.xsl"?><score-partwise/>`;
    expectMusicXmlError(() => importMusicXml(pi), 'PROCESSING_INSTRUCTION_BLOCKED');

    const unsafe = `<score-partwise version="4.0"><!ENTITY x "y"></score-partwise>`;
    expectMusicXmlError(() => importMusicXml(unsafe), 'ENTITY_EXPANSION_BLOCKED');
  });

  it('rechaza caracteres de control inválidos', () => {
    const xml = `<score-partwise version="4.0">\u0001</score-partwise>`;
    expectMusicXmlError(() => importMusicXml(xml), 'INVALID_CHARACTERS');
  });

  it('rechaza raíz incorrecta y score-timewise', () => {
    expectMusicXmlError(() => importMusicXml('<foo/>'), 'INVALID_ROOT');
    expectMusicXmlError(() => importMusicXml('<score-timewise version="4.0"/>'), 'UNSUPPORTED_SCORETIMEWISE');
  });

  it('aplica límites de tamaño, elementos, profundidad, compases y notas', () => {
    const valid = fixture('01-do-mayor.musicxml');
    expectMusicXmlError(
      () => importMusicXml(valid, { limits: { maxInputChars: 100 } }),
      'INPUT_TOO_LARGE'
    );
    expectMusicXmlError(
      () => importMusicXml(valid, { limits: { maxElements: 5 } }),
      'XML_ELEMENT_LIMIT'
    );
    expectMusicXmlError(
      () => importMusicXml(valid, { limits: { maxDepth: 3 } }),
      'XML_DEPTH_LIMIT'
    );
    // Límites válidos pero pequeños en la dimensión real.
    const twoMeasures = fixture('09-ligadura-entre-compases.musicxml');
    expectMusicXmlError(
      () => importMusicXml(twoMeasures, { limits: { maxMeasuresPerPart: 1 } }),
      'MEASURE_LIMIT_EXCEEDED'
    );
    const threeNotes = fixture('02-do-menor-eb.musicxml');
    expectMusicXmlError(
      () => importMusicXml(threeNotes, { limits: { maxNotes: 1 } }),
      'NOTE_LIMIT_EXCEEDED'
    );
  });

  it('rechaza notas de adorno, cue, unpitched, figuras 128 y alteraciones microtonales', () => {
    const wrap = (noteBody: string): string => `<?xml version="1.0"?>
<score-partwise version="4.0">
  <part-list><score-part id="P1"><part-name>X</part-name></score-part></part-list>
  <part id="P1"><measure number="1">
    <attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>
    ${noteBody}
  </measure></part>
</score-partwise>`;
    expectMusicXmlError(
      () => importMusicXml(wrap('<note><grace/><pitch><step>C</step><octave>4</octave></pitch><type>eighth</type></note>')),
      'UNSUPPORTED_GRACE_NOTE'
    );
    expectMusicXmlError(
      () => importMusicXml(wrap('<note><cue/><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>')),
      'UNSUPPORTED_CUE_NOTE'
    );
    expectMusicXmlError(
      () => importMusicXml(wrap('<note><unpitched><display-step>C</display-step><display-octave>4</display-octave></unpitched><duration>1</duration><type>quarter</type></note>')),
      'UNSUPPORTED_UNPITCHED'
    );
    expectMusicXmlError(
      () => importMusicXml(wrap('<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>128th</type></note>')),
      'UNSUPPORTED_NOTE_VALUE'
    );
    expectMusicXmlError(
      () => importMusicXml(wrap('<note><pitch><step>C</step><alter>0.5</alter><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>')),
      'UNSUPPORTED_ALTERATION'
    );
  });

  it('no deja estado inconsistente tras un error y permite seguir importando', () => {
    expectMusicXmlError(() => importMusicXml('<score-partwise><part'), 'XML_MALFORMED');
    const ok = importMusicXml(fixture('03-fa-mayor.musicxml'));
    expect(ok.document.measures).toHaveLength(1);
    expect(prepareScoreRender(ok.document).writtenIdentities).toEqual(['Bb4', 'C5', 'D5', 'E5']);
  });
});

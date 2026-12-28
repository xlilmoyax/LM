/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Motor de importación/exportación MusicXML LM — ETAPA 4.5.
 *
 * Punto de entrada público del módulo independiente:
 *   Importación: Archivo MusicXML → Parser → Normalización → ScoreDocument
 *   Exportación: ScoreDocument → From-LM → Serializador → Archivo MusicXML
 *
 * No depende de React, VexFlow ni de la interfaz. `ScoreDocument` sigue siendo
 * la única fuente de verdad musical del proyecto.
 */

import { normalizeMusicXml } from './normalize';
import { parseMusicXml } from './parser';
import { resolveLimits } from './security';
import { importNormalizedMusicXml } from './to-lm';
import { exportScoreDocumentToMusicXml } from './from-lm';
import type {
  ImportMusicXmlOptions,
  MusicXmlImportResult,
} from './types';

/** Importa un texto MusicXML (.musicxml/.xml) y devuelve un ScoreDocument LM. */
export function importMusicXml(
  input: string,
  options?: ImportMusicXmlOptions
): MusicXmlImportResult {
  const limits = resolveLimits(options?.limits);
  const parsed = parseMusicXml(input, options);
  const normalized = normalizeMusicXml(parsed.score, limits);
  const result = importNormalizedMusicXml(normalized, limits, options);
  return {
    ...result,
    sourceFormat: parsed.sourceFormat,
  };
}

export {
  parseMusicXml,
  countRawNotes,
  type ParsedMusicXml,
} from './parser';
export { normalizeMusicXml } from './normalize';
export {
  importNormalizedMusicXml,
  importNormalizedMusicXmlWithOptions,
} from './to-lm';
export { exportScoreDocumentToMusicXml } from './from-lm';
export { validateScoreDocumentForMusicXmlExport } from './validation';
export {
  serializeMusicXmlExport,
  escapeXmlText,
  escapeXmlAttribute,
  MUSICXML_SOFTWARE_IDENTIFIER,
  type XmlExportModel,
  type XmlExportPart,
  type XmlExportMeasure,
  type XmlExportNote,
  type XmlExportPitch,
  type XmlExportDirection,
  type XmlExportAttributes,
  type XmlExportMeasureChild,
} from './serializer';
export { compareScoreDocuments } from './comparison';
export {
  MusicXmlError,
  MusicXmlWarningCollector,
} from './errors';
export {
  resolveLimits,
  sanitizeXmlInput,
  assertDomWithinLimits,
} from './security';
export {
  MUSICXML_ENGINE_VERSION,
  MUSICXML_DEFAULT_VERSION,
  MUSICXML_DEFAULT_LIMITS,
  type ImportMusicXmlOptions,
  type ExportMusicXmlOptions,
  type MusicXmlImportResult,
  type MusicXmlExportResult,
  type MusicXmlErrorCode,
  type MusicXmlWarningCode,
  type MusicXmlWarning,
  type MusicXmlUnsupportedFeature,
  type MusicXmlLimits,
  type MusicXmlStats,
  type MusicXmlDocumentMetadata,
  type MusicXmlPartMetadata,
  type MusicXmlInstrumentMetadata,
  type ScoreComparisonResult,
  type NormalizedMusicXmlScore,
  type RawMusicXmlScore,
} from './types';

// Alias de conveniencia para consumidores (mismo contrato que from-lm).
export { exportScoreDocumentToMusicXml as exportMusicXml } from './from-lm';

/** Exporta un ScoreDocument LM a XML MusicXML y devuelve el resultado con avisos. */
export type MusicXmlImportExportApi = {
  importMusicXml: typeof importMusicXml;
  exportMusicXml: typeof exportScoreDocumentToMusicXml;
};

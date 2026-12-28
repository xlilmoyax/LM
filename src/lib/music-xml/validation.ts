/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Validación estructural y musical para MusicXML — ETAPA 4.5.
 *
 * La exportación reutiliza el validador real del motor LM
 * (`prepareScoreRender`) para no duplicar reglas musicales.
 */

import { prepareScoreRender } from '../music-notation';
import type { ScoreDocument } from '../music-notation/score-document';
import { MusicXmlError } from './errors';

/** Valida un ScoreDocument con las reglas reales del motor LM antes de exportar. */
export function validateScoreDocumentForMusicXmlExport(score: ScoreDocument): void {
  try {
    prepareScoreRender(score);
  } catch (error) {
    throw new MusicXmlError(
      'INVALID_SCORE_DOCUMENT',
      `ScoreDocument inválido para exportar MusicXML: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Capa de seguridad para entradas MusicXML no confiables — ETAPA 4.5.
 *
 * No ejecuta contenido externo ni resuelve entidades. Rechaza XML malformado
 * o peligroso antes de llegar al parser DOM y aplica límites de complejidad.
 */

import { MusicXmlError } from './errors';
import {
  MUSICXML_DEFAULT_LIMITS,
  type MusicXmlLimits,
} from './types';

const STANDARD_DOCTYPE = new RegExp(
  '^<!DOCTYPE\\s+(score-partwise|score-timewise)\\s+PUBLIC\\s+["\']-' +
    '//Recordare//DTD MusicXML [^"\']*//EN["\']\\s+["\']https?://(?:www\\.)?musicxml\\.org/dtds/[^"\']+\\.dtd["\']\\s*>$',
  'i'
);

const INVALID_XML_CHAR = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/;

export function resolveLimits(partial?: Partial<MusicXmlLimits>): MusicXmlLimits {
  const limits = { ...MUSICXML_DEFAULT_LIMITS };
  if (!partial) return limits;
  for (const key of Object.keys(partial) as Array<keyof MusicXmlLimits>) {
    const value = partial[key];
    if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) {
      limits[key] = value;
    }
  }
  return limits;
}

function trimWithBom(input: string): string {
  return input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
}

/**
 * Valida el texto de entrada y devuelve una versión saneada lista para DOMParser.
 * Elimina únicamente el DOCTYPE MusicXML estándar (sin resolverlo nunca).
 */
export function sanitizeXmlInput(
  input: unknown,
  options?: { fileName?: string; limits?: Partial<MusicXmlLimits> }
): { xml: string; limits: MusicXmlLimits; sourceFormat: 'musicxml' | 'xml' } {
  const limits = resolveLimits(options?.limits);
  if (typeof input !== 'string') {
    throw new MusicXmlError('EMPTY_INPUT', 'La entrada MusicXML debe ser texto');
  }
  const fileName = (options?.fileName ?? '').trim().toLowerCase();
  if (fileName.endsWith('.mxl')) {
    throw new MusicXmlError(
      'MXL_NOT_SUPPORTED',
      'Los archivos .mxl comprimidos no están soportados; descomprima el contenedor y use su MusicXML (.musicxml o .xml)'
    );
  }
  if (input.length === 0) {
    throw new MusicXmlError('EMPTY_INPUT', 'El archivo MusicXML está vacío');
  }
  if (input.length > limits.maxInputChars) {
    throw new MusicXmlError(
      'INPUT_TOO_LARGE',
      `El archivo MusicXML supera el límite de ${limits.maxInputChars} caracteres (${input.length})`
    );
  }
  if (
    input.startsWith('PK\u0003\u0004') ||
    input.startsWith('PK\u0005\u0006') ||
    input.startsWith('PK\u0007\u0008')
  ) {
    throw new MusicXmlError(
      'MXL_NOT_SUPPORTED',
      'El contenido es un archivo ZIP/.mxl comprimido; descomprímalo y use su MusicXML (.musicxml o .xml)'
    );
  }

  let xml = trimWithBom(input);
  if (INVALID_XML_CHAR.test(xml)) {
    throw new MusicXmlError(
      'INVALID_CHARACTERS',
      'El archivo contiene caracteres de control no permitidos en XML'
    );
  }

  // Rechazar declaraciones de entidades / DTD internas antes de cualquier parseo.
  if (/<!ENTITY\b/i.test(xml)) {
    throw new MusicXmlError(
      'ENTITY_EXPANSION_BLOCKED',
      'El archivo contiene declaraciones <!ENTITY> y ha sido rechazado por seguridad'
    );
  }
  if (/<!(?:ELEMENT|ATTLIST|NOTATION)\b/i.test(xml)) {
    throw new MusicXmlError(
      'UNSAFE_XML_CONSTRUCT',
      'El archivo contiene declaraciones DTD no permitidas'
    );
  }

  const doctypeMatches = xml.match(/<!DOCTYPE\b[\s\S]*?>/gi);
  if (/<!DOCTYPE\b/i.test(xml)) {
    if (!doctypeMatches || doctypeMatches.length !== 1) {
      throw new MusicXmlError(
        'UNSAFE_XML_DOCTYPE',
        'El archivo contiene un DOCTYPE múltiple o mal formado'
      );
    }
    const doctype = doctypeMatches[0];
    if (doctype.includes('[')) {
      throw new MusicXmlError(
        'UNSAFE_XML_DOCTYPE',
        'El DOCTYPE con subconjunto interno no está permitido'
      );
    }
    if (!STANDARD_DOCTYPE.test(doctype.trim())) {
      throw new MusicXmlError(
        'EXTERNAL_REFERENCE_BLOCKED',
        'Solo se admite el DOCTYPE MusicXML estándar (partwise/timewise); cualquier referencia externa distinta queda bloqueada'
      );
    }
    // Se elimina por completo para que el parser DOM nunca lo procese.
    xml = xml.replace(doctype, '');
  }

  // Eliminar la declaración XML inicial antes de buscar instrucciones de proceso.
  const xmlDecl = /^\s*<\?xml\b[^?]*\?>/.exec(xml);
  if (xmlDecl) {
    xml = xml.slice(xmlDecl[0].length);
  }
  if (/<\?/.test(xml)) {
    throw new MusicXmlError(
      'PROCESSING_INSTRUCTION_BLOCKED',
      'El archivo contiene instrucciones de procesamiento XML no permitidas'
    );
  }

  // Solo se permiten comentarios y CDATA como construcciones <!...>.
  const declarationScan = /<!(?!\[CDATA\[|--)/.exec(xml);
  if (declarationScan) {
    throw new MusicXmlError(
      'UNSAFE_XML_CONSTRUCT',
      'El archivo contiene una construcción XML no permitida'
    );
  }

  if (xml.trim() === '') {
    throw new MusicXmlError('EMPTY_INPUT', 'El archivo MusicXML no contiene un documento XML');
  }

  return {
    xml,
    limits,
    sourceFormat: fileName.endsWith('.musicxml') ? 'musicxml' : 'xml',
  };
}

/** Comprueba límites de complejidad del DOM ya parseado. */
export function assertDomWithinLimits(doc: Document, limits: MusicXmlLimits): void {
  const root = doc.documentElement;
  if (!root) {
    throw new MusicXmlError('XML_MALFORMED', 'El documento XML no tiene elemento raíz');
  }
  let elementCount = 0;
  const stack: Array<{ element: Element; depth: number }> = [{ element: root, depth: 1 }];
  while (stack.length > 0) {
    const current = stack.pop() as { element: Element; depth: number };
    elementCount++;
    if (elementCount > limits.maxElements) {
      throw new MusicXmlError(
        'XML_ELEMENT_LIMIT',
        `El documento supera el límite de ${limits.maxElements} elementos XML`
      );
    }
    if (current.depth > limits.maxDepth) {
      throw new MusicXmlError(
        'XML_DEPTH_LIMIT',
        `El documento supera la profundidad máxima de ${limits.maxDepth} niveles XML`
      );
    }
    const children = current.element.children;
    for (let index = 0; index < children.length; index++) {
      stack.push({ element: children[index], depth: current.depth + 1 });
    }
  }
}

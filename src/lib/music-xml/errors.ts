/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Errores controlados y fábrica de advertencias — ETAPA 4.5.
 */

import type {
  MusicXmlErrorCode,
  MusicXmlErrorDetails,
  MusicXmlLimits,
  MusicXmlUnsupportedFeature,
  MusicXmlWarning,
  MusicXmlWarningCode,
} from './types';

/** Error controlado del motor MusicXML con código estable. */
export class MusicXmlError extends Error {
  readonly code: MusicXmlErrorCode;
  readonly details?: MusicXmlErrorDetails;

  constructor(
    code: MusicXmlErrorCode,
    message: string,
    details?: MusicXmlErrorDetails
  ) {
    super(message);
    this.name = 'MusicXmlError';
    this.code = code;
    this.details = details;
  }
}

/** Acumulador de advertencias y elementos no soportados con límite. */
export class MusicXmlWarningCollector {
  readonly warnings: MusicXmlWarning[] = [];
  readonly unsupportedFeatures: MusicXmlUnsupportedFeature[] = [];
  private readonly limits: MusicXmlLimits;
  private truncated = false;

  constructor(limits: MusicXmlLimits) {
    this.limits = limits;
  }

  warn(
    code: MusicXmlWarningCode,
    message: string,
    context?: Partial<Omit<MusicXmlWarning, 'code' | 'message'>>
  ): void {
    if (this.warnings.length >= this.limits.maxWarnings) {
      if (!this.truncated) {
        this.truncated = true;
        this.warnings.push({
          code: 'WARNING_LIMIT_REACHED',
          message: `Se alcanzó el límite de ${this.limits.maxWarnings} advertencias; se omiten las restantes`,
        });
      }
      return;
    }
    const warning: MusicXmlWarning = { code, message };
    if (context) {
      for (const key of Object.keys(context) as Array<keyof typeof context>) {
        const value = context[key];
        if (value !== undefined) {
          (warning as unknown as Record<string, unknown>)[key] = value;
        }
      }
    }
    this.warnings.push(warning);
  }

  unsupported(element: string, description: string, context?: Partial<Omit<MusicXmlUnsupportedFeature, 'element' | 'description'>>): void {
    const existing = this.unsupportedFeatures.find(
      (item) =>
        item.element === element &&
        item.partId === context?.partId &&
        item.measureNumber === context?.measureNumber &&
        item.originalMeasureNumber === context?.originalMeasureNumber &&
        item.staffNumber === context?.staffNumber &&
        item.description === description
    );
    if (existing) return;
    const feature: MusicXmlUnsupportedFeature = { element, description };
    if (context) {
      for (const key of Object.keys(context) as Array<keyof typeof context>) {
        const value = context[key];
        if (value !== undefined) {
          (feature as unknown as Record<string, unknown>)[key] = value;
        }
      }
    }
    this.unsupportedFeatures.push(feature);
  }

  warningCount(): number {
    return this.warnings.length;
  }
}
